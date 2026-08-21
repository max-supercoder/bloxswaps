# Run ONCE per emulator host, in the logged-on Administrator session, elevated. Installs every host
# script to C:\bloxswaps and registers the three scheduled tasks the bot service depends on.
#
#   powershell -ExecutionPolicy Bypass -File .\setup-host.ps1
param(
  # Where the bot service reaches the host from - the AWS VPN egress, not the bot host's own address.
  [string]$BotEgressIp = '3.142.86.32',
  # Only for a host that still has one shared android_id: it seeds a provisional identity for every
  # instance that has no entry yet, including one make-emulators.ps1 added after the first migration.
  # New hosts omit it - identity comes per account, from the provision job.
  [string]$AndroidId,
  # The instance clones are cut from. Not index 1 everywhere - cloning the wrong one yields emulators
  # that boot fine and then fail Delta. -1 leaves whatever host-config.json already holds.
  [int]$TemplateIndex = -1
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

$dir = 'C:\bloxswaps'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
foreach ($script in 'mumu-common.ps1', 'restart-emulator.ps1', 'mumu-restart-task.ps1', 'remap-adb.ps1', 'host-metrics.ps1', 'make-emulators.ps1', 'emulator-inventory.ps1', 'provision-emulator.ps1', 'provision-task.ps1', 'setup-guest-proxy.ps1') {
  $source = Join-Path $PSScriptRoot $script
  $target = Join-Path $dir $script
  # Re-running this from the install directory is the normal way to re-register the tasks after the
  # scripts have been copied up, and Copy-Item refuses to overwrite a file with itself.
  if ([IO.Path]::GetFullPath($source) -ne [IO.Path]::GetFullPath($target)) {
    Copy-Item $source $target -Force
  }
}

# Re-sourced from the install directory so the helpers resolve host-config.json and
# instance-identity.json next to the copies the scheduled tasks run, not next to this checkout.
. (Join-Path $dir 'mumu-common.ps1')

# The in-guest tun2socks (hev-socks5-tunnel, android-x86_64) that setup-guest-proxy.ps1 pushes into
# each emulator. Staged once here; the GitHub release binary is a stable single file.
$hevPath = Join-Path $dir 'hev'
if (-not (Test-Path $hevPath)) {
  $hevUrl = 'https://github.com/heiher/hev-socks5-tunnel/releases/download/2.17.1/hev-socks5-tunnel-android-x86_64'
  & "$env:SystemRoot\System32\curl.exe" -sL --max-time 120 -o $hevPath $hevUrl
  if (-not (Test-Path $hevPath) -or (Get-Item $hevPath).Length -lt 100000) {
    throw "Failed to download the tun2socks binary from $hevUrl"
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
# pick up a script change must not wipe the template index a provision depends on.
$configPath = Join-Path $dir 'host-config.json'
$config = if (Test-Path $configPath) { Get-Content $configPath -Raw | ConvertFrom-Json } else { [pscustomobject]@{} }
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

# android_id used to be one value per host, written to every instance. It now belongs to the account
# occupying an index, so any instance without an entry keeps the id it is already running. Per index
# and on every run, not once per file: make-emulators.ps1 is still the documented way to add an
# emulator by hand, and it writes the host-wide id and no entry at all.
$seedId = if ($AndroidId) { $AndroidId } elseif ($config.PSObject.Properties['androidId']) { [string]$config.androidId } else { $null }
if ($seedId -or $config.PSObject.Properties['androidId']) {
  $mumuManager = Join-Path (Resolve-MuMuDir) 'MuMuManager.exe'
  $instances = @(Get-MuMuInstances -ManagerPath $mumuManager)
  $identities = Get-InstanceIdentityMap
  $missing = @($instances | Where-Object { -not $identities.ContainsKey("$($_.Index)") })

  $seeded = @()
  if ($seedId) {
    foreach ($vm in $missing) {
      # One unreadable instance leaves that index unmapped rather than failing the install - the
      # androidId check below is what then keeps the only record of what it is wearing.
      try { $fingerprint = Get-InstanceFingerprint -Settings (Get-InstanceSettings -ManagerPath $mumuManager -Index $vm.Index) }
      catch {
        Write-Warning "Could not read index $($vm.Index) ($($vm.Name)) to seed it ($($_.Exception.Message)) - it stays unmapped."
        continue
      }
      # provisional, because one android_id across several indexes is a state the database rejects:
      # bot_identity.android_id is unique, so none of these rows can ever be reconciled to a bot.
      $identities["$($vm.Index)"] = [pscustomobject]@{
        botId       = $null
        name        = $vm.Name
        provisional = $true
        androidId   = $seedId
        phoneBrand  = $fingerprint.brand
        phoneModel  = $fingerprint.model
        phoneMiit   = $fingerprint.miit
        phoneImei   = $fingerprint.imei
      }
      $seeded += $vm.Index
    }
  }
  if ($seeded.Count) {
    Save-InstanceIdentityMap -Map $identities
    Write-Warning "Seeded $($seeded.Count) PROVISIONAL identity row(s) - index $($seeded -join ', ') - all sharing android_id $seedId and carrying no botId. Re-provision each of them per account before its next shift."
  }

  # The host-wide value is the only record of what an unseeded instance is wearing, so it only goes
  # once every index has an entry of its own to read instead.
  if ($config.PSObject.Properties['androidId']) {
    $uncovered = @($instances | Where-Object { -not $identities.ContainsKey("$($_.Index)") })
    if ($uncovered.Count) {
      Write-Host "Keeping the host-wide androidId in host-config.json - still no identity entry for index $(($uncovered.Index | Sort-Object) -join ', ')."
    }
    else {
      $config.PSObject.Properties.Remove('androidId')
      $config | ConvertTo-Json -Depth 5 | Set-Content $configPath -Encoding utf8
    }
  }
}

& (Join-Path $dir 'remap-adb.ps1')

Write-Host "Installed to $dir. Tasks: MuMuRestartInstance + MuMuProvisionInstance (interactive, $env:USERNAME), MuMuAdbRemap (SYSTEM, 1 min)."
Write-Host "Firewall: TCP $ADB_PORT_BASE-$ceiling inbound from $BotEgressIp (indexes 0-$MAX_INSTANCE_INDEX)."
