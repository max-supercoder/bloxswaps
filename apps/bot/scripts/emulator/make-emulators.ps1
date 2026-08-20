<#
.SYNOPSIS
  Clone new MuMu emulators from a template. Run in the interactive session - MuMuManager no-ops in
  session 0, where SSH lands.

.DESCRIPTION
  Two phases, because the two values MuMu randomises per clone are settable at opposite times: the
  fingerprint only persists while the VM is off, and android_id only exists once it has booted.

.EXAMPLE
  .\make-emulators.ps1 -Count 3 -Names 971,972,973
  # boot the new instances in the MuMu GUI, then:
  .\make-emulators.ps1 -Finalize -AndroidId b67cd298ea0c4649

.NOTES
  android_id is per host: 38.247.161.28 = b67cd298ea0c4649, 205.209.114.74 = 96dbbf2659fe2897,
  209.209.40.135 = 27f8af62359eef65.
#>
param(
  [int]$Count = 1,
  [string[]]$Names = @(),
  [int]$Template = 1,
  [switch]$Finalize,
  [string]$AndroidId = ''
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

$dir = Resolve-MuMuDir
$mm = Join-Path $dir 'MuMuManager.exe'
$adb = Join-Path $dir 'adb.exe'
Write-Host "MuMu: $dir"

if ($Finalize) {
  if (-not $AndroidId) { throw '-Finalize requires -AndroidId (the host''s shared executor android_id)' }
  $running = @{}
  foreach ($vm in Get-RunningInstances) { $running[$vm.Index] = $vm.ProcessId }

  # idx 0 and 1 are the host's own instance and the template - the fleet starts at 2.
  foreach ($idx in ((Get-MuMuInstances -ManagerPath $mm).Index | Where-Object { $_ -ge 2 })) {
    if (-not $running.ContainsKey($idx)) { Write-Host "idx $idx  not running -- skip"; continue }
    $listener = Get-LiveAdbListener -Index $idx -ProcessId $running[$idx]
    if (-not $listener) { Write-Host "idx $idx  no adb listener -- skip"; continue }

    $target = "127.0.0.1:$($listener.LocalPort)"
    & $adb connect $target 2>&1 | Out-Null
    Start-Sleep -Milliseconds 500
    & $adb -s $target shell settings put secure android_id $AndroidId 2>&1 | Out-Null
    $got = ((& $adb -s $target shell settings get secure android_id 2>&1) -join '').Trim()
    $status = if ($got -eq $AndroidId) { 'OK' } else { "FAILED (got '$got')" }
    Write-Host "idx $idx  port $($listener.LocalPort)  android_id -> $status"
  }

  Write-Host "`nFinalize done. Key/launch Delta next - it binds to the uniform android_id."
  exit 0
}

# -Names arrives as one comma-joined token when passed over SSH via -File.
if ($Names.Count -eq 1 -and $Names[0] -match ',') { $Names = $Names[0] -split '\s*,\s*' }
if ($Names.Count -and $Names.Count -ne $Count) { throw "Names count ($($Names.Count)) must equal -Count ($Count)" }

$fingerprint = Get-InstanceFingerprint -Settings (Get-InstanceSettings -ManagerPath $mm -Index $Template)
if (-not $fingerprint.brand) { throw "Could not read the fingerprint of template idx $Template" }
Write-Host "Template fingerprint: $($fingerprint.brand) / $($fingerprint.model) / $($fingerprint.miit) / IMEI $($fingerprint.imei)"

$before = [int[]]@((Get-MuMuInstances -ManagerPath $mm).Index)
Write-Host "Cloning template idx $Template x$Count ..."
& $mm clone -v $Template -n $Count 2>&1 | Out-Null
Start-Sleep -Seconds 2
$new = @((Get-MuMuInstances -ManagerPath $mm).Index | Where-Object { $_ -notin $before } | Sort-Object)
if ($new.Count -ne $Count) { Write-Warning "Expected $Count new clones, found $($new.Count): $($new -join ', ')" }

if ($new | Where-Object { $_ -gt $MAX_INSTANCE_INDEX }) {
  Write-Warning "Index above $MAX_INSTANCE_INDEX - raise MAX_INSTANCE_INDEX in mumu-common.ps1 and re-run setup-host.ps1, or the firewall will not open its adb port."
}

# CPU, RAM, root, resolution and GPU mode are inherited by the clone; only the fingerprint is not.
for ($i = 0; $i -lt $new.Count; $i++) {
  $idx = $new[$i]
  Set-InstanceFingerprint -ManagerPath $mm -Index $idx -Fingerprint $fingerprint
  if ($Names.Count) { & $mm rename -v $idx -n $Names[$i] 2>&1 | Out-Null }
  Write-Host "idx $idx  $(if ($Names.Count) { "named $($Names[$i])  " })fingerprint set  (DB adb_port = $(Get-StableAdbPort $idx))"
}

Write-Host "`nPhase 1 done. Next:"
Write-Host '  1. Boot the new emulators in the MuMu GUI.'
Write-Host '  2. .\make-emulators.ps1 -Finalize -AndroidId <host android_id>'
Write-Host '  3. Insert each bot in the DB with this host''s ip + the adb_port shown above.'
