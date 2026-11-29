# SmartStock one-time setup for Windows (PowerShell 5.1 or 7).
#   Double-click scripts\setup.cmd, or run:  powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
# Checks Python 3.11+, Node.js 18+ (20 LTS recommended) and git, offers to install anything
# missing with winget, installs the API and web packages, and creates api\.env.
# Safe to run again at any time.
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
$Api = Join-Path $Root 'api'
$Web = Join-Path $Root 'web'

function Ok($m)   { Write-Host "  [ok] $m" -ForegroundColor Green }
function Warn($m) { Write-Host "  [!]  $m" -ForegroundColor Yellow }
function Fail($m) { Write-Host "  [x]  $m" -ForegroundColor Red; Write-Host ''; exit 1 }
function Step($m) { Write-Host ''; Write-Host $m -ForegroundColor White }
function Has($c)  { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Ask($q)  { $a = Read-Host "  ? $q [y/N]"; return ($a -match '^[Yy]') }

function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}

function Winget-Install($id, $name) {
  if (-not (Has 'winget')) {
    Fail "winget isn't available, so $name can't be installed automatically. Install it yourself, then re-run this script."
  }
  Write-Host "  Installing $name with winget (accept any prompts)..."
  winget install -e --id $id --accept-source-agreements --accept-package-agreements
  Refresh-Path
}

function Find-Python {
  # The 'py' launcher first (it ignores the Microsoft Store 'python' shortcut), then python/python3.
  $candidates = @(@('py', '-3.13'), @('py', '-3.12'), @('py', '-3.11'), @('python'), @('python3'))
  foreach ($c in $candidates) {
    if (-not (Has $c[0])) { continue }
    $a = @()
    if ($c.Length -gt 1) { $a += $c[1] }
    $a += @('-c', 'import sys; print(sys.executable) if sys.version_info >= (3, 11) else sys.exit(1)')
    try {
      $out = & $c[0] @a 2>$null
      if ($LASTEXITCODE -eq 0 -and $out) {
        $exe = ($out | Select-Object -Last 1).ToString().Trim()
        if (Test-Path $exe) { return $exe }
      }
    } catch { }
  }
  return $null
}

function Node-Ok {
  if (-not ((Has 'node') -and (Has 'npm'))) { return $false }
  $v = (node --version 2>$null)
  if (-not $v) { return $false }
  return ([int]($v.TrimStart('v').Split('.')[0]) -ge 18)
}

Write-Host "SmartStock setup  ($Root)" -ForegroundColor Green

# ---------------------------------------------------------------- git -----
Step '1. git'
if (Has 'git') { Ok (git --version) } else {
  Warn 'git is not installed (needed to commit and push).'
  if (Ask 'Install git now?') { Winget-Install 'Git.Git' 'Git'; if (Has 'git') { Ok (git --version) } else { Warn 'Open a NEW terminal after setup so git is found.' } }
  else { Warn 'Skipped. Install it later from https://git-scm.com' }
}

# ------------------------------------------------------------- python -----
Step '2. Python 3.11 or newer (for the Flask API and Gemini SDK)'
$py = Find-Python
if (-not $py) {
  Warn 'No Python 3.11+ found.'
  if (Ask 'Install Python 3.12 now?') { Winget-Install 'Python.Python.3.12' 'Python 3.12'; $py = Find-Python }
  if (-not $py) {
    Fail 'Python 3.11+ is required. Install it from https://www.python.org/downloads/ (tick "Add python.exe to PATH"), open a NEW terminal and re-run.'
  }
}
Ok ("Using " + (& $py --version) + " at $py")

# ---------------------------------------------------------------- node ----
Step '3. Node.js 18+ and npm (for the React web app)'
if (-not (Node-Ok)) {
  Warn 'Node.js 18+ was not found.'
  if (Ask 'Install Node.js LTS now?') { Winget-Install 'OpenJS.NodeJS.LTS' 'Node.js LTS' }
  if (-not (Node-Ok)) { Fail 'Node.js 18+ is required. Install the LTS version from https://nodejs.org, open a NEW terminal and re-run.' }
}
Ok ("Node " + (node --version) + ", npm " + (npm --version))

# ----------------------------------------------------------------- api ----
Step '4. API packages (api\.venv)'
$vpy = Join-Path $Api '.venv\Scripts\python.exe'
if (-not (Test-Path $vpy)) {
  & $py -m venv (Join-Path $Api '.venv')
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $vpy)) { Fail "Couldn't create api\.venv with $py." }
  Ok 'Created api\.venv'
} else { Ok 'api\.venv already exists' }
& $vpy -m pip install --quiet --upgrade pip
if ($LASTEXITCODE -ne 0) { Warn "Couldn't upgrade pip (continuing)." }
& $vpy -m pip install --quiet -r (Join-Path $Api 'requirements.txt')
if ($LASTEXITCODE -ne 0) { Fail 'pip install failed. Check your internet connection and re-run.' }
Ok 'Installed Flask, google-genai and the other API packages'

# ----------------------------------------------------------------- web ----
Step '5. Web packages (web\node_modules)'
Push-Location $Web
if (Test-Path 'package-lock.json') { npm ci --no-audit --no-fund } else { npm install --no-audit --no-fund }
$npmExit = $LASTEXITCODE
Pop-Location
if ($npmExit -ne 0) { Fail 'npm install failed. Close any running dev server, check your internet connection and re-run.' }
Ok 'Web packages installed'

# ----------------------------------------------------------------- env ----
Step '6. API settings (api\.env)'
$envFile = Join-Path $Api '.env'
if (-not (Test-Path $envFile)) { Copy-Item (Join-Path $Api '.env.example') $envFile; Ok 'Created api\.env from api\.env.example' }
else { Ok 'api\.env already exists (left as is)' }
$text = [IO.File]::ReadAllText($envFile)
if ($text -notmatch '(?m)^GEMINI_API_KEY=\S') {
  Write-Host '  Ask SmartStock uses Google Gemini. Get a free key at https://aistudio.google.com/app/apikey'
  $sec = Read-Host '  ? Paste your Gemini API key (or press Enter to skip; it will be hidden)' -AsSecureString
  $key = (New-Object System.Net.NetworkCredential('', $sec)).Password.Trim()
  if ($key) {
    if ($text -match '(?m)^GEMINI_API_KEY=') { $text = [regex]::Replace($text, '(?m)^GEMINI_API_KEY=.*$', "GEMINI_API_KEY=$key") }
    else { $text = $text.TrimEnd() + "`nGEMINI_API_KEY=$key`n" }
    [IO.File]::WriteAllText($envFile, $text, (New-Object Text.UTF8Encoding($false)))
    Ok 'Saved the key in api\.env (this file is git-ignored, never commit it)'
  } else { Warn 'No key: Ask SmartStock will use the built-in answers until you add GEMINI_API_KEY to api\.env.' }
} else { Ok 'GEMINI_API_KEY is set' }

# --------------------------------------------------------------- checks ---
Step '7. Checks'
Push-Location $Api
& $vpy -m pytest -q
if ($LASTEXITCODE -eq 0) { Ok 'API tests passed' } else { Warn 'Some API tests failed (see above).' }
& $vpy check_gemini.py
if ($LASTEXITCODE -ne 0) { Warn "Gemini isn't working yet (see above). The app still runs with built-in answers." }
Pop-Location

Write-Host ''
Write-Host 'Setup finished. Start SmartStock with:' -ForegroundColor Green
Write-Host '  scripts\dev.cmd   (or: powershell -ExecutionPolicy Bypass -File scripts\dev.ps1)' -ForegroundColor Cyan
Write-Host '  then open http://localhost:5173'
