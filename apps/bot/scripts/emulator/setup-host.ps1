# Run ONCE per emulator host, in the logged-on Administrator session, elevated. Installs every host
# script to C:\bloxswaps and registers the three scheduled tasks the bot service depends on.
#
#   powershell -ExecutionPolicy Bypass -File .\setup-host.ps1
param(
  # Where the bot service reaches the host from - the AWS VPN egress, not the bot host's own address.
  [string]$BotEgressIp = '3.142.86.32',
  # This host's shared android_id - the one Delta's key is registered against, normally the Template's.
  # Omit to leave whatever host-config.json already holds; nothing here ever invents one.
  [string]$AndroidId,
  # The instance clones are cut from. Not index 1 everywhere - cloning the wrong one yields emulators
  # that boot fine and then fail Delta. -1 leaves whatever host-config.json already holds.
  [int]$TemplateIndex = -1
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

$dir = 'C:\bloxswaps'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
foreach ($script in 'mumu-common.ps1', 'restart-emulator.ps1', 'mumu-restart-task.ps1', 'remap-adb.ps1', 'host-metrics.ps1', 'make-emulators.ps1', 'emulator-inventory.ps1', 'provision-emulator.ps1', 'provision-task.ps1', 'agent-run.ps1', 'restart-agent.ps1', 'register-agents.ps1') {
  $source = Join-Path $PSScriptRoot $script
  $target = Join-Path $dir $script
  # Re-running this from the install directory is the normal way to re-register the tasks after the
  # scripts have been copied up, and Copy-Item refuses to overwrite a file with itself.
  if ([IO.Path]::GetFullPath($source) -ne [IO.Path]::GetFullPath($target)) {
    Copy-Item $source $target -Force
  }
}

# MuMuManager 'launch' no-ops in session 0, where the SSH-triggered wrapper runs, so the restart
# worker has to be a task running in the interactive logon session.
$restartAction = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument ('-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f (Join-Path $dir 'mumu-restart-task.ps1'))
Register-ScheduledTask -TaskName 'MuMuRestartInstance' -Force `
  -Action $restartAction `
  -Principal (New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Highest) `
  -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 5)) | Out-Null

# Same reason as the restart task, and the same interactive principal - cloning, renaming, writing a
# fingerprint and launching all no-op in session 0. The time limit covers a multi-clone job: each
# clone is booted one at a time and waits out a cold boot.
$provisionAction = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument ('-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f (Join-Path $dir 'provision-task.ps1'))
Register-ScheduledTask -TaskName 'MuMuProvisionInstance' -Force `
  -Action $provisionAction `
  -Principal (New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Highest) `
  -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)) | Out-Null

# The remap only touches netsh and the TCP table, so it runs as SYSTEM and survives a logged-out host.
$remapAction = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument ('-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f (Join-Path $dir 'remap-adb.ps1'))
# One minute, not five: this timer is the only thing that catches drift the restart path did not
# cause, and the bot is unreachable for however long it waits.
$remapTriggers = @(
  New-ScheduledTaskTrigger -AtStartup
  New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 1) -RepetitionDuration (New-TimeSpan -Days 3650)
)
Register-ScheduledTask -TaskName 'MuMuAdbRemap' -Force `
  -Action $remapAction -Trigger $remapTriggers `
  -Principal (New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest) `
  -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 5)) | Out-Null

# One rule covering every index the host can be provisioned for. The old hand-made rules stopped at
# 17000, which silently excluded index 20 and up.
$ceiling = (Get-StableAdbPort ($MAX_INSTANCE_INDEX + 1)) - 1
foreach ($stale in 'adb-remote-mumu', 'MuMu ADB (bot host)') {
  Remove-NetFirewallRule -DisplayName $stale -ErrorAction SilentlyContinue
}
New-NetFirewallRule -DisplayName 'MuMu ADB (bot host)' -Direction Inbound -Action Allow `
  -Protocol TCP -LocalPort "$ADB_PORT_BASE-$ceiling" -RemoteAddress $BotEgressIp | Out-Null

# Earlier hosts kept ad-hoc copies at two different paths; C:\bloxswaps is the only one now.
foreach ($legacy in 'C:\remap-adb.ps1', 'C:\ProgramData\remap-adb.ps1', 'C:\make-emulators.ps1') {
  Remove-Item $legacy -ErrorAction SilentlyContinue
}

# Host-level settings the scripts read at runtime. Merged rather than overwritten: re-running this to
# pick up a script change must not wipe the android_id the whole host's Delta licensing rests on.
$configPath = Join-Path $dir 'host-config.json'
$config = if (Test-Path $configPath) { Get-Content $configPath -Raw | ConvertFrom-Json } else { [pscustomobject]@{} }
if ($AndroidId) {
  $config | Add-Member -NotePropertyName androidId -NotePropertyValue $AndroidId -Force
}
# Checked against the live instance list, not just the range: every later read dereferences this
# index, so a template that does not exist turns every inventory and provision on the host into a
# null-settings crash long after the typo.
if ($TemplateIndex -ge 0) {
  if ($TemplateIndex -gt $MAX_INSTANCE_INDEX) {
    throw "TemplateIndex must be between 0 and $MAX_INSTANCE_INDEX, got $TemplateIndex"
  }
  $manager = Join-Path (Resolve-MuMuDir) 'MuMuManager.exe'
  $existing = @(Get-MuMuInstances -ManagerPath $manager).Index
  if ($existing -notcontains $TemplateIndex) {
    throw "No MuMu instance at index $TemplateIndex on this host - found $($existing -join ', ')"
  }
  $config | Add-Member -NotePropertyName templateIndex -NotePropertyValue $TemplateIndex -Force
}
$config | ConvertTo-Json -Depth 5 | Set-Content $configPath -Encoding utf8

# The screen-trader agent tree. No task is registered here: agents are one task PER BOT, and which
# bots live on this host comes from a roster the bot service pushes, so register-agents.ps1 does it
# after each push. Created, never overwritten - a re-run to pick up a script change must not wipe a
# roster or a bot's settlement journals, same rule as host-config.json below.
$agentDir = Join-Path $dir 'agent'
New-Item -ItemType Directory -Force -Path $agentDir, (Join-Path $agentDir 'logs'), (Join-Path $agentDir 'settlements') | Out-Null
$rosterPath = Join-Path $agentDir 'roster.json'
if (-not (Test-Path $rosterPath)) {
  [pscustomobject]@{ bots = @() } | ConvertTo-Json -Depth 5 | Set-Content $rosterPath -Encoding utf8
}

& (Join-Path $dir 'remap-adb.ps1')

Write-Host "Installed to $dir. Tasks: MuMuRestartInstance + MuMuProvisionInstance (interactive, $env:USERNAME), MuMuAdbRemap (SYSTEM, 1 min)."
Write-Host "Agent: $agentDir ready. Push a roster, then run register-agents.ps1 to create one task per bot."
Write-Host "Firewall: TCP $ADB_PORT_BASE-$ceiling inbound from $BotEgressIp (indexes 0-$MAX_INSTANCE_INDEX)."
