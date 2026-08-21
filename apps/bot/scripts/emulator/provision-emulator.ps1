# SSH-facing provisioning trigger. Runs in session 0, where every MuMuManager mutation no-ops, so it
# hands the work to the interactive MuMuProvisionInstance task and returns as soon as the job is
# queued - a multi-clone provision runs for many minutes, far past any SSH timeout. The caller polls
# -Action Status with the job id.
#
#   -Action Provision -Names 971,972 -IdentitiesB64 <b64> [-Template 1]  -> {"jobId":"<guid>"}
#   -Action Rename -Index 17 -Name 959                                   -> {"jobId":"<guid>"}
#   -Action Delete -Index 17 -Name 959                                   -> {"jobId":"<guid>"}
#   -Action Status -JobId <guid>                                         -> the job status JSON
#
# Delete goes through the same queue as the rest rather than a script of its own, so a delete can
# never run beside a clone: MuMu fills the lowest free index, and an index freed mid-provision is
# one the running job already believes it owns.
#
# Every path that can say something useful prints JSON and exits 0, including {"error":"..."} - a
# non-zero exit makes the bot's execFile reject and discard stdout, which is how a readable failure
# turns into an unreadable one.
param(
  [Parameter(Mandatory = $true)][ValidateSet('Provision', 'Rename', 'Delete', 'Status')][string]$Action,
  [string]$Names = '',
  [int]$Index = -1,
  [string]$Name = '',
  # -1 means "ask the host" - see Get-TemplateIndex; the template is not index 1 on every host
  [int]$Template = -1,
  # One device identity per account, base64 of a UTF-8 JSON array - see the Provision branch below
  [string]$IdentitiesB64 = '',
  [string]$JobId = ''
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
# Only for $TEMPLATE_INSTANCE_INDEX - nothing here reads MuMu, the interactive task does that.
. (Join-Path $PSScriptRoot 'mumu-common.ps1')

# A job whose task died leaves its status 'running' forever, so the queue guard only blocks for as
# long as a real job could plausibly take (a 15-clone run, each with a cold boot).
$STALE_JOB_MINUTES = 60

$requestPath = Join-Path $PSScriptRoot 'provision-request.json'
$statusPath = Join-Path $PSScriptRoot 'provision-status.json'

function Read-Status {
  foreach ($attempt in 1..3) {
    if (-not (Test-Path $statusPath)) { return $null }
    # The task rewrites this file after every step, so a torn read just means "try again".
    try { return (Get-Content $statusPath -Raw | ConvertFrom-Json) } catch { Start-Sleep -Milliseconds 300 }
  }
  $null
}

function Write-Json {
  param([Parameter(Mandatory)]$Payload)
  $Payload | ConvertTo-Json -Depth 8 -Compress
}

if ($Action -eq 'Status') {
  if (-not $JobId) { throw '-Action Status requires -JobId' }
  $status = Read-Status
  if (-not $status -or $status.jobId -ne $JobId) {
    Write-Json ([pscustomobject]@{
        jobId    = $JobId
        action   = $null
        state    = 'error'
        step     = $null
        message  = "No status on this host for job $JobId"
        template = $null
        results  = @()
      })
    exit 0
  }
  Write-Json $status
  exit 0
}

$current = Read-Status
if ($current -and $current.state -eq 'running' -and
    ([datetime]$current.startedAt).ToUniversalTime() -gt (Get-Date).ToUniversalTime().AddMinutes(-$STALE_JOB_MINUTES)) {
  Write-Json ([pscustomobject]@{ error = "Job $($current.jobId) is still running ($($current.step)): $($current.message)" })
  exit 0
}

$jobId = [guid]::NewGuid().ToString()

if ($Action -eq 'Provision') {
  # -Names arrives as one comma-joined token: ssh concatenates the remote args into a single command line.
  $requested = @($Names -split '\s*,\s*' | Where-Object { $_ })
  if (-not $requested.Count) { throw '-Action Provision requires -Names (comma-separated emulator names)' }
  # Base64 for the same reason, taken further: the re-parsed line binds a comma, a quote or a brace to
  # the wrong parameter without a word of complaint - '-Indexes 0,1' once arrived as 1 - and a JSON
  # array is nothing but those. One opaque token is the only shape that survives the trip intact.
  if (-not $IdentitiesB64) { throw '-Action Provision requires -IdentitiesB64 (base64 of the per-account identity JSON)' }
  # Assigned before it is wrapped: PS 5.1's ConvertFrom-Json hands the whole array down the pipeline as
  # one object, so @(...) around the pipe nests it and every batch reads as a single identity.
  $decoded = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($IdentitiesB64)) | ConvertFrom-Json
  $identities = @($decoded)
  if ($identities.Count -ne $requested.Count) {
    throw "-IdentitiesB64 carries $($identities.Count) identities for $($requested.Count) name(s) - one identity per emulator"
  }
  # Resolved here, not by the task: the request is the record of what was asked for, and -1 in it
  # would reach Invoke-Provision as a real index and read the settings of an instance that cannot exist
  if ($Template -lt 0) { $Template = Get-TemplateIndex }
  $request = [pscustomobject]@{
    jobId      = $jobId
    action     = 'provision'
    names      = $requested
    template   = $Template
    identities = $identities
  }
  $step = 'cloning'
}
elseif ($Action -eq 'Delete') {
  if ($Index -lt 0) { throw '-Action Delete requires -Index' }
  # The name is the operator's confirmation and the task re-checks it against the live instance list
  if (-not $Name) { throw '-Action Delete requires -Name' }
  if ($Index -eq (Get-TemplateIndex)) {
    Write-Json ([pscustomobject]@{ error = "Index $Index is the Template every emulator on this host is cloned from, so it cannot be deleted" })
    exit 0
  }
  $request = [pscustomobject]@{ jobId = $jobId; action = 'delete'; index = $Index; name = $Name }
  $step = 'configuring'
}
else {
  if ($Index -lt 0) { throw '-Action Rename requires -Index' }
  if (-not $Name) { throw '-Action Rename requires -Name' }
  $request = [pscustomobject]@{ jobId = $jobId; action = 'rename'; index = $Index; name = $Name }
  $step = 'configuring'
}

$request | ConvertTo-Json -Depth 4 | Set-Content $requestPath -Encoding utf8

# Written here rather than by the task: schtasks returns before the task's first status write, and a
# Status poll landing in that gap must find this job rather than the previous one.
$queued = [pscustomobject]@{
  jobId      = $jobId
  action     = $request.action
  state      = 'running'
  step       = $step
  message    = 'Queued'
  startedAt  = (Get-Date).ToUniversalTime().ToString('o')
  finishedAt = $null
  template   = $null
  results    = @()
}
$queued | ConvertTo-Json -Depth 8 | Set-Content $statusPath -Encoding utf8

schtasks /run /tn 'MuMuProvisionInstance' | Out-Null
if ($LASTEXITCODE -ne 0) {
  $queued.state = 'error'
  $queued.message = "schtasks /run failed ($LASTEXITCODE)"
  $queued.finishedAt = (Get-Date).ToUniversalTime().ToString('o')
  $queued | ConvertTo-Json -Depth 8 | Set-Content $statusPath -Encoding utf8
  Write-Json ([pscustomobject]@{ error = $queued.message })
  exit 0
}

Write-Json ([pscustomobject]@{ jobId = $jobId })
