# Interactive MuMu restart worker, registered as the MuMuRestartInstance task. It exists because
# MuMuManager 'launch' no-ops in session 0, where the SSH wrapper runs. All host-specific knowledge
# lives here so the bot service stays MuMu-agnostic.
$ProgressPreference = 'SilentlyContinue'
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

$req = Join-Path $PSScriptRoot 'restart-request.json'
$res = Join-Path $PSScriptRoot 'restart-result.json'

function Write-Result($nonce, $status, $message) {
  [pscustomobject]@{ nonce = $nonce; status = $status; message = $message } |
    ConvertTo-Json | Set-Content $res -Encoding utf8
}

$nonce = $null

try {
  $request = Get-Content $req -Raw | ConvertFrom-Json
  $nonce = $request.nonce
  $adbPort = [int]$request.adbPort
  $index = Get-InstanceIndex $adbPort
  $mgr = Join-Path (Resolve-MuMuDir) 'MuMuManager.exe'

  $settingsRaw = (& $mgr setting -v $index -a 2>$null | Out-String)
  if (-not $settingsRaw.Trim()) { Write-Result $nonce 'ERROR' "No MuMu instance for index $index (port $adbPort)"; return }
  $settings = $settingsRaw | ConvertFrom-Json

  # ADB remote lives in the instance's customer_config.json, not in `setting`, and device_thumbnail is
  # the only path into the instance dir. An empty `choose` is the factory default and means remote is on.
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

  & $mgr control -v $index shutdown 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Result $nonce 'ERROR' "shutdown failed for index $index ($LASTEXITCODE)"; return }
  Start-Sleep -Seconds 5

  # Free the stable port before booting. A proxy left holding it is what makes MuMu pick the next port
  # up and keeps the instance permanently drifted.
  Remove-AdbProxy $adbPort

  & $mgr control -v $index launch 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Result $nonce 'ERROR' "launch failed for index $index ($LASTEXITCODE)"; return }

  # Re-bridge the moment the instance binds. Remapping once after a fixed wait is what left a slow
  # cold boot unbridged until the 5-minute timer, with the bot reconnecting against a dead port the
  # whole time. The deadline matches EMULATOR_RESTART_TIMEOUT_MS so we never give up before it does.
  $deadline = (Get-Date).AddSeconds(180)
  $listener = $null
  while (-not $listener -and (Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 3
    $vm = Get-RunningInstances | Where-Object { $_.Index -eq $index } | Select-Object -First 1
    if ($vm) { $listener = Get-LiveAdbListener -Index $index -ProcessId $vm.ProcessId }
  }
  if ($listener) { & (Join-Path $PSScriptRoot 'remap-adb.ps1') | Out-Null }

  $reached = if ($listener) { "adb on $($listener.LocalPort)" } else { 'adb not up yet' }
  Write-Result $nonce 'OK' "restarted index $index ($reached)"
}
catch {
  Write-Result $nonce 'ERROR' $_.Exception.Message
}
