# Routes ONLY the Roblox client's traffic (TCP and gameplay UDP) out through the account's dedicated
# Oxylabs SOCKS5 exit, using an in-guest tun2socks (hev-socks5-tunnel). Everything else — adb, the
# GPU passthrough socket, system connectivity checks — stays direct, so this never severs the control
# channel the way a full tunnel does.
#
# Only com.roblox.client's uid is routed, so hev itself (uid 0) reaches Oxylabs directly and needs no
# exclusion rules. Nothing here survives a guest reboot (the tun, the routes and the hev process all
# reset), so it is re-applied on every boot from the same minute sweep that restores android_id.
#
#   .\setup-guest-proxy.ps1 -Index 5 -SocksPort 8006
#   .\setup-guest-proxy.ps1 -Index 5 -SocksPort 8006 -SocksUser user-dispal_eWJnq -SocksPass '...'
param(
  [Parameter(Mandatory)][int]$Index,
  # The account's sticky Oxylabs port (BotIdentity.proxyPeerId). One port is one permanent exit IP.
  [Parameter(Mandatory)][int]$SocksPort,
  [string]$SocksHost = 'disp.oxylabs.io',
  # Leave empty when the emulator host's egress IP is whitelisted on Oxylabs; otherwise the account's
  # user/pass, which authenticates from any IP.
  [string]$SocksUser = '',
  [string]$SocksPass = '',
  [string]$TargetPackage = 'com.roblox.client',
  # The tun2socks binary, staged on the host by setup-host.ps1 (hev-socks5-tunnel android-x86_64).
  [string]$HevBinaryPath = 'C:\bloxswaps\hev'
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

if (-not (Test-Path $HevBinaryPath)) {
  throw "tun2socks binary not found at $HevBinaryPath - stage it with setup-host.ps1 first"
}

$adb = Join-Path (Resolve-MuMuDir) 'adb.exe'
$target = "127.0.0.1:$(Get-StableAdbPort $Index)"

# Root is needed to create the tun and write the routing table; the executor already relies on it.
Invoke-Adb -AdbPath $adb -Arguments @('connect', $target) | Out-Null
Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'root') | Out-Null
Start-Sleep -Seconds 2
Invoke-Adb -AdbPath $adb -Arguments @('connect', $target) | Out-Null

# The Roblox uid is what everything hangs off - route it and only it. A missing package means the
# clone was not finished, and routing a uid that does not exist would silently do nothing.
$pkgLine = Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', "pm list packages -U | grep $TargetPackage")
$uid = if ($pkgLine -match 'uid:(\d+)') { $matches[1] } else { $null }
if (-not $uid) {
  throw "$TargetPackage is not installed on index $Index - install the client before routing it"
}

# hev reads the password as YAML, where a bare ~ is null - both credentials are quoted so the exit is
# authenticated with the real value.
$auth = if ($SocksUser) { "  username: '$SocksUser'`n  password: '$SocksPass'`n" } else { '' }
$config = @"
tunnel:
  name: tun0
  mtu: 8500
  ipv4: 172.19.0.1
socks5:
  address: $SocksHost
  port: $SocksPort
$($auth)  udp: 'udp'
misc:
  log-level: warn
"@
$tmp = [IO.Path]::GetTempFileName()
[IO.File]::WriteAllText($tmp, $config)
try {
  Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'push', $HevBinaryPath, '/data/local/tmp/hev') | Out-Null
  Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', 'chmod 755 /data/local/tmp/hev') | Out-Null
  Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'push', $tmp, '/data/local/tmp/hev.yaml') | Out-Null
} finally {
  Remove-Item $tmp -ErrorAction SilentlyContinue
}

# setsid, not a bare &: a child of the adb shell is killed when the next `adb root` restarts adbd,
# which is exactly what the boot sweep does. Detaching keeps the tunnel up across those restarts.
Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', "pkill -f 'tmp/hev'; true") | Out-Null
Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', 'setsid /data/local/tmp/hev /data/local/tmp/hev.yaml </dev/null >/data/local/tmp/hev.log 2>&1 &') | Out-Null
Start-Sleep -Seconds 4

$tun = Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', 'ip -o link show tun0 2>/dev/null')
if (-not $tun) {
  $log = Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', 'cat /data/local/tmp/hev.log 2>/dev/null')
  throw "tun2socks did not bring up tun0 on index $Index - hev log: $log"
}

# Two rules and one route: the Roblox uid's default goes to the tunnel, everything else is untouched.
# Idempotent so the minute sweep can re-run it without stacking duplicates.
Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', 'ip route replace default dev tun0 table 100') | Out-Null
Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', "ip rule del uidrange $uid-$uid lookup 100 2>/dev/null; true") | Out-Null
Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', "ip rule add uidrange $uid-$uid lookup 100 priority 100") | Out-Null

$check = Invoke-Adb -AdbPath $adb -Arguments @('-s', $target, 'shell', "ip route get 1.1.1.1 uid $uid 2>/dev/null | head -1")
if ($check -notmatch 'dev tun0') {
  throw "index $Index : $TargetPackage (uid $uid) is not routed through tun0 - got '$check'"
}

Write-Host "index $Index : $TargetPackage (uid $uid) -> tun0 -> $SocksHost`:$SocksPort"
