@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
call npm run build
start "" /b cmd /c "timeout /t 3 >nul & start http://localhost:8787"
call npm start
pause
