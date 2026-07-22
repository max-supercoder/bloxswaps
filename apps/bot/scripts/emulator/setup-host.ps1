# Run ONCE per emulator host, in the logged-on Administrator session, elevated. Installs the restart
# wrapper + the interactive MuMuRestartInstance task that the bot service triggers over SSH.
#
#   powershell -ExecutionPolicy Bypass -File .\setup-host.ps1
$ErrorActionPreference = 'Stop'
$dir = 'C:\bloxswaps'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
Copy-Item (Join-Path $PSScriptRoot 'restart-emulator.ps1') (Join-Path $dir 'restart-emulator.ps1') -Force
Copy-Item (Join-Path $PSScriptRoot 'mumu-restart-task.ps1') (Join-Path $dir 'mumu-restart-task.ps1') -Force

# The task runs in the interactive logon session so MuMuManager 'launch' actually takes - it no-ops in
# session 0, where the SSH-triggered wrapper runs.
$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument ('-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f (Join-Path $dir 'mumu-restart-task.ps1'))
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 5)
Register-ScheduledTask -TaskName 'MuMuRestartInstance' -Action $action -Principal $principal `
  -Settings $settings -Force | Out-Null

Write-Host "Installed restart wrapper + MuMuRestartInstance task (runs as $env:USERNAME, interactive)."
