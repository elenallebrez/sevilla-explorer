$ErrorActionPreference = "Stop"

Push-Location $PSScriptRoot
try {
  .\.venv\Scripts\python.exe -m http.server 5500
} finally {
  Pop-Location
}
