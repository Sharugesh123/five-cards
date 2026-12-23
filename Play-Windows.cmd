@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 from https://nodejs.org and reopen this file. & pause & exit /b 1)
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
node server.cjs
pause
