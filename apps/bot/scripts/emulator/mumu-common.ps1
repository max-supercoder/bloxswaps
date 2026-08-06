# Dot-sourced by the other host scripts. MuMu gives each instance a 32-port block starting at
# 16384 + 32*index; the DB stores that block's first port as the bot's adb_port.
$ADB_PORT_BASE = 16384
$ADB_PORT_STRIDE = 32

# Highest instance index a host is provisioned for. Only sets the firewall ceiling and the range the
# stale-proxy sweep is allowed to touch.
$MAX_INSTANCE_INDEX = 31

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

# The three hosts have three different install layouts, so this tries the known paths, then the
# running process, then the uninstall registry, then a bounded crawl of the plausible roots.
function Resolve-MuMuDir {
  foreach ($d in 'D:\Program Files\Netease\MuMuPlayer\nx_main', 'D:\Mumu\nx_main', 'C:\Program Files\Netease\MuMuPlayer\nx_main') {
    if (Test-Path (Join-Path $d 'MuMuManager.exe')) { return $d }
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
