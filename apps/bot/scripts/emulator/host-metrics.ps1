# Emits one JSON object describing the host and every running emulator. Read over SSH from session 0,
# so it never calls MuMuManager - that reports every instance as stopped outside the interactive
# session. Everything here comes from CIM, the TCP table, or an adb probe instead.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

# A TCP connect is not evidence: a port-proxy completes the handshake and only then discovers its
# backend is gone, so a dangling bridge probes as healthy. Reachability is decided from who actually
# serves the stable port instead.
function Get-ServedBy {
  param($Listener, [Parameter(Mandatory)][int]$StablePort, $ProxyTarget)
  if ($Listener -and $Listener.LocalAddress -eq '0.0.0.0' -and $Listener.LocalPort -eq $StablePort) { return 'instance' }
  if ($ProxyTarget -and $Listener -and $ProxyTarget -eq $Listener.LocalPort) { return 'proxy' }
  if ($ProxyTarget) { return 'proxy-dangling' }
  return 'none'
}

$os = Get-CimInstance Win32_OperatingSystem
$cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average

$statusPath = Join-Path $PSScriptRoot 'adb-remap-status.json'
$remap = if (Test-Path $statusPath) { Get-Content $statusPath -Raw | ConvertFrom-Json } else { $null }
$remapState = @{}
foreach ($i in @($remap.instances)) { if ($i) { $remapState[[int]$i.index] = $i.state } }

$proxies = Get-AdbProxyMap
# One TCP query for the host rather than one per instance - see Get-AdbListenerTable
$listeners = Get-AdbListenerTable

$emulators = foreach ($vm in (Get-RunningInstances | Sort-Object Index)) {
  $stable = Get-StableAdbPort $vm.Index
  $listener = Select-AdbListener -Index $vm.Index -ProcessId $vm.ProcessId -Table $listeners
  $servedBy = Get-ServedBy -Listener $listener -StablePort $stable -ProxyTarget $proxies[$stable]
  [pscustomobject]@{
    index      = $vm.Index
    stablePort = $stable
    livePort   = if ($listener) { $listener.LocalPort } else { $null }
    remapState = $remapState[$vm.Index]
    servedBy   = $servedBy
    adbOk      = $servedBy -in 'instance', 'proxy'
    bootedAt   = $vm.StartedAt.ToUniversalTime().ToString('o')
  }
}

$gpu = if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) {
  $fields = (nvidia-smi --query-gpu=name,memory.used,memory.total,utilization.gpu --format=csv,noheader,nounits) -split '\s*,\s*'
  [pscustomobject]@{ name = $fields[0]; vramUsedMb = [int]$fields[1]; vramTotalMb = [int]$fields[2]; utilisation = [int]$fields[3] }
} else { $null }

[pscustomobject]@{
  readAt          = (Get-Date).ToUniversalTime().ToString('o')
  hostname        = $env:COMPUTERNAME
  cpuPercent      = $cpu
  memoryTotalMb   = [int]($os.TotalVisibleMemorySize / 1KB)
  memoryFreeMb    = [int]($os.FreePhysicalMemory / 1KB)
  bootedAt        = $os.LastBootUpTime.ToUniversalTime().ToString('o')
  disks           = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object {
                      [pscustomobject]@{ drive = $_.DeviceID; freeGb = [math]::Round($_.FreeSpace / 1GB, 1); totalGb = [math]::Round($_.Size / 1GB, 1) }
                    })
  gpu             = $gpu
  adbRemapRanAt   = $remap.ranAt
  emulators       = @($emulators)
} | ConvertTo-Json -Depth 5 -Compress
