# Bridges each emulator's stable adb port (the one the DB stores) to the live port MuMu actually
# bound. Registered as the MuMuAdbRemap task and run again by mumu-restart-task right after a launch,
# so a restarted bot is reachable in seconds instead of waiting out the timer.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

Start-IpHelper

$instances = @(Get-RunningInstances)
$live = @{}
foreach ($vm in $instances) { $live[(Get-StableAdbPort $vm.Index)] = $true }

# A proxy left behind by a stopped instance holds its stable port, so MuMu picks the next one up on
# the next boot and the drift becomes permanent. Sweeping them first lets an instance reclaim its own
# port; anything outside the provisioned range belongs to something else and is left alone.
$ceiling = Get-StableAdbPort ($MAX_INSTANCE_INDEX + 1)
$proxies = Get-AdbProxyMap
$swept = @($proxies.Keys | Where-Object {
  $_ -ge $ADB_PORT_BASE -and $_ -lt $ceiling -and -not $live.ContainsKey($_)
})
foreach ($port in $swept) { Remove-AdbProxy $port; $proxies.Remove($port) }

# One TCP query for the host rather than one per instance - see Get-AdbListenerTable
$listeners = Get-AdbListenerTable

$results = foreach ($vm in $instances) {
  $listener = Select-AdbListener -Index $vm.Index -ProcessId $vm.ProcessId -Table $listeners

  if (-not $listener) {
    [pscustomobject]@{ index = $vm.Index; stablePort = (Get-StableAdbPort $vm.Index); livePort = $null; state = 'no-listener' }
    continue
  }

  Set-AdbBridge -Index $vm.Index -Listener $listener -ProxyMap $proxies
}

$results = @($results)

# Delta licences against android_id, and MuMu has no setting for it - it is a runtime write that
# each boot discards - so it is re-applied here rather than at provision time: this task sees every
# boot, however it happened (console restart, host reboot, or someone launching an instance by hand
# in the GUI). The value is the one belonging to the account currently on that index, so an index
# with no entry is left alone rather than stamped with somebody else's identity.
$identities = Get-InstanceIdentityMap

# One `info -v all` for the whole host: this runs every 60 seconds, and per-instance MuMuManager
# calls are what made the inventory take the better part of a minute.
$mumu = $null
$names = @{}
try {
  $mumu = Resolve-MuMuDir
  foreach ($vm in (Get-MuMuInstances -ManagerPath (Join-Path $mumu 'MuMuManager.exe'))) { $names[$vm.Index] = $vm.Name }
}
catch {
  Write-Warning "Could not list this host's instances ($($_.Exception.Message)) - no entry can be matched to the instance holding its index, so no android_id is applied this pass."
}

# An entry is only usable if the instance on that index is still the one it was recorded against:
# MuMu refills the lowest free index, so a clone deleted outside the provision worker leaves an
# entry whose android_id belongs to somebody other than whoever is sitting there now.
$unmapped = @()
$mismatched = @()
$covered = @()
foreach ($r in $results) {
  $entry = $identities["$($r.index)"]
  $liveName = $names[$r.index]
  if (-not $entry -or -not $entry.androidId) {
    $unmapped += $r.index
    Write-Warning "idx $($r.index) ('$liveName') is running with no recorded identity - it wears whatever android_id this boot generated, which Delta will not licence"
    continue
  }
  if (-not $liveName -or $entry.name -ne $liveName) {
    $mismatched += $r.index
    Write-Warning "idx $($r.index): the identity here was recorded for '$($entry.name)', but the instance on that index is '$liveName' - leaving its android_id alone"
    continue
  }
  $covered += $r.index
}

$corrected = @()
if ($covered.Count) {
  $adb = Join-Path $mumu 'adb.exe'
  # This task fires every minute, so nothing in it may block: adb against a wedged guest never returns
  # on its own, and one such instance would hold the run open until a human killed it.
  $deadline = (Get-Date).AddSeconds($ANDROID_ID_SWEEP_BUDGET_SECONDS)

  # Checked before every call, not once per instance: an instance takes up to five of them, so a
  # per-instance check alone lets one wedged guest overrun the budget several times over.
  foreach ($r in ($results | Where-Object { $_.livePort -and $covered -contains $_.index })) {
    $wanted = $identities["$($r.index)"]

    $target = "127.0.0.1:$($r.livePort)"

    if ((Get-Date) -gt $deadline) { break }
    Invoke-Adb -AdbPath $adb -Arguments @('connect', $target) | Out-Null

    if ((Get-Date) -gt $deadline) { break }
    # Only while Android is up: a write before boot_completed reads back fine and is then discarded
    if ((Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', 'getprop', 'sys.boot_completed')) -ne '1') { continue }

    if ((Get-Date) -gt $deadline) { break }
    $current = Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', 'settings', 'get', 'secure', 'android_id')
    if ($current -eq $wanted.androidId) { continue }

    if ((Get-Date) -gt $deadline) { break }
    Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', 'settings', 'put', 'secure', 'android_id', $wanted.androidId) | Out-Null
    $now = Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', 'settings', 'get', 'secure', 'android_id')
    $corrected += [pscustomobject]@{ index = $r.index; botId = $wanted.botId; was = $current; now = $now; ok = ($now -eq $wanted.androidId) }
  }
}

# Coverage is counted over the instances that are actually running, not over the map: a map holding
# 22 entries for indexes that no longer exist covers none of them, and reported 22 either way.
[pscustomobject]@{
  ranAt        = (Get-Date).ToUniversalTime().ToString('o')
  sweptProxies = $swept
  instances    = $results
  identities   = [pscustomobject]@{
    running    = $results.Count
    covered    = $covered.Count
    unmapped   = $unmapped
    mismatched = $mismatched
  }
  corrected    = $corrected
} | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $PSScriptRoot 'adb-remap-status.json') -Encoding utf8

foreach ($c in ($corrected | Where-Object { -not $_.ok })) {
  Write-Warning "idx $($c.index): android_id would not take (read back '$($c.now)')"
}

foreach ($r in ($results | Where-Object { $_.state -notin 'direct', 'bridged' })) {
  Write-Warning "idx $($r.index) (port $($r.stablePort)): $($r.state)"
}
