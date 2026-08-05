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
$answered = $false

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
  # the only path into the instance dir. A restart cannot fix a local_connect instance - it comes back
  # bound to loopback and just as unreachable - so report it instead of reporting a restart that worked.
  $thumb = $settings.device_thumbnail
  if ($thumb) {
    $cfg = Join-Path (Split-Path (Split-Path $thumb)) 'configs\customer_config.json'
    if (Test-Path $cfg) {
      $choose = (Get-Content $cfg -Raw | ConvertFrom-Json).setting.other_setting.adb_debug_setting.mode.choose
      if ($choose -and $choose -notmatch 'remote_connect') {
        Write-Result $nonce 'ADB_REMOTE_DISABLED' "adb debug mode is $(($choose -split '\.')[-1]) - switch the instance to remote_connect while it is shut down"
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

  # Answer as soon as the launch is accepted. The SSH wrapper gives up after 100s and the bot's own
  # adb poll has the full EMULATOR_RESTART_TIMEOUT_MS, so blocking the reply on the boot below turned
  # a slow cold boot - the exact case the wait exists for - into TIMEOUT_WAITING_FOR_TASK.
  Write-Result $nonce 'OK' "restart triggered for index $index"
  $answered = $true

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
}
catch {
  # Never overwrite a reply the wrapper may already have read - a failure after that point is the
  # bridge's problem, and the remap timer picks it up.
  if (-not $answered) { Write-Result $nonce 'ERROR' $_.Exception.Message }
}
