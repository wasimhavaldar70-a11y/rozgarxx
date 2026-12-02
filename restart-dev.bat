@echo off
title MahaJobs dev server
cd /d "%~dp0"
echo Stopping anything running on port 3000...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>&1
timeout /t 2 /nobreak >nul
echo Starting MahaJobs on http://localhost:3000 ...
call npm run dev
pause
