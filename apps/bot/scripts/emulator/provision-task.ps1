# Interactive provisioning worker, registered as the MuMuProvisionInstance task. Every MuMu mutation
# - clone, rename, delete, fingerprint write, launch, shutdown - no-ops in session 0 where SSH lands,
# so all of it runs here. provision-emulator.ps1 queues the request and returns immediately; this
# rewrites provision-status.json after every step so the console can follow a job that runs for
# minutes.
#
# It touches the EMULATOR ONLY. No bot row, no cookie, nothing enabled - a provision reports the
# index, stable adb port and fingerprint for the operator to wire a bot up to, and a delete leaves
# any bot row that pointed at it exactly where it was.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

# A cold boot on a GPU-contended host is the dominant wait, and this is also the ceiling for a clone
# that never comes up at all - 5 minutes.
$BOOT_TIMEOUT_SECONDS = 300
# The fingerprint only persists while the VM is off, so a repair pass has to wait out the shutdown.
$SHUTDOWN_TIMEOUT_SECONDS = 120
# MuMu writes the instance's device state back over its config as it stops; rewriting the fingerprint
# into that flush is how a repair pass silently loses again.
$SHUTDOWN_SETTLE_SECONDS = 5
# android_id reverts while Android is still settling, so it is written this long after boot_completed.
$ANDROID_ID_SETTLE_SECONDS = 60
$ANDROID_ID_ATTEMPTS = 3
$ANDROID_ID_RETRY_SECONDS = 20
# Android's well-known placeholder id - what it reports when it has none, so no account may wear it.
$ANDROID_ID_PLACEHOLDER = '9774d56d682e549c'

$requestPath = Join-Path $PSScriptRoot 'provision-request.json'
$statusPath = Join-Path $PSScriptRoot 'provision-status.json'

$status = [pscustomobject]@{
  jobId      = $null
  action     = $null
  state      = 'running'
  step       = $null
  message    = ''
  startedAt  = (Get-Date).ToUniversalTime().ToString('o')
  finishedAt = $null
  template   = $null
  results    = @()
}

function Save-Status {
  param([string]$Step, [string]$Message, [string]$State)
  if ($Step) { $status.step = $Step }
  if ($Message) { $status.message = $Message }
  if ($State) {
    $status.state = $State
    if ($State -ne 'running') { $status.finishedAt = (Get-Date).ToUniversalTime().ToString('o') }
  }
  $status | ConvertTo-Json -Depth 8 | Set-Content $statusPath -Encoding utf8
}

# adb and MuMuManager write ordinary chatter to stderr - "daemon not running; starting now" on adb's
# first call, "already connected" on later ones - and under $ErrorActionPreference = 'Stop' any of it
# is a terminating error. That failed a real provision job the moment it started, so every external
# call goes through here and only the exit code decides success.
#
# Output holds stdout ALONE. Merging the two streams was the first attempt, and it corrupted every
# value the caller reads: "daemon not running" landed in front of an android_id, a getprop brand and
# the boot_completed flag. 2>&1 wraps each stderr line in an ErrorRecord, so the type separates them.
function Invoke-Native {
  param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][string[]]$Arguments)
  $ErrorActionPreference = 'Continue'
  $stdout = [Collections.Generic.List[string]]::new()
  $stderr = [Collections.Generic.List[string]]::new()
  & $Path @Arguments 2>&1 | ForEach-Object {
    if ($_ -is [Management.Automation.ErrorRecord]) { $stderr.Add("$_") } else { $stdout.Add("$_") }
  }
  [pscustomobject]@{
    ExitCode    = $LASTEXITCODE
    Output      = ($stdout -join "`n").Trim()
    Diagnostics = ($stderr -join "`n").Trim()
  }
}

# A failing tool reports why on stderr, so that is what a throw has to quote - Output is the
# fallback for the ones that report on stdout instead.
function Get-NativeError {
  param([Parameter(Mandatory)][psobject]$Result)
  if ($Result.Diagnostics) { $Result.Diagnostics } else { $Result.Output }
}

function Connect-Instance {
  param([Parameter(Mandatory)][string]$AdbPath, [Parameter(Mandatory)][int]$Port)
  $target = "127.0.0.1:$Port"
  Invoke-Native -Path $AdbPath -Arguments @('connect', $target) | Out-Null
  Start-Sleep -Milliseconds 500
  $target
}

function Get-AndroidId {
  param([Parameter(Mandatory)][string]$AdbPath, [Parameter(Mandatory)][string]$Target)
  (Invoke-Native -Path $AdbPath -Arguments @('-s', $Target, 'shell', 'settings', 'get', 'secure', 'android_id')).Output
}

function Start-Instance {
  param([Parameter(Mandatory)][string]$ManagerPath, [Parameter(Mandatory)][int]$Index)
  # Free the stable port first. A proxy left holding it makes MuMu take the next port in the block,
  # and that drift is permanent.
  Remove-AdbProxy (Get-StableAdbPort $Index)
  $launch = Invoke-Native -Path $ManagerPath -Arguments @('control', '-v', "$Index", 'launch')
  if ($launch.ExitCode -ne 0) { throw "launch failed for index $Index ($($launch.ExitCode)): $(Get-NativeError $launch)" }
  Wait-AdbListener -Index $Index -TimeoutSeconds $BOOT_TIMEOUT_SECONDS
}

function Stop-Instance {
  param([Parameter(Mandatory)][string]$ManagerPath, [Parameter(Mandatory)][int]$Index)
  $stop = Invoke-Native -Path $ManagerPath -Arguments @('control', '-v', "$Index", 'shutdown')
  if ($stop.ExitCode -ne 0) { throw "shutdown failed for index $Index ($($stop.ExitCode)): $(Get-NativeError $stop)" }
  $deadline = (Get-Date).AddSeconds($SHUTDOWN_TIMEOUT_SECONDS)
  while ((Get-Date) -lt $deadline) {
    if (-not (Get-RunningInstances | Where-Object { $_.Index -eq $Index })) {
      Start-Sleep -Seconds $SHUTDOWN_SETTLE_SECONDS
      return
    }
    Start-Sleep -Seconds 2
  }
  throw "Index $Index did not shut down within ${SHUTDOWN_TIMEOUT_SECONDS}s"
}

function Wait-BootCompleted {
  param([Parameter(Mandatory)][string]$AdbPath, [Parameter(Mandatory)][string]$Target)
  $deadline = (Get-Date).AddSeconds($BOOT_TIMEOUT_SECONDS)
  while ((Get-Date) -lt $deadline) {
    if ((Invoke-Native -Path $AdbPath -Arguments @('-s', $Target, 'shell', 'getprop', 'sys.boot_completed')).Output -eq '1') { return }
    Start-Sleep -Seconds 5
  }
  throw "Timed out after ${BOOT_TIMEOUT_SECONDS}s waiting for Android to finish booting on $Target"
}

function Set-AndroidId {
  param([Parameter(Mandatory)][string]$AdbPath, [Parameter(Mandatory)][string]$Target, [Parameter(Mandatory)][string]$AndroidId)
  foreach ($attempt in 1..$ANDROID_ID_ATTEMPTS) {
    Invoke-Native -Path $AdbPath -Arguments @('-s', $Target, 'shell', 'settings', 'put', 'secure', 'android_id', $AndroidId) | Out-Null
    Start-Sleep -Seconds $ANDROID_ID_RETRY_SECONDS
    if ((Get-AndroidId -AdbPath $AdbPath -Target $Target) -eq $AndroidId) { return }
  }
  throw "android_id did not stick on $Target after $ANDROID_ID_ATTEMPTS attempts"
}

# Android exposes only two of the four fingerprint fields as properties - phone_brand as
# ro.product.brand and phone_miit as ro.product.model. There is no property for phone_model or
# phone_imei, and MuMu writes all four in one pass, so these two prove the write took.
function Get-RuntimeFingerprint {
  param([Parameter(Mandatory)][string]$AdbPath, [Parameter(Mandatory)][string]$Target)
  [pscustomobject]@{
    brand = (Invoke-Native -Path $AdbPath -Arguments @('-s', $Target, 'shell', 'getprop', 'ro.product.brand')).Output
    miit  = (Invoke-Native -Path $AdbPath -Arguments @('-s', $Target, 'shell', 'getprop', 'ro.product.model')).Output
  }
}

function Test-RuntimeFingerprint {
  param([Parameter(Mandatory)]$Runtime, [Parameter(Mandatory)]$Expected)
  $Runtime.brand -eq $Expected.brand -and $Runtime.miit -eq $Expected.miit
}

function Invoke-Rename {
  param([Parameter(Mandatory)][string]$ManagerPath, [Parameter(Mandatory)][int]$Index, [Parameter(Mandatory)][string]$Name)
  Save-Status -Step 'configuring' -Message "Renaming index $Index to $Name"
  Invoke-Native -Path $ManagerPath -Arguments @('rename', '-v', "$Index", '-n', $Name) | Out-Null

  $renamed = (Get-MuMuInstances -ManagerPath $ManagerPath | Where-Object { $_.Index -eq $Index }).Name
  if ($renamed -ne $Name) { throw "Rename of index $Index did not take (name is '$renamed')" }

  $status.results = @([pscustomobject]@{
      index              = $Index
      name               = $renamed
      stablePort         = Get-StableAdbPort $Index
      fingerprint        = $null
      runtimeFingerprint = $null
      fingerprintOk      = $null
      androidId          = $null
      adbOk              = $null
      error              = $null
    })
  Save-Status -State 'ready' -Message "Index $Index renamed to $Name"
}

# The name is the operator's confirmation, re-checked here against what MuMu holds right now: an
# inventory read minutes ago can name an index that has since become a different instance, and this
# is the one action where acting on a stale index destroys something.
function Invoke-Delete {
  param(
    [Parameter(Mandatory)][string]$ManagerPath,
    [Parameter(Mandatory)][int]$Index,
    [Parameter(Mandatory)][string]$Name
  )
  if ($Index -eq (Get-TemplateIndex)) {
    throw "Index $Index is the Template every emulator on this host is cloned from, so it cannot be deleted"
  }

  $instance = Get-MuMuInstances -ManagerPath $ManagerPath | Where-Object { $_.Index -eq $Index } | Select-Object -First 1
  if (-not $instance) { throw "No MuMu instance at index $Index" }
  if ($instance.Name -ne $Name) { throw "Index $Index is '$($instance.Name)', not '$Name' - nothing was deleted" }

  $stablePort = Get-StableAdbPort $Index

  # MuMu deletes a running guest's disk out from under it rather than stopping it first.
  if (Get-RunningInstances | Where-Object { $_.Index -eq $Index }) {
    Save-Status -Step 'configuring' -Message "Shutting index $Index ($Name) down before deleting it"
    Stop-Instance -ManagerPath $ManagerPath -Index $Index
  }

  Save-Status -Step 'configuring' -Message "Deleting index $Index ($Name)"
  $deleted = Invoke-Native -Path $ManagerPath -Arguments @('delete', '-v', "$Index")
  if ($deleted.ExitCode -ne 0) { throw "delete failed for index $Index ($($deleted.ExitCode)): $(Get-NativeError $deleted)" }

  # MuMuManager answers errcode 0 for an index it never had, so the instance list is the only proof.
  Save-Status -Step 'verifying' -Message "Checking index $Index is gone"
  if (Get-MuMuInstances -ManagerPath $ManagerPath | Where-Object { $_.Index -eq $Index }) {
    throw "MuMu still reports an instance at index $Index after deleting it"
  }

  # Its bridge outlives it until the next remap pass, and MuMu fills the lowest free index - so the
  # next clone to land here would be pushed off its own stable port on its very first boot.
  Remove-AdbProxy $stablePort

  # The same index reuse on the identity side: an entry left behind has the sweep stamp the next
  # account's clone with this account's android_id, one minute after it boots.
  Remove-InstanceIdentity -Index $Index

  $status.results = @([pscustomobject]@{
      index              = $Index
      name               = $Name
      stablePort         = $stablePort
      fingerprint        = $null
      runtimeFingerprint = $null
      fingerprintOk      = $null
      androidId          = $null
      adbOk              = $null
      error              = $null
    })
  Save-Status -State 'ready' -Message "Index $Index ($Name) is deleted and adb port $stablePort is free"
}

# $Identities runs parallel to $Names - identity[i] is the account that will live on names[i], and
# every clone wears its own. The template is read for the report and to fail a bogus index early; it
# is no longer what a clone ends up wearing.
function Invoke-Provision {
  param(
    [Parameter(Mandatory)][string]$ManagerPath,
    [Parameter(Mandatory)][string]$AdbPath,
    [Parameter(Mandatory)][string[]]$Names,
    [Parameter(Mandatory)][int]$Template,
    [Parameter(Mandatory)][object[]]$Identities
  )
  $templateFingerprint = Get-InstanceFingerprint -Settings (Get-InstanceSettings -ManagerPath $ManagerPath -Index $Template)
  if (-not $templateFingerprint.brand) { throw "Template index $Template has no fingerprint" }
  $status.template = $templateFingerprint

  # Every identity is checked before the clone, so a bad one costs seconds rather than a five-minute
  # boot per instance and a hand-cleanup of clones that can never be finished.
  if ($Identities.Count -ne $Names.Count) {
    throw "Got $($Identities.Count) identities for $($Names.Count) name(s) - one identity per emulator"
  }
  for ($i = 0; $i -lt $Identities.Count; $i++) {
    foreach ($field in 'androidId', 'phoneBrand', 'phoneModel', 'phoneMiit', 'phoneImei') {
      if (-not $Identities[$i].$field) { throw "The identity for $($Names[$i]) has no $field" }
    }
    if ($Identities[$i].androidId -eq $ANDROID_ID_PLACEHOLDER) {
      throw "The identity for $($Names[$i]) carries Android's placeholder id ($ANDROID_ID_PLACEHOLDER)"
    }
  }
  # Two accounts wearing one device identity is the thing this whole scheme exists to prevent, and a
  # collision inside the batch is the only kind visible from here.
  foreach ($field in 'androidId', 'phoneImei') {
    $shared = @($Identities.$field | Group-Object | Where-Object { $_.Count -gt 1 })
    if ($shared.Count) { throw "Two accounts in this batch share $field $(($shared.Name) -join ', ')" }
  }

  Save-Status -Step 'cloning' -Message "Cloning template $Template into $($Names.Count) instance(s)"
  $before = [int[]]@((Get-MuMuInstances -ManagerPath $ManagerPath).Index)
  Invoke-Native -Path $ManagerPath -Arguments @('clone', '-v', "$Template", '-n', "$($Names.Count)") | Out-Null
  Start-Sleep -Seconds 2
  $new = @((Get-MuMuInstances -ManagerPath $ManagerPath).Index | Where-Object { $_ -notin $before } | Sort-Object)
  if ($new.Count -ne $Names.Count) { throw "Expected $($Names.Count) clones from template $Template, found $($new.Count)" }
  if ($new | Where-Object { $_ -gt $MAX_INSTANCE_INDEX }) {
    throw "Clone landed above index $MAX_INSTANCE_INDEX - the instance exists but its adb port stays firewalled until MAX_INSTANCE_INDEX is raised in mumu-common.ps1 and setup-host.ps1 is re-run"
  }

  # Both writes have to happen while the clones are still off: the fingerprint reverts otherwise, and
  # MuMu randomises it per clone rather than copying anything.
  Save-Status -Step 'fingerprinting' -Message "Applying each account's fingerprint to index $($new -join ', ')"
  $wanted = @{}
  for ($i = 0; $i -lt $new.Count; $i++) {
    $wanted[$new[$i]] = Get-IdentityFingerprint -Identity $Identities[$i]
    Set-InstanceFingerprint -ManagerPath $ManagerPath -Index $new[$i] -Fingerprint $wanted[$new[$i]]
    Invoke-Native -Path $ManagerPath -Arguments @('rename', '-v', "$($new[$i])", '-n', $Names[$i]) | Out-Null
  }

  # One at a time: a host boots several emulators far more reliably staggered than in parallel.
  $results = @()
  for ($i = 0; $i -lt $new.Count; $i++) {
    $index = $new[$i]
    $name = $Names[$i]
    $identity = $Identities[$i]
    $fingerprint = $wanted[$index]
    $runtime = $null
    $failure = $null

    try {
      # Two passes at most. A fingerprint that did not take gets one repair - shut down, rewrite,
      # reboot - and a clone that fails it twice is left shut down rather than reported as ready.
      foreach ($attempt in 1..2) {
        if ($attempt -eq 2) {
          Save-Status -Step 'fingerprinting' -Message "Fingerprint did not take on index $index ($name) - re-applying it with the instance shut down"
          Stop-Instance -ManagerPath $ManagerPath -Index $index
          Set-InstanceFingerprint -ManagerPath $ManagerPath -Index $index -Fingerprint $fingerprint
        }

        Save-Status -Step 'booting' -Message "Launching index $index ($name)"
        $listener = Start-Instance -ManagerPath $ManagerPath -Index $index
        $target = Connect-Instance -AdbPath $AdbPath -Port $listener.LocalPort
        Wait-BootCompleted -AdbPath $AdbPath -Target $target

        Save-Status -Step 'configuring' -Message "Writing android_id to index $index ($name)"
        Start-Sleep -Seconds $ANDROID_ID_SETTLE_SECONDS
        Set-AndroidId -AdbPath $AdbPath -Target $target -AndroidId $identity.androidId

        Save-Status -Step 'verifying' -Message "Checking the runtime fingerprint of index $index ($name)"
        $runtime = Get-RuntimeFingerprint -AdbPath $AdbPath -Target $target
        if (Test-RuntimeFingerprint -Runtime $runtime -Expected $fingerprint) { break }
      }

      if (-not (Test-RuntimeFingerprint -Runtime $runtime -Expected $fingerprint)) {
        Stop-Instance -ManagerPath $ManagerPath -Index $index
      }
    }
    catch {
      $failure = $_.Exception.Message
    }

    # Recorded only once the instance is actually wearing it: the sweep re-applies whatever the map
    # holds after every boot, so an entry for a clone that never came up follows the index into the
    # next account's life.
    if (-not $failure) { Set-InstanceIdentity -Index $index -Identity $identity }

    $results += [pscustomobject]@{
      index              = $index
      name               = $name
      stablePort         = Get-StableAdbPort $index
      fingerprint        = Get-InstanceFingerprint -Settings (Get-InstanceSettings -ManagerPath $ManagerPath -Index $index)
      runtimeFingerprint = $runtime
      fingerprintOk      = ($null -ne $runtime -and (Test-RuntimeFingerprint -Runtime $runtime -Expected $fingerprint))
      androidId          = if ($failure) { $null } else { $identity.androidId }
      adbOk              = ($null -eq $failure)
      error              = $failure
    }
    $status.results = @($results)
  }

  # Bridge the new instances' stable ports now instead of waiting out the 1-minute timer. That timer
  # is the safety net, so a remap failure must not fail a job whose emulators are already up.
  try { & (Join-Path $PSScriptRoot 'remap-adb.ps1') | Out-Null } catch { }

  $failed = @($results | Where-Object { -not $_.adbOk })
  $mismatched = @($results | Where-Object { $_.adbOk -and -not $_.fingerprintOk })
  if ($failed.Count) {
    Save-Status -State 'error' -Message ('Failed: ' + (($failed | ForEach-Object { "index $($_.index) ($($_.name)): $($_.error)" }) -join '; '))
    return
  }
  if ($mismatched.Count) {
    Save-Status -State 'fingerprint-mismatch' -Message ('Left shut down: ' + (($mismatched | ForEach-Object {
            "index $($_.index) ($($_.name)) expected $($wanted[$_.index].brand)/$($wanted[$_.index].miit), got $($_.runtimeFingerprint.brand)/$($_.runtimeFingerprint.miit)"
          }) -join '; '))
    return
  }
  Save-Status -State 'ready' -Message ('Provisioned ' + (($results | ForEach-Object { "index $($_.index) ($($_.name)) on adb port $($_.stablePort)" }) -join '; '))
}

try {
  # No request means schtasks fired without one queued - the request is deleted on completion so a
  # stray run can never redo the last job.
  if (-not (Test-Path $requestPath)) { return }
  $request = Get-Content $requestPath -Raw | ConvertFrom-Json
  $status.jobId = $request.jobId
  $status.action = $request.action

  $dir = Resolve-MuMuDir
  $manager = Join-Path $dir 'MuMuManager.exe'
  $adb = Join-Path $dir 'adb.exe'

  if ($request.action -eq 'rename') {
    Invoke-Rename -ManagerPath $manager -Index ([int]$request.index) -Name $request.name
    return
  }
  if ($request.action -eq 'delete') {
    Invoke-Delete -ManagerPath $manager -Index ([int]$request.index) -Name $request.name
    return
  }
  Invoke-Provision -ManagerPath $manager -AdbPath $adb -Names ([string[]]@($request.names)) -Template ([int]$request.template) -Identities @($request.identities)
}
catch {
  Save-Status -State 'error' -Message $_.Exception.Message
}
finally {
  Remove-Item $requestPath -Force -ErrorAction SilentlyContinue
}
