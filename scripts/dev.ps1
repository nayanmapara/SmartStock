# Start the SmartStock API (http://127.0.0.1:5000) and web app (http://localhost:5173) together.
#   Double-click scripts\dev.cmd, or run:  powershell -ExecutionPolicy Bypass -File scripts\dev.ps1
# Press Ctrl+C to stop both.
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
$Api = Join-Path $Root 'api'
$Web = Join-Path $Root 'web'
$vpy = Join-Path $Api '.venv\Scripts\python.exe'

if (-not (Test-Path $vpy) -or -not (Test-Path (Join-Path $Web 'node_modules'))) {
  Write-Host "SmartStock isn't set up yet. Running scripts\setup.ps1 first..." -ForegroundColor Yellow
  & (Join-Path $PSScriptRoot 'setup.ps1')
  if (-not (Test-Path $vpy)) { exit 1 }
}

$port = 5000
$envFile = Join-Path $Api '.env'
if (Test-Path $envFile) {
  $m = Select-String -Path $envFile -Pattern '^FLASK_PORT=(\d+)' | Select-Object -First 1
  if ($m) { $port = [int]$m.Matches[0].Groups[1].Value }
}
$probe = New-Object System.Net.Sockets.TcpClient
try { $probe.Connect('127.0.0.1', $port); $inUse = $true } catch { $inUse = $false } finally { $probe.Close() }
if ($inUse) { Write-Host "Port $port is already in use (another API still running?). Close it or change FLASK_PORT in api\.env." -ForegroundColor Red; exit 1 }

$apiProc = Start-Process -FilePath $vpy -ArgumentList 'run.py' -WorkingDirectory $Api -NoNewWindow -PassThru
Start-Sleep -Seconds 2
if ($apiProc.HasExited) { Write-Host 'The API failed to start (see the error above).' -ForegroundColor Red; exit 1 }

try {
  Push-Location $Web
  npm run dev
} finally {
  Pop-Location
  if (-not $apiProc.HasExited) { Stop-Process -Id $apiProc.Id -Force -ErrorAction SilentlyContinue }
  Write-Host 'SmartStock stopped.'
}
