# BloxSwaps HTTPS Local Dev Setup
# Run as Administrator: powershell -ExecutionPolicy Bypass -File scripts/setup-https.ps1

$ErrorActionPreference = "Stop"
$domain = "bloxswaps.com"
$certsDir = Join-Path $PSScriptRoot "..\certificates"
$hostsFile = "C:\Windows\System32\drivers\etc\hosts"
$hostsEntry = "127.0.0.1 $domain"

# --- Check admin privileges ---
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "Re-launching as Administrator..." -ForegroundColor Yellow
    Start-Process powershell -Verb RunAs -ArgumentList "-ExecutionPolicy Bypass -File `"$PSCommandPath`""
    exit
}

Write-Host "`n=== BloxSwaps HTTPS Setup ===" -ForegroundColor Cyan

# --- 1. Install mkcert if needed ---
$mkcert = Get-Command mkcert -ErrorAction SilentlyContinue
if (-not $mkcert) {
    Write-Host "`n[1/4] Installing mkcert..." -ForegroundColor Yellow
    winget install FiloSottile.mkcert --accept-package-agreements --accept-source-agreements
    # Refresh PATH
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
    $mkcert = Get-Command mkcert -ErrorAction SilentlyContinue
    if (-not $mkcert) {
        Write-Error "mkcert installation failed. Please install manually and re-run."
        exit 1
    }
} else {
    Write-Host "`n[1/4] mkcert already installed" -ForegroundColor Green
}

# --- 2. Install CA into trust store ---
Write-Host "[2/4] Installing local CA..." -ForegroundColor Yellow
mkcert -install

# --- 3. Generate certificates ---
if (Test-Path (Join-Path $certsDir "$domain.pem")) {
    Write-Host "[3/4] Certificates already exist" -ForegroundColor Green
} else {
    Write-Host "[3/4] Generating certificates..." -ForegroundColor Yellow
    New-Item -ItemType Directory -Path $certsDir -Force | Out-Null
    Push-Location $certsDir
    mkcert -key-file "$domain-key.pem" -cert-file "$domain.pem" $domain
    Pop-Location
    Write-Host "    Certificates saved to $certsDir" -ForegroundColor Green
}

# --- 4. Add hosts entry ---
$hostsContent = Get-Content $hostsFile -Raw
if ($hostsContent -match [regex]::Escape($hostsEntry)) {
    Write-Host "[4/4] Hosts entry already exists" -ForegroundColor Green
} else {
    Write-Host "[4/4] Adding hosts entry..." -ForegroundColor Yellow
    Add-Content -Path $hostsFile -Value "`n$hostsEntry"
    Write-Host "    Added: $hostsEntry" -ForegroundColor Green
}

Write-Host "`n=== Setup Complete ===" -ForegroundColor Cyan
Write-Host "Run 'pnpm dev:https' or 'pnpm start:https' to start the server."
Write-Host "Then open https://$domain in your browser.`n" -ForegroundColor White
