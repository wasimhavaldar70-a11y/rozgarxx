@echo off
title RozgarX - push to GitHub
cd /d "%~dp0"

where git >nul 2>&1
if errorlevel 1 (
  echo Git is not installed or not on PATH. Install Git for Windows from https://git-scm.com and run this again.
  pause
  exit /b 1
)

echo Checking that secret files are excluded...
git check-ignore -q .env.local
if errorlevel 1 (
  echo STOPPED: .env.local is NOT excluded by .gitignore. Your secret keys would be uploaded.
  pause
  exit /b 1
)
echo OK - .env.local stays on this computer only.
echo.

git add -A
git commit -m "UI redesign, free candidate access and RozgarX Credits" -m "- New dark hero, How it works, district heat map, FAQ, footer, find-jobs filters" -m "- Candidate dashboard overview redesign, grouped dashboard menus" -m "- Free candidate access, free HR chat, per-job contact toggle (migrations 011, 012)" -m "- RozgarX Credits ledger, career tools and APIs (migration 013)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01FxJRYX7LzQbUkUFe4LRVAy"
echo.
echo Pushing to https://github.com/wasimhavaldar70-a11y/rozgarxx (branch main)...
git push origin main
if errorlevel 1 (
  echo.
  echo PUSH FAILED.
  echo  - If a GitHub sign-in window opened, finish signing in and run this file again.
  echo  - If it says the remote contains work you do not have, tell Claude before doing anything else.
  pause
  exit /b 1
)
echo.
echo DONE - your code is on GitHub.
pause
