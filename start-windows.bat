@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js fehlt. Bitte einmalig von https://nodejs.org installieren (LTS-Version^), dann erneut starten.
  pause
  exit /b 1
)
start "" http://localhost:8080
node server.js
pause
