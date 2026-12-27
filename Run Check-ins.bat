@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 24 is required. Install it from https://nodejs.org/en/download
  start "" "https://nodejs.org/en/download"
  pause
  exit /b 1
)
node --experimental-strip-types src\desktop.ts %*
set "STATUS=%ERRORLEVEL%"
echo.
pause
exit /b %STATUS%
