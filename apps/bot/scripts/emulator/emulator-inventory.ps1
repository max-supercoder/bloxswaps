# Emits one JSON object describing every MuMu instance on the host: name, stable adb port, adb mode,
# fingerprint, and whether that fingerprint matches the identity of the account occupying that index
# - null where no account has claimed it. Read-only, so it is safe over SSH in session 0.
#
# `info`'s is_android_started is a lie outside the interactive session, so liveness comes from the
# process table and the TCP table instead. The fingerprint reported here is the instance's persisted
# config - the value its next boot will use; provisioning is what checks it against the live Android.
# -1 means "ask the host" - the template is not the same index everywhere, so it is read from
# host-config.json rather than assumed.
param([int]$Template = -1)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

if ($Template -lt 0) { $Template = Get-TemplateIndex }

$dir = Resolve-MuMuDir
$manager = Join-Path $dir 'MuMuManager.exe'

$instances = @(Get-MuMuInstances -ManagerPath $manager)
# Both of these are one call for the whole host - see their comments; per-instance calls are what
# made this take the better part of a minute.
$allSettings = Get-AllInstanceSettings -ManagerPath $manager
$listeners = Get-AdbListenerTable
$templateFingerprint = Get-InstanceFingerprint -Settings $allSettings[$Template]
# Read once, like the two above - and it keeps every row on one snapshot of a map that a provision
# job may be writing entries into while this runs.
$identities = Get-InstanceIdentityMap

$running = @{}
foreach ($vm in Get-RunningInstances) { $running[$vm.Index] = $vm.ProcessId }

$rows = foreach ($instance in $instances) {
  $settings = $allSettings[$instance.Index]
  $fingerprint = Get-InstanceFingerprint -Settings $settings
  $listener = if ($running.ContainsKey($instance.Index)) {
    Select-AdbListener -Index $instance.Index -ProcessId $running[$instance.Index] -Table $listeners
  } else { $null }

  # Null rather than false where no account has claimed the index: a parked clone or the template
  # wears whatever MuMu randomised for it, and there is nothing yet for that to be wrong against.
  $identity = $identities["$($instance.Index)"]
  $fingerprintOk = if ($identity) {
    Test-FingerprintMatch -Fingerprint $fingerprint -Expected (Get-IdentityFingerprint -Identity $identity)
  } else { $null }

  [pscustomobject]@{
    index         = $instance.Index
    name          = $instance.Name
    stablePort    = Get-StableAdbPort $instance.Index
    running       = $running.ContainsKey($instance.Index)
    adbMode       = Get-InstanceAdbMode -Settings $settings -Index $instance.Index
    livePort      = if ($listener) { $listener.LocalPort } else { $null }
    fingerprint   = $fingerprint
    fingerprintOk = $fingerprintOk
  }
}

[pscustomobject]@{
  readAt        = (Get-Date).ToUniversalTime().ToString('o')
  hostname      = $env:COMPUTERNAME
  mumuDir       = $dir
  maxIndex      = $MAX_INSTANCE_INDEX
  nextFreeIndex = Get-NextFreeIndex ([int[]]$instances.Index)
  template      = [pscustomobject]@{
    index = $Template
    brand = $templateFingerprint.brand
    model = $templateFingerprint.model
    miit  = $templateFingerprint.miit
    imei  = $templateFingerprint.imei
  }
  instances     = @($rows)
} | ConvertTo-Json -Depth 6 -Compress
