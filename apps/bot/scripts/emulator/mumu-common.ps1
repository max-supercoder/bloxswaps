# Dot-sourced by the other host scripts. MuMu gives each instance a 32-port block starting at
# 16384 + 32*index; the DB stores that block's first port as the bot's adb_port.
$ADB_PORT_BASE = 16384
$ADB_PORT_STRIDE = 32

# Mirrors MAX_EMULATOR_INDEX in @bloxswaps/common, which PowerShell cannot import. setup-host.ps1
# sizes the adb firewall rule from it, so raising this means re-running that too.
$MAX_INSTANCE_INDEX = 127

# shell_config.json mirrors the adb mode as a number. Only these two have been observed on any host;
# close_connect exists in MuMu's binary but no instance has ever been in it, so it is not offered.
$ADB_MODE_NUMERIC = @{ local_connect = '0'; remote_connect = '2' }

function Get-StableAdbPort {
  param([Parameter(Mandatory)][int]$Index)
  $ADB_PORT_BASE + $ADB_PORT_STRIDE * $Index
}

# Any port inside an instance's block identifies that instance, so an adb_port that drifted off the
# block boundary still resolves instead of failing the restart outright.
function Get-InstanceIndex {
  param([Parameter(Mandatory)][int]$AdbPort)
  $offset = $AdbPort - $ADB_PORT_BASE
  if ($offset -lt 0 -or $offset -ge ($ADB_PORT_STRIDE * ($MAX_INSTANCE_INDEX + 1))) { throw "Not a MuMu adb port: $AdbPort" }
  [int][Math]::Floor($offset / $ADB_PORT_STRIDE)
}

# MuMu fills the lowest free index, so that is also where the next clone lands.
function Get-NextFreeIndex {
  param([int[]]$UsedIndexes = @())
  for ($i = 0; $i -le $MAX_INSTANCE_INDEX; $i++) {
    if ($UsedIndexes -notcontains $i) { return $i }
  }
  $null
}

# The three hosts have three different install layouts, so this tries the known paths, then the
# running process, then the uninstall registry, then a bounded crawl of the plausible roots.
function Resolve-MuMuDir {
  # Test-Path, not Join-Path: Join-Path throws DriveNotFoundException on a host with no D: drive, and
  # every caller runs with $ErrorActionPreference = 'Stop'.
  foreach ($d in 'D:\Program Files\Netease\MuMuPlayer\nx_main', 'D:\Mumu\nx_main', 'C:\Program Files\Netease\MuMuPlayer\nx_main') {
    if (Test-Path "$d\MuMuManager.exe") { return $d }
  }

  $running = Get-Process MuMuNxMain -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Path
  if ($running -and (Test-Path (Join-Path (Split-Path $running) 'MuMuManager.exe'))) { return (Split-Path $running) }

  $install = Get-ChildItem 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall' -ErrorAction SilentlyContinue |
    ForEach-Object { Get-ItemProperty $_.PSPath } |
    Where-Object { $_.DisplayName -match 'MuMu' } |
    Select-Object -First 1 -ExpandProperty InstallLocation
  if ($install) {
    $found = Get-ChildItem $install -Recurse -Filter MuMuManager.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
    if ($found) { return (Split-Path $found) }
  }

  foreach ($root in 'C:\Program Files\Netease', 'D:\Program Files\Netease', 'D:\Mumu', 'C:\Program Files\MuMuPlayerGlobal', 'D:\Program Files\MuMuPlayerGlobal') {
    if (-not (Test-Path $root)) { continue }
    $found = Get-ChildItem $root -Recurse -Filter MuMuManager.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
    if ($found) { return (Split-Path $found) }
  }

  throw 'MuMuManager.exe not found under the known paths, the registry, or the Netease/MuMu roots'
}

function Get-MuMuInstances {
  param([Parameter(Mandatory)][string]$ManagerPath)
  $raw = (& $ManagerPath info -v all 2>$null | Out-String)
  if (-not $raw.Trim()) { throw 'MuMuManager returned no instances' }
  $info = $raw | ConvertFrom-Json
  # `-v all` keys the object by index; a single `-v N` returns the instance object itself.
  $entries = if ($null -ne $info.index) { @($info) } else { @($info.PSObject.Properties | ForEach-Object { $_.Value }) }
  $entries | Where-Object { $null -ne $_.index } |
    ForEach-Object { [pscustomobject]@{ Index = [int]$_.index; Name = $_.name } } |
    Sort-Object Index
}

# MuMuManager is the only source for the fingerprint - it is not in any of the instance's config files.
function Get-InstanceSettings {
  param([Parameter(Mandatory)][string]$ManagerPath, [Parameter(Mandatory)][int]$Index)
  $raw = (& $ManagerPath setting -v $Index -a 2>$null | Out-String)
  if (-not $raw.Trim()) { throw "No MuMu instance at index $Index" }
  $raw | ConvertFrom-Json
}

# One call for every instance's settings, keyed by index. `-v all` costs about as much as two single
# reads, so on a 23-instance host this replaces ~16s of per-instance calls with one.
function Get-AllInstanceSettings {
  param([Parameter(Mandatory)][string]$ManagerPath)
  $raw = (& $ManagerPath setting -v all -a 2>$null | Out-String)
  if (-not $raw.Trim()) { throw 'MuMuManager returned no settings' }
  $parsed = $raw | ConvertFrom-Json
  $byIndex = @{}
  foreach ($property in $parsed.PSObject.Properties) {
    $index = 0
    if ([int]::TryParse($property.Name, [ref]$index)) { $byIndex[$index] = $property.Value }
  }
  # A host holding one instance answers with that instance's settings flat instead of a map keyed by
  # index, so nothing above parses as an index. Every freshly provisioned host is in that state until
  # its second clone exists, which is exactly when the console first has to read it.
  if ($byIndex.Count -eq 0) {
    foreach ($vm in Get-MuMuInstances -ManagerPath $ManagerPath) {
      $byIndex[$vm.Index] = Get-InstanceSettings -ManagerPath $ManagerPath -Index $vm.Index
    }
  }
  $byIndex
}

# adb against a wedged guest never returns, and the callers below run on a one-minute timer, so every
# call is bounded and the whole sweep gives up rather than holding a scheduled task open.
$ADB_CALL_TIMEOUT_SECONDS = 8
$ANDROID_ID_SWEEP_BUDGET_SECONDS = 30

# Runs adb with a hard timeout, returning its trimmed stdout - or '' if it timed out or failed. The
# caller cannot tell those apart on purpose: every one of them treats "no answer" the same way.
function Invoke-Adb {
  param([Parameter(Mandatory)][string]$AdbPath, [Parameter(Mandatory)][string[]]$Arguments)

  $out = [IO.Path]::GetTempFileName()
  $err = [IO.Path]::GetTempFileName()
  try {
    $proc = Start-Process -FilePath $AdbPath -ArgumentList $Arguments -NoNewWindow -PassThru `
      -RedirectStandardOutput $out -RedirectStandardError $err
    if (-not $proc.WaitForExit($ADB_CALL_TIMEOUT_SECONDS * 1000)) {
      $proc.Kill()
      # Kill only signals - the redirect handles stay open until it is reaped, and the files below
      # cannot be removed while they do
      $proc.WaitForExit()
      return ''
    }
    (Get-Content $out -Raw -ErrorAction SilentlyContinue | Out-String).Trim()
  } finally {
    Remove-Item $out, $err -ErrorAction SilentlyContinue
  }
}

# Host-level settings that outlive any one instance - currently just the index clones are cut from.
function Get-HostConfig {
  $path = Join-Path $PSScriptRoot 'host-config.json'
  if (-not (Test-Path $path)) { return $null }
  Get-Content $path -Raw | ConvertFrom-Json
}

function Get-InstanceIdentityPath {
  Join-Path $PSScriptRoot 'instance-identity.json'
}

# Three separate tasks read and write this one file - setup-host, the provision worker and the
# once-a-minute sweep - so every one of them, readers included, holds this while it does.
$IDENTITY_LOCK_NAME = 'Global\BloxswapsInstanceIdentity'
$IDENTITY_LOCK_TIMEOUT_MS = 10000

function Enter-InstanceIdentityLock {
  # An explicit DACL because the sweep runs as SYSTEM and the other two as the logged-on
  # administrator: whichever creates the mutex first must not shut the other one out of it.
  $security = New-Object System.Security.AccessControl.MutexSecurity
  $security.AddAccessRule((New-Object System.Security.AccessControl.MutexAccessRule(
      (New-Object System.Security.Principal.SecurityIdentifier([System.Security.Principal.WellKnownSidType]::WorldSid, $null)),
      [System.Security.AccessControl.MutexRights]::FullControl,
      [System.Security.AccessControl.AccessControlType]::Allow)))
  $created = $false
  $mutex = New-Object System.Threading.Mutex($false, $IDENTITY_LOCK_NAME, [ref]$created, $security)
  try {
    if (-not $mutex.WaitOne($IDENTITY_LOCK_TIMEOUT_MS)) {
      $mutex.Dispose()
      throw "Timed out after ${IDENTITY_LOCK_TIMEOUT_MS}ms waiting for $IDENTITY_LOCK_NAME"
    }
  }
  catch [System.Threading.AbandonedMutexException] {
    # A task killed mid-write leaves the mutex abandoned. The wait still succeeded and this is the
    # only notice of it, so swallowing it is what keeps the killed run from wedging every later one.
  }
  $mutex
}

function Exit-InstanceIdentityLock {
  param([Parameter(Mandatory)][System.Threading.Mutex]$Mutex)
  $Mutex.ReleaseMutex()
  $Mutex.Dispose()
}

# Missing, empty and unparseable are one answer - an empty store - because none of them can be
# corrected from here and a throw takes down whichever caller read next: the console's whole
# emulator view, or the sweep before it writes its status file. Loud, because an empty store means
# no index gets its android_id back after a boot.
function Read-InstanceIdentityFile {
  $path = Get-InstanceIdentityPath
  $map = @{}
  try {
    $raw = if (Test-Path $path) { Get-Content $path -Raw } else { '' }
    if (-not "$raw".Trim()) { throw 'it does not exist yet or is empty' }
    foreach ($property in ("$raw" | ConvertFrom-Json).PSObject.Properties) { $map[$property.Name] = $property.Value }
  }
  catch {
    Write-Warning "Identity store $path is unusable ($($_.Exception.Message)) - no index has a recorded identity."
    return @{}
  }
  $map
}

# File.Replace is one transacted rename. Move-Item -Force is not: on 5.1 it deletes the destination
# first, and a reader landing in that window finds no file at all.
function Write-InstanceIdentityFile {
  param([Parameter(Mandatory)][hashtable]$Map)
  $path = Get-InstanceIdentityPath
  # Unique per write - one shared temp name is a second race between the tasks that write this file.
  $temp = "$path.$PID.$([guid]::NewGuid().ToString('N')).tmp"
  try {
    $Map | ConvertTo-Json -Depth 5 | Set-Content $temp -Encoding utf8
    # NullString, not $null: PowerShell hands a $null string argument to .NET as "", and Replace
    # rejects that as an illegal backup path rather than as "keep no backup".
    if (Test-Path $path) { [IO.File]::Replace($temp, $path, [NullString]::Value) }
    else { [IO.File]::Move($temp, $path) }
  }
  finally { Remove-Item $temp -ErrorAction SilentlyContinue }
}

# Which account is currently on which instance index, and the device identity it wears. Accounts
# rotate through disposable clones, so android_id and the phone_* fields belong to the account, not
# to the host - an index with no entry is one no account has claimed, and nothing writes to it.
# Keyed by index as a string, because that is what ConvertTo-Json emits and an operator reads.
function Get-InstanceIdentityMap {
  $mutex = $null
  try {
    $mutex = Enter-InstanceIdentityLock
    Read-InstanceIdentityFile
  }
  catch {
    # Only reachable if the lock timed out. A reader that throws takes down the console's emulator
    # view and the sweep's status write, so it degrades to the same empty map an unusable store gives.
    Write-Warning "Could not read the identity store ($($_.Exception.Message)) - treating it as empty."
    @{}
  }
  finally { if ($mutex) { Exit-InstanceIdentityLock -Mutex $mutex } }
}

function Get-InstanceIdentity {
  param([Parameter(Mandatory)][int]$Index)
  (Get-InstanceIdentityMap)["$Index"]
}

function Save-InstanceIdentityMap {
  param([Parameter(Mandatory)][hashtable]$Map)
  $mutex = Enter-InstanceIdentityLock
  try { Write-InstanceIdentityFile -Map $Map } finally { Exit-InstanceIdentityLock -Mutex $mutex }
}

# The recorded name is what makes an entry checkable against the instance holding the index. MuMu
# refills the lowest free index, so a clone removed by any route that skips Remove-InstanceIdentity -
# the GUI, a hand-run delete, a delete that threw early - leaves an entry the sweep would otherwise
# stamp onto whichever account lands there next.
function Set-InstanceIdentity {
  param([Parameter(Mandatory)][int]$Index, [Parameter(Mandatory)]$Identity, [string]$Name)
  if (-not $Name) {
    $Name = (Get-MuMuInstances -ManagerPath (Join-Path (Resolve-MuMuDir) 'MuMuManager.exe') |
      Where-Object { $_.Index -eq $Index } | Select-Object -First 1).Name
    if (-not $Name) { throw "No MuMu instance at index $Index to record an identity against" }
  }
  $entry = $Identity | Select-Object *
  $entry | Add-Member -NotePropertyName name -NotePropertyValue $Name -Force

  $mutex = Enter-InstanceIdentityLock
  try {
    $map = Read-InstanceIdentityFile
    $map["$Index"] = $entry
    Write-InstanceIdentityFile -Map $map
  }
  finally { Exit-InstanceIdentityLock -Mutex $mutex }
}

# Called when a shift ends and the clone is recycled: an index left in the map would have the next
# account's boot corrected back to the previous account's id by the sweep.
function Remove-InstanceIdentity {
  param([Parameter(Mandatory)][int]$Index)
  $mutex = Enter-InstanceIdentityLock
  try {
    $map = Read-InstanceIdentityFile
    if (-not $map.ContainsKey("$Index")) { return }
    $map.Remove("$Index")
    Write-InstanceIdentityFile -Map $map
  }
  finally { Exit-InstanceIdentityLock -Mutex $mutex }
}

# Which instance clones are cut from. It is NOT the same index on every host, and cloning the wrong
# one produces emulators that look right and then fail on Delta, because the licence is registered on
# the real template. Falls back to 1, which is where every host before 162.246.18.102 kept it.
function Get-TemplateIndex {
  $config = Get-HostConfig
  if ($config -and $null -ne $config.templateIndex) { return [int]$config.templateIndex }
  1
}

function Get-InstanceFingerprint {
  param([Parameter(Mandatory)]$Settings)
  [pscustomobject]@{
    brand = $Settings.phone_brand
    model = $Settings.phone_model
    miit  = $Settings.phone_miit
    imei  = $Settings.phone_imei
  }
}

# Only persists while the instance is OFF: a running VM writes its own device state back over the
# config on shutdown, so a write to a live instance silently reverts on the next boot.
function Set-InstanceFingerprint {
  param([Parameter(Mandatory)][string]$ManagerPath, [Parameter(Mandatory)][int]$Index, [Parameter(Mandatory)]$Fingerprint)
  $keys = @{
    phone_brand = $Fingerprint.brand
    phone_model = $Fingerprint.model
    phone_miit  = $Fingerprint.miit
    phone_imei  = $Fingerprint.imei
  }
  foreach ($pair in $keys.GetEnumerator()) {
    & $ManagerPath setting -v $Index -k $pair.Key -val $pair.Value 2>&1 | Out-Null
  }
}

# An identity's phone_* fields in the shape Set-InstanceFingerprint and Test-FingerprintMatch take.
function Get-IdentityFingerprint {
  param([Parameter(Mandatory)]$Identity)
  [pscustomobject]@{
    brand = $Identity.phoneBrand
    model = $Identity.phoneModel
    miit  = $Identity.phoneMiit
    imei  = $Identity.phoneImei
  }
}

function Test-FingerprintMatch {
  param([Parameter(Mandatory)]$Fingerprint, [Parameter(Mandatory)]$Expected)
  $Fingerprint.brand -eq $Expected.brand -and $Fingerprint.model -eq $Expected.model -and
  $Fingerprint.miit -eq $Expected.miit -and $Fingerprint.imei -eq $Expected.imei
}

# device_thumbnail is the cheapest path into an instance's directory, but some MuMu 12.0 builds omit
# the key entirely, so fall back to the vms folder whose name ends in this index. Matching on "*-$Index"
# cannot catch a longer index: "...-12" does not end in "-2".
function Resolve-InstanceDir {
  param([Parameter(Mandatory)]$Settings, [Parameter(Mandatory)][int]$Index)
  if ($Settings.device_thumbnail) { return (Split-Path (Split-Path $Settings.device_thumbnail)) }
  $vms = Join-Path (Split-Path (Resolve-MuMuDir)) 'vms'
  $dir = Get-ChildItem $vms -Directory -Filter "*-$Index" -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $dir) { throw "No instance directory for index $Index under $vms" }
  $dir.FullName
}

# ADB remote is not a MuMuManager setting - it lives in the instance's customer_config.json. Reported
# as the last dotted segment of e.g. "other_setting.adb_debug_setting.mode.remote_connect".
function Get-InstanceAdbMode {
  param([Parameter(Mandatory)]$Settings, [Parameter(Mandatory)][int]$Index)
  $config = Join-Path (Resolve-InstanceDir -Settings $Settings -Index $Index) 'configs\customer_config.json'
  if (-not (Test-Path $config)) { return $null }
  $choose = (Get-Content $config -Raw | ConvertFrom-Json).setting.other_setting.adb_debug_setting.mode.choose
  if (-not $choose) { return $null }
  ($choose -split '\.')[-1]
}

# Not a MuMuManager setting, so this edits the two files MuMu reads at launch. They are UTF-8 with no
# BOM and PowerShell 5.1's Set-Content adds one, hence the byte-wise write. The .nemu that actually
# carries the bind address is regenerated from these on every launch, so it is never edited directly.
function Set-InstanceAdbMode {
  param(
    [Parameter(Mandatory)]$Settings,
    [Parameter(Mandatory)][int]$Index,
    [Parameter(Mandatory)][ValidateSet('local_connect', 'remote_connect')][string]$Mode
  )
  $configs = Join-Path (Resolve-InstanceDir -Settings $Settings -Index $Index) 'configs'
  $utf8 = New-Object System.Text.UTF8Encoding($false)

  # The value carries its own key path, so matching on it cannot hit the sibling quit_setting.choose
  $customer = Join-Path $configs 'customer_config.json'
  [IO.File]::WriteAllText(
    $customer,
    [regex]::Replace([IO.File]::ReadAllText($customer), 'other_setting\.adb_debug_setting\.mode\.\w+', "other_setting.adb_debug_setting.mode.$Mode"),
    $utf8)

  $shell = Join-Path $configs 'shell_config.json'
  [IO.File]::WriteAllText(
    $shell,
    [regex]::Replace([IO.File]::ReadAllText($shell), '("adb_debug"\s*:\s*\{\s*"mode"\s*:\s*")\d+(")', '${1}' + $ADB_MODE_NUMERIC[$Mode] + '${2}'),
    $utf8)
}

function Set-InstanceRoot {
  param([Parameter(Mandatory)][string]$ManagerPath, [Parameter(Mandatory)][int]$Index, [Parameter(Mandatory)][bool]$Enabled)
  & $ManagerPath setting -v $Index -k root_permission -val $Enabled.ToString().ToLower() 2>&1 | Out-Null
}

# The three settings an emulator needs to be usable, enforced together because they share one window:
# all of them only persist while the instance is OFF. Each write is read back, and the names of the
# ones that did not take are returned - an empty result means the instance is now correct.
function Set-InstanceBaseline {
  param([Parameter(Mandatory)][string]$ManagerPath, [Parameter(Mandatory)][int]$Index)
  $failures = @()
  $settings = Get-InstanceSettings -ManagerPath $ManagerPath -Index $Index

  if ((Get-InstanceAdbMode -Settings $settings -Index $Index) -ne 'remote_connect') {
    Set-InstanceAdbMode -Settings $settings -Index $Index -Mode 'remote_connect'
    if ((Get-InstanceAdbMode -Settings $settings -Index $Index) -ne 'remote_connect') { $failures += 'adb remote' }
  }

  if ($settings.root_permission -ne 'true') {
    Set-InstanceRoot -ManagerPath $ManagerPath -Index $Index -Enabled $true
    if ((Get-InstanceSettings -ManagerPath $ManagerPath -Index $Index).root_permission -ne 'true') { $failures += 'root' }
  }

  # The device identity belongs to the account on this index, so an index no account has claimed is
  # left as MuMu cut it. Enforcing anything there is what would hand a parked clone the identity of
  # whoever held the index before it.
  $identity = Get-InstanceIdentity -Index $Index
  if ($identity) {
    $expected = Get-IdentityFingerprint -Identity $identity
    if (-not (Test-FingerprintMatch -Fingerprint (Get-InstanceFingerprint -Settings $settings) -Expected $expected)) {
      Set-InstanceFingerprint -ManagerPath $ManagerPath -Index $Index -Fingerprint $expected
      $after = Get-InstanceFingerprint -Settings (Get-InstanceSettings -ManagerPath $ManagerPath -Index $Index)
      if (-not (Test-FingerprintMatch -Fingerprint $after -Expected $expected)) { $failures += 'fingerprint' }
    }
  }

  $failures
}

function Get-RunningInstances {
  Get-CimInstance Win32_Process -Filter "Name='MuMuVMMHeadless.exe'" -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.CommandLine -match '-(\d+)\s+--startvm') {
      [pscustomobject]@{
        Index      = [int]$Matches[1]
        ProcessId  = $_.ProcessId
        StartedAt  = $_.CreationDate
      }
    }
  }
}

# MuMu falls back to the next free port when the stable one is taken, but it never leaves the
# instance's own block - so the search window is derived from the index rather than a fixed range.
# A fixed range is what used to hide every instance above index 19.
function Get-LiveAdbListener {
  param([Parameter(Mandatory)][int]$Index, [Parameter(Mandatory)][int]$ProcessId)
  $stable = Get-StableAdbPort $Index
  Get-NetTCPConnection -State Listen -OwningProcess $ProcessId -ErrorAction SilentlyContinue |
    Where-Object { $_.LocalPort -ge $stable -and $_.LocalPort -lt ($stable + $ADB_PORT_STRIDE) } |
    Sort-Object LocalPort | Select-Object -First 1
}

# One query for the whole host, bucketed by owning process. Get-NetTCPConnection costs ~1s per call,
# so asking it once per instance was most of a 23-instance inventory's 47 seconds.
function Get-AdbListenerTable {
  $ceiling = $ADB_PORT_BASE + $ADB_PORT_STRIDE * ($MAX_INSTANCE_INDEX + 1)
  $byProcess = @{}
  foreach ($listener in (Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue)) {
    if ($listener.LocalPort -lt $ADB_PORT_BASE -or $listener.LocalPort -ge $ceiling) { continue }
    # Cast the key: OwningProcess is a UInt32 and a hashtable keyed by one never matches an [int]
    # lookup, which silently reported every instance as having no listener at all.
    $owner = [int]$listener.OwningProcess
    if (-not $byProcess.ContainsKey($owner)) { $byProcess[$owner] = @() }
    $byProcess[$owner] += $listener
  }
  $byProcess
}

# The table's equivalent of Get-LiveAdbListener: same block-scoped pick, no query.
function Select-AdbListener {
  param(
    [Parameter(Mandatory)][int]$Index,
    [Parameter(Mandatory)][int]$ProcessId,
    [Parameter(Mandatory)][hashtable]$Table
  )
  $stable = Get-StableAdbPort $Index
  @($Table[$ProcessId]) |
    Where-Object { $_ -and $_.LocalPort -ge $stable -and $_.LocalPort -lt ($stable + $ADB_PORT_STRIDE) } |
    Sort-Object LocalPort | Select-Object -First 1
}

# `info`'s is_android_started is false for every instance in session 0, so a boot is only observable
# through the process table and the port the instance actually bound.
function Wait-AdbListener {
  param([Parameter(Mandatory)][int]$Index, [Parameter(Mandatory)][int]$TimeoutSeconds)
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    $vm = Get-RunningInstances | Where-Object { $_.Index -eq $Index } | Select-Object -First 1
    if ($vm) {
      $listener = Get-LiveAdbListener -Index $Index -ProcessId $vm.ProcessId
      if ($listener) { return $listener }
    }
    Start-Sleep -Seconds 3
  }
  throw "Timed out after ${TimeoutSeconds}s waiting for an adb listener on index $Index"
}

# Listen port -> connect port. A netsh entry can exist without being active: if the instance already
# holds the listen port when IP Helper tries to bind it, the entry stays in the config doing nothing.
function Get-AdbProxyMap {
  $map = @{}
  netsh interface portproxy show v4tov4 |
    Select-String '^\s*0\.0\.0\.0\s+(\d+)\s+\S+\s+(\d+)' |
    ForEach-Object { $map[[int]$_.Matches[0].Groups[1].Value] = [int]$_.Matches[0].Groups[2].Value }
  $map
}

function Remove-AdbProxy {
  param([Parameter(Mandatory)][int]$StableAdbPort)
  netsh interface portproxy delete v4tov4 listenport=$StableAdbPort listenaddress=0.0.0.0 2>$null | Out-Null
}

# netsh exits 0 for an entry IP Helper never binds, so the socket is the only honest check. The wait
# covers the gap between the entry being written and the service binding it.
function Test-AdbProxyBound {
  param([Parameter(Mandatory)][int]$StableAdbPort)
  $deadline = (Get-Date).AddSeconds(1)
  do {
    if (Get-NetTCPConnection -State Listen -LocalAddress '0.0.0.0' -LocalPort $StableAdbPort -ErrorAction SilentlyContinue) { return $true }
    Start-Sleep -Milliseconds 200
  } while ((Get-Date) -lt $deadline)
  $false
}

# Every portproxy entry is inert while IP Helper is stopped. It is set to Automatic, so a host running
# without it bridges nothing, silently, until something starts it. A host with no proxies to bind does
# not need it at all, so failing to start it must not take the rest of the remap down with it.
function Start-IpHelper {
  $service = Get-Service iphlpsvc -ErrorAction SilentlyContinue
  if ($service -and $service.Status -ne 'Running') { Start-Service iphlpsvc -ErrorAction SilentlyContinue }
}

# Bridges one instance. Per instance rather than fleet-wide so the restart worker can re-bridge the
# instance it just booted without sweeping every other one - that sweep is what kept the singleton
# restart task running long after it had already answered its caller.
# Pass -ProxyMap when bridging in a loop, so netsh is read once instead of once per instance.
function Set-AdbBridge {
  param([Parameter(Mandatory)][int]$Index, [Parameter(Mandatory)]$Listener, [hashtable]$ProxyMap)
  $stable = Get-StableAdbPort $Index
  $map = if ($PSBoundParameters.ContainsKey('ProxyMap')) { $ProxyMap } else { Get-AdbProxyMap }
  $existing = $map[$stable]

  # The instance holds its own stable port, so there is nothing to bridge. On 0.0.0.0 it is already
  # reachable; on loopback no proxy can ever help, because 0.0.0.0:P collides with 127.0.0.1:P - that
  # instance needs switching to remote_connect, which only takes effect while it is shut down.
  if ($Listener.LocalPort -eq $stable) {
    if ($null -ne $existing) { Remove-AdbProxy $stable }
    $state = if ($Listener.LocalAddress -eq '0.0.0.0') { 'direct' } else { 'loopback-only' }
    return [pscustomobject]@{ index = $Index; stablePort = $stable; livePort = $stable; state = $state }
  }

  # Rewriting an entry that is already correct drops every adb session running through it, and this
  # runs once a minute - so only touch the bridge when the mapping is actually wrong.
  if ($existing -eq $Listener.LocalPort -and (Test-AdbProxyBound $stable)) {
    return [pscustomobject]@{ index = $Index; stablePort = $stable; livePort = $Listener.LocalPort; state = 'bridged' }
  }

  Remove-AdbProxy $stable
  netsh interface portproxy add v4tov4 listenport=$stable listenaddress=0.0.0.0 connectport=$($Listener.LocalPort) connectaddress=127.0.0.1 | Out-Null
  $state = if (Test-AdbProxyBound $stable) { 'bridged' } else { 'bridge-failed' }
  [pscustomobject]@{ index = $Index; stablePort = $stable; livePort = $Listener.LocalPort; state = $state }
}
