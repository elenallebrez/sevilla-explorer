$ErrorActionPreference = "Stop"

$processes = Get-CimInstance Win32_Process -Filter "name = 'python.exe'" |
  Where-Object { $_.CommandLine -like "*-m uvicorn main:app*--port 8000*" }

if (-not $processes) {
  Write-Host "No hay ningun backend de Turismo Sevilla escuchando en el puerto 8000."
  exit 0
}

foreach ($process in $processes) {
  Write-Host "Parando backend PID $($process.ProcessId)"
  Stop-Process -Id $process.ProcessId -Force
}
