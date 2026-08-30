# The screen-trader agent for ONE bot. This script IS the agent process: the per-bot scheduled task
# runs it and owns its lifetime, so nothing here forks or tracks a pid.
#
# It must run in the interactive session - the agent reads frames over nemu_ipc, which no-ops in
# session 0 - so the task that runs it uses an Interactive principal, like MuMuRestartInstance.
param([Parameter(Mandatory = $true)][string]$BotName)

$ErrorActionPreference = 'Stop'

# Anything else reaches a path join and a task name, so it is refused here rather than escaped later.
if ($BotName -notmatch '^[A-Za-z0-9_-]+$') { throw "bad bot name: $BotName" }

$agentDir = Join-Path $PSScriptRoot 'agent'
$roster = Join-Path $agentDir 'roster.json'
if (-not (Test-Path $roster)) { throw "no roster at $roster" }

$bot = (Get-Content $roster -Raw | ConvertFrom-Json).bots | Where-Object { $_.name -eq $BotName }
if (-not $bot) { throw "no roster entry for $BotName" }

$python = Join-Path $agentDir 'venv\Scripts\python.exe'
if (-not (Test-Path $python)) { throw "no agent venv at $python - deploy the agent first" }

# Secrets go in the environment, never on the command line: argv is world-readable through WMI.
$env:BLOXSWAPS_BOT_ID = $bot.botId
$env:BLOXSWAPS_BOT_NAME = $bot.name
$env:BLOXSWAPS_ADB_PORT = $bot.adbPort
$env:BLOXSWAPS_SOCKET_URL = $bot.socketUrl
$env:BLOXSWAPS_AUTH_TOKEN = $bot.authToken
$env:BLOXSWAPS_LINK_CODE = $bot.linkCode
$env:BLOXSWAPS_PLACE_ID = $bot.placeId

# One journal directory per bot. They share a host, and the replay sweep globs its whole directory,
# so a shared one has every bot replaying every other bot's legs.
$env:SCREEN_TRADER_SETTLEMENTS = Join-Path $agentDir ('settlements\{0}' -f $BotName)

$build = Join-Path $agentDir 'build.txt'
if (Test-Path $build) { $env:SCREEN_TRADER_BUILD = (Get-Content $build -Raw).Trim() }

$logDir = Join-Path $agentDir 'logs'
New-Item -ItemType Directory -Force -Path $logDir, $env:SCREEN_TRADER_SETTLEMENTS | Out-Null

# Called, not started: the task tracks THIS process, so the agent must be it rather than its child.
# A child would outlive the task and become an orphan nothing can find to stop.
& $python -m screen_trader.agent *>> (Join-Path $logDir ('{0}.log' -f $BotName))
exit $LASTEXITCODE
