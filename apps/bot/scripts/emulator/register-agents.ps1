# One scheduled task per bot in the roster, each owning that bot's agent process.
#
# Per-bot rather than one worker that spawns agents, for two reasons learned the hard way: a spawned
# agent is a child of the worker's job object, so the worker's ExecutionTimeLimit kills it; and a
# process nothing owns has to be tracked by a pid file, which goes stale and orphans agents.
#
#   powershell -ExecutionPolicy Bypass -File .\register-agents.ps1
# Run after every roster push. Safe to re-run: an existing task is left alone and a task whose bot
# has left the roster is removed.
$ErrorActionPreference = 'Stop'

$agentDir = Join-Path $PSScriptRoot 'agent'
$roster = Join-Path $agentDir 'roster.json'
if (-not (Test-Path $roster)) { Write-Output '{"error":"no roster.json"}'; exit 0 }

$bots = (Get-Content $roster -Raw | ConvertFrom-Json).bots
$wanted = @{}

foreach ($bot in $bots) {
  if ($bot.name -notmatch '^[A-Za-z0-9_-]+$') {
    Write-Output ("skipped bad bot name: {0}" -f $bot.name)
    continue
  }
  $task = "BloxswapsAgent_$($bot.name)"
  $wanted[$task] = $true

  # Create only. The action is a fixed path and only the bot LIST ever changes, so re-registering an
  # existing task buys nothing - and -Force on a running task would risk killing the agent it is
  # supposed to be managing, on every roster push.
  if (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue) { continue }

  $action = New-ScheduledTaskAction -Execute 'powershell.exe' `
    -Argument ('-NoProfile -ExecutionPolicy Bypass -File "{0}" -BotName {1}' -f (Join-Path $PSScriptRoot 'agent-run.ps1'), $bot.name)

  # Interactive for the same reason MuMuRestartInstance is: nemu_ipc no-ops in session 0.
  # ExecutionTimeLimit ZERO because this task IS the agent - any limit is a kill timer on a healthy
  # bot. IgnoreNew so a restart cannot leave two agents driving one emulator.
  # RestartCount covers the agent dying on its own without waiting for the backend to notice.
  Register-ScheduledTask -TaskName $task `
    -Action $action `
    -Principal (New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Highest) `
    -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
      -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew `
      -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)) | Out-Null
}

# A bot removed from the roster must stop being run, or it keeps trading after being retired.
foreach ($task in Get-ScheduledTask -TaskName 'BloxswapsAgent_*' -ErrorAction SilentlyContinue) {
  if ($wanted.ContainsKey($task.TaskName)) { continue }
  schtasks /end /tn $task.TaskName 2>&1 | Out-Null
  Unregister-ScheduledTask -TaskName $task.TaskName -Confirm:$false
  Write-Output ("removed {0}" -f $task.TaskName)
}

Write-Output ("roster has {0} agent task(s)" -f $wanted.Count)
