@echo off
setlocal
cd /d "%~dp0"
docker compose version >nul 2>&1
if errorlevel 1 (
  echo Install and start Docker Desktop with Compose, then run this file again.
  pause
  exit /b 1
)
if not exist ".env" (
  powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $a=[guid]::NewGuid().ToString('N'); $b=[guid]::NewGuid().ToString('N'); Set-Content -Encoding ascii -Path .env -Value @( ('DB_ADMIN_PASSWORD='+$a), ('DB_PASSWORD='+$b) )"
  if errorlevel 1 exit /b 1
)
docker compose up --build -d
if errorlevel 1 goto failed
powershell.exe -NoProfile -Command "for($i=0;$i -lt 90;$i++){try{if((Invoke-WebRequest 'http://127.0.0.1:8080/' -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200){exit 0}}catch{}; Start-Sleep 2};exit 1"
if errorlevel 1 goto failed
start "" "http://127.0.0.1:8080/"
exit /b 0
:failed
echo Startup did not complete. Check Docker and the output below.
docker compose logs --tail 30 app
pause
exit /b 1
