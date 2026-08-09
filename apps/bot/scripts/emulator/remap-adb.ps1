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
[pscustomobject]@{
  ranAt        = (Get-Date).ToUniversalTime().ToString('o')
  sweptProxies = $swept
  instances    = $results
} | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $PSScriptRoot 'adb-remap-status.json') -Encoding utf8

foreach ($r in ($results | Where-Object { $_.state -notin 'direct', 'bridged' })) {
  Write-Warning "idx $($r.index) (port $($r.stablePort)): $($r.state)"
}
