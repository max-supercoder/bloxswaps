# Emits one JSON object describing the host and every running emulator. Read over SSH from session 0,
# so it never calls MuMuManager - that reports every instance as stopped outside the interactive
# session. Everything here comes from CIM, the TCP table, or an adb probe instead.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

# Probes the stable port rather than the live one, so a broken port-proxy shows up as unreachable
# exactly the way the bot service would see it.
function Test-AdbPort {
  param([Parameter(Mandatory)][int]$Port)
  $client = New-Object Net.Sockets.TcpClient
  try {
    $connect = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
    if (-not $connect.AsyncWaitHandle.WaitOne(1000)) { return $false }
    $client.EndConnect($connect)
    return $true
  } catch { return $false } finally { $client.Dispose() }
}

$os = Get-CimInstance Win32_OperatingSystem
$cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average

$statusPath = Join-Path $PSScriptRoot 'adb-remap-status.json'
$remap = if (Test-Path $statusPath) { Get-Content $statusPath -Raw | ConvertFrom-Json } else { $null }
$remapState = @{}
foreach ($i in @($remap.instances)) { if ($i) { $remapState[[int]$i.index] = $i.state } }

$emulators = foreach ($vm in (Get-RunningInstances | Sort-Object Index)) {
  $stable = Get-StableAdbPort $vm.Index
  $listener = Get-LiveAdbListener -Index $vm.Index -ProcessId $vm.ProcessId
  [pscustomobject]@{
    index      = $vm.Index
    stablePort = $stable
    livePort   = if ($listener) { $listener.LocalPort } else { $null }
    remapState = $remapState[$vm.Index]
    adbOk      = Test-AdbPort $stable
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
