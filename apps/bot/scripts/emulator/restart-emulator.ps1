# SSH-facing emulator restart trigger. Runs in session 0 (that's where SSH lands), so it can't launch
# a MuMu instance itself - MuMuManager 'launch' no-ops outside the interactive session. It hands the
# work to the interactive MuMuRestartInstance task and relays that task's result to the caller.
#
# The bot service invokes this over SSH: powershell -File C:\bloxswaps\restart-emulator.ps1 -AdbPort <port>
# stdout is one of: OK | ADB_REMOTE_DISABLED | RESTART_TASK_BUSY | ERROR:<msg> | TIMEOUT_WAITING_FOR_TASK
param([Parameter(Mandatory = $true)][int]$AdbPort)

$ErrorActionPreference = 'Stop'
$req = Join-Path $PSScriptRoot 'restart-request.json'
$res = Join-Path $PSScriptRoot 'restart-result.json'
$nonce = [guid]::NewGuid().ToString()

# The task is a singleton (MultipleInstances=IgnoreNew), so triggering it while it is mid-flight is
# silently dropped and nobody ever writes our nonce - the caller would wait out the full 100s and read
# a timeout as a failed power-cycle. Say so up front, and leave the in-flight request untouched.
if ((Get-ScheduledTask -TaskName 'MuMuRestartInstance').State -eq 'Running') {
  Write-Output 'RESTART_TASK_BUSY'
  exit 0
}

# Drop the request for the interactive task and clear any stale result before triggering it.
Remove-Item $res -ErrorAction SilentlyContinue
[pscustomobject]@{ adbPort = $AdbPort; nonce = $nonce } | ConvertTo-Json | Set-Content $req -Encoding utf8

schtasks /run /tn 'MuMuRestartInstance' | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Output "ERROR:schtasks /run failed ($LASTEXITCODE)"; exit 1 }

# Wait for the task to write a result carrying our nonce (guards against reading a previous run's).
$deadline = (Get-Date).AddSeconds(100)
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 2
  if (-not (Test-Path $res)) { continue }
  # The task may be mid-write - a torn/partial JSON read just means "not ready yet", so keep polling.
  try { $r = Get-Content $res -Raw | ConvertFrom-Json } catch { continue }
  if ($r.nonce -ne $nonce) { continue }
  if ($r.status -eq 'OK') { Write-Output 'OK'; exit 0 }
  # adb-remote-off is a known, actionable state, not a wrapper failure - exit 0 so the bot reads the
  # marker off stdout instead of a non-zero exit making its execFile reject and discard it.
  if ($r.status -eq 'ADB_REMOTE_DISABLED') { Write-Output 'ADB_REMOTE_DISABLED'; exit 0 }
  Write-Output ('{0}:{1}' -f $r.status, $r.message)
  exit 1
}
Write-Output 'TIMEOUT_WAITING_FOR_TASK'
exit 1
