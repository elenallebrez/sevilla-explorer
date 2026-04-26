@echo off
setlocal

netstat -ano | findstr /R /C:":8000 .*LISTENING" >nul
if %errorlevel%==0 (
  echo El puerto 8000 ya esta en uso. Para ver el proceso:
  echo   netstat -ano ^| findstr :8000
  echo Para pararlo:
  echo   taskkill /PID ^<PID^> /F
  exit /b 1
)

cd /d "%~dp0backend"
"%~dp0.venv\Scripts\python.exe" -m uvicorn main:app --host 127.0.0.1 --port 8000
