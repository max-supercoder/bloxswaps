# Interactive MuMu restart worker. Registered as the MuMuRestartInstance scheduled task that runs in
# the logged-on session, because MuMuManager 'launch' no-ops from session 0 (where the SSH wrapper
# runs). It reads the request the wrapper dropped, checks whether ADB remote is even enabled, and
# power-cycles the instance. All host-specific knowledge (MuMu path, index math, config location)
# lives here so the bot service stays MuMu-agnostic.
$ProgressPreference = 'SilentlyContinue'
$ErrorActionPreference = 'Stop'
$dir = 'C:\bloxswaps'
$req = Join-Path $dir 'restart-request.json'
$res = Join-Path $dir 'restart-result.json'

function Write-Result($nonce, $status, $message) {
  [pscustomobject]@{ nonce = $nonce; status = $status; message = $message } |
    ConvertTo-Json | Set-Content $res -Encoding utf8
}

$nonce = $null

try {
  $request = Get-Content $req -Raw | ConvertFrom-Json
  $nonce = $request.nonce
  $adbPort = [int]$request.adbPort
  # Resolve MuMuManager: prefer the running MuMuNxMain process path (robust to wildly different
  # install layouts across hosts), then the registry, then a bounded filesystem search.
  $mgr = Get-Process MuMuNxMain -ErrorAction SilentlyContinue | Select-Object -First 1 -Expand Path
  if ($mgr) { $mgr = Join-Path (Split-Path $mgr) 'MuMuManager.exe' }
  if (-not ($mgr -and (Test-Path $mgr))) {
    $install = Get-ChildItem 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall' |
      ForEach-Object { Get-ItemProperty $_.PSPath } |
      Where-Object { $_.DisplayName -match 'MuMu' } |
      Select-Object -First 1 -Expand InstallLocation
    if ($install) {
      $mgr = Get-ChildItem $install -Recurse -Filter MuMuManager.exe -ErrorAction SilentlyContinue |
        Select-Object -First 1 -Expand FullName
    }
  }
  if (-not ($mgr -and (Test-Path $mgr))) {
    # Tertiary: probe the known Netease/MuMu install roots per drive - the process and registry lookups
    # can both miss an unregistered or relocated install. Bounded to these roots so it can never turn
    # into a full-disk crawl inside the task's time budget.
    foreach ($root in 'C:\Program Files\Netease', 'D:\Program Files\Netease', 'D:\Mumu', 'C:\Program Files\MuMuPlayerGlobal', 'D:\Program Files\MuMuPlayerGlobal') {
      if (-not (Test-Path $root)) { continue }
      $mgr = Get-ChildItem $root -Recurse -Filter MuMuManager.exe -ErrorAction SilentlyContinue |
        Select-Object -First 1 -Expand FullName
      if ($mgr) { break }
    }
  }
  if (-not ($mgr -and (Test-Path $mgr))) { Write-Result $nonce 'ERROR' 'MuMuManager.exe not found'; return }

  # adbPort -> MuMu instance index. The MuMuAdbRemap scheme uses the stable port 16384 + 32*index, so a
  # port off that grid would truncate to the wrong index and restart the wrong emulator - reject it.
  $offset = $adbPort - 16384
  if ($offset -lt 0 -or ($offset % 32) -ne 0) { Write-Result $nonce 'ERROR' "Invalid MuMu ADB port: $adbPort"; return }
  $index = [int]($offset / 32)

  $settingsRaw = (& $mgr setting -v $index -a 2>$null | Out-String)
  if (-not $settingsRaw.Trim()) { Write-Result $nonce 'ERROR' "No MuMu instance for index $index (port $adbPort)"; return }
  $settings = $settingsRaw | ConvertFrom-Json

  # ADB remote lives in the instance's customer_config.json, NOT in `setting`. device_thumbnail points
  # inside the instance dir (<vmdir>\private_shared\boot_screenshot.png), so walk up two levels to it.
  # An EMPTY/absent `choose` is the factory default and means remote adb is ON (verified on the fleet:
  # every running production instance has an empty choose and is adb-reachable), so only a present,
  # non-remote_connect value is treated as disabled - hence the `$choose -and` guard below.
  $thumb = $settings.device_thumbnail
  if ($thumb) {
    $cfg = Join-Path (Split-Path (Split-Path $thumb)) 'configs\customer_config.json'
    if (Test-Path $cfg) {
      $choose = (Get-Content $cfg -Raw | ConvertFrom-Json).adb_debug_setting.choose
      if ($choose -and $choose -notmatch 'remote_connect') {
        Write-Result $nonce 'ADB_REMOTE_DISABLED' "adb_debug_setting.choose=$choose"
        return
      }
    }
  }

  # Power-cycle: shutdown, settle, launch. Runs interactive, so the launch actually takes. Check each
  # exit code so a MuMuManager failure surfaces as ERROR instead of a false OK.
  & $mgr control -v $index shutdown 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Result $nonce 'ERROR' "shutdown failed for index $index ($LASTEXITCODE)"; return }
  Start-Sleep -Seconds 5
  & $mgr control -v $index launch 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Result $nonce 'ERROR' "launch failed for index $index ($LASTEXITCODE)"; return }

  Write-Result $nonce 'OK' "restarted index $index"
}
catch {
  Write-Result $nonce 'ERROR' $_.Exception.Message
}
