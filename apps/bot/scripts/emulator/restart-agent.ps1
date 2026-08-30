# SSH-facing agent restart trigger. Runs in session 0 (that's where SSH lands), so it cannot start the
# agent itself - the agent reads frames over nemu_ipc, which no-ops outside the interactive session.
# Each bot's agent is owned by its OWN task, so a restart is end-then-run on that one task: no shared
# request file to race over, no pid to go stale, and two bots can restart at the same time.
#
# The bot service invokes this over SSH: powershell -File C:\bloxswaps\restart-agent.ps1 -BotName <name>
# stdout is one of: OK | AGENT_NOT_CONFIGURED | ERROR:<msg> | TIMEOUT_WAITING_FOR_TASK
param([Parameter(Mandatory = $true)][string]$BotName)

$ErrorActionPreference = 'Stop'

# The name comes from a database column and is interpolated into a task name, so it is checked here
# rather than trusted. ssh concatenates its remote args into one string for the host's shell.
# Every answer below exits 0. A non-zero exit makes the caller's execFile reject and throw stdout
# away, so the marker never reaches it and a known state reads as an unknown failure - which the
# reconnect loop charges to the bot until it disables it.
if ($BotName -notmatch '^[A-Za-z0-9_-]+$') { Write-Output 'ERROR:bad bot name'; exit 0 }

$task = "BloxswapsAgent_$BotName"
$existing = Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue
# No task means this host was never told to run this bot. A distinct answer, because looping on it
# would retry a condition that can only be fixed by pushing a roster.
if (-not $existing) { Write-Output 'AGENT_NOT_CONFIGURED'; exit 0 }

# End, then WAIT for it to actually stop before running. The task is a singleton
# (MultipleInstances=IgnoreNew), so a run issued while the old instance is still winding down is
# silently dropped - and the poll below could not tell that apart from a healthy new instance.
schtasks /end /tn $task 2>&1 | Out-Null
$stopBy = (Get-Date).AddSeconds(20)
while ((Get-Date) -lt $stopBy -and (Get-ScheduledTask -TaskName $task).State -eq 'Running') {
  Start-Sleep -Milliseconds 500
}
if ((Get-ScheduledTask -TaskName $task).State -eq 'Running') {
  Write-Output 'ERROR:agent task would not stop'
  exit 0
}

schtasks /run /tn $task | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Output "ERROR:schtasks /run failed ($LASTEXITCODE)"; exit 0 }

# schtasks /run reports SUCCESS and Last Result 0 even when an Interactive task silently no-ops
# because nobody is logged on, so the only trustworthy answer is the task's own observed state.
$deadline = (Get-Date).AddSeconds(30)
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 1
  if ((Get-ScheduledTask -TaskName $task).State -eq 'Running') { Write-Output 'OK'; exit 0 }
}
Write-Output 'TIMEOUT_WAITING_FOR_TASK'
exit 0
