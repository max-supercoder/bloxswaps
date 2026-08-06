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

  & $mgr control -v $index shutdown 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Result $nonce 'ERROR' "shutdown failed for index $index ($LASTEXITCODE)"; return }
  Start-Sleep -Seconds 5

  # The instance is off, which is the only window where adb-remote, root and the fingerprint persist -
  # so enforce all three here rather than detecting drift and refusing. Silent when it works: an
  # emulator that quietly drifted is fixed on its next restart instead of waiting on a human.
  $unenforced = @(Set-InstanceBaseline -ManagerPath $mgr -Index $index)
  if ($unenforced) {
    # Only adb-remote leaves the guest unreachable, and that is the one the bot service alerts on
    $status = if ($unenforced -contains 'adb remote') { 'ADB_REMOTE_DISABLED' } else { 'ERROR' }
    Write-Result $nonce $status "could not enforce $($unenforced -join ', ') on index $index - fix it in the MuMu window"
    return
  }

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
  # whole time. The deadline matches EMULATOR_RESTART_TIMEOUT_MS so we never give up before it does;
  # a timeout throws into the catch below, which the answered guard turns into a no-op.
  # Bridge only the instance we booted. Shelling to the full remap swept every instance on the host,
  # which on a 21-instance host took ~30s of Get-NetTCPConnection - and this task is a singleton, so
  # every second it runs past its own answer is a second the next bot's trigger is silently dropped.
  $listener = Wait-AdbListener -Index $index -TimeoutSeconds 180
  Set-AdbBridge -Index $index -Listener $listener | Out-Null
}
catch {
  # Never overwrite a reply the wrapper may already have read - a failure after that point is the
  # bridge's problem, and the remap timer picks it up.
  if (-not $answered) { Write-Result $nonce 'ERROR' $_.Exception.Message }
}
