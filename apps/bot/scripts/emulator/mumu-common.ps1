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

function Test-FingerprintMatch {
  param([Parameter(Mandatory)]$Fingerprint, [Parameter(Mandatory)]$Template)
  $Fingerprint.brand -eq $Template.brand -and $Fingerprint.model -eq $Template.model -and
  $Fingerprint.miit -eq $Template.miit -and $Fingerprint.imei -eq $Template.imei
}

# ADB remote is not a MuMuManager setting - it lives in the instance's customer_config.json, and
# device_thumbnail is the only path into the instance directory. Reported as the last dotted segment
# of e.g. "other_setting.adb_debug_setting.mode.remote_connect".
function Get-InstanceAdbMode {
  param([Parameter(Mandatory)]$Settings)
  if (-not $Settings.device_thumbnail) { return $null }
  $config = Join-Path (Split-Path (Split-Path $Settings.device_thumbnail)) 'configs\customer_config.json'
  if (-not (Test-Path $config)) { return $null }
  $choose = (Get-Content $config -Raw | ConvertFrom-Json).setting.other_setting.adb_debug_setting.mode.choose
  if (-not $choose) { return $null }
  ($choose -split '\.')[-1]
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
