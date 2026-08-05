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
$swept = @((Get-AdbProxyMap).Keys | Where-Object {
  $_ -ge $ADB_PORT_BASE -and $_ -lt $ceiling -and -not $live.ContainsKey($_)
})
foreach ($port in $swept) { Remove-AdbProxy $port }

$results = foreach ($vm in $instances) {
  $stable = Get-StableAdbPort $vm.Index
  $listener = Get-LiveAdbListener -Index $vm.Index -ProcessId $vm.ProcessId

  if (-not $listener) {
    [pscustomobject]@{ index = $vm.Index; stablePort = $stable; livePort = $null; state = 'no-listener' }
    continue
  }

  # The instance holds its own stable port, so there is nothing to bridge. On 0.0.0.0 it is already
  # reachable; on loopback no proxy can ever help, because 0.0.0.0:P collides with 127.0.0.1:P - that
  # instance needs switching to remote_connect, which only takes effect while it is shut down.
  if ($listener.LocalPort -eq $stable) {
    Remove-AdbProxy $stable
    $state = if ($listener.LocalAddress -eq '0.0.0.0') { 'direct' } else { 'loopback-only' }
    [pscustomobject]@{ index = $vm.Index; stablePort = $stable; livePort = $stable; state = $state }
    continue
  }

  Remove-AdbProxy $stable
  netsh interface portproxy add v4tov4 listenport=$stable listenaddress=0.0.0.0 connectport=$($listener.LocalPort) connectaddress=127.0.0.1 | Out-Null
  $state = if (Test-AdbProxyBound $stable) { 'bridged' } else { 'bridge-failed' }
  [pscustomobject]@{ index = $vm.Index; stablePort = $stable; livePort = $listener.LocalPort; state = $state }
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
