$ErrorActionPreference = "Stop"

$projectDir = $PSScriptRoot
$python = Join-Path $projectDir ".venv\Scripts\python.exe"
$backendDir = Join-Path $projectDir "backend"
$port = 8000

if (-not (Test-Path $python)) {
  Write-Error "No existe $python. Crea el entorno con: python -m venv .venv"
}

$listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) {
  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction SilentlyContinue
  Write-Host "El puerto $port ya esta en uso por el proceso $($listener.OwningProcess)."
  if ($process) {
    Write-Host $process.CommandLine
  }
  Write-Host "Para reiniciar el backend: Stop-Process -Id $($listener.OwningProcess) -Force"
  exit 1
}

Push-Location $backendDir
try {
  & $python -m uvicorn main:app --host 127.0.0.1 --port $port
} finally {
  Pop-Location
}
