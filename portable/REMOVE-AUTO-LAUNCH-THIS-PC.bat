@echo off
setlocal

set "APP_DIR=%LOCALAPPDATA%\CQuizArena"
set "TASK_NAME=CQuizArena-USB-Watcher"

echo Removing C Quiz Arena USB auto-launch from this PC...

powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*usb-watcher.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1
schtasks /Delete /TN "%TASK_NAME%" /F >nul 2>&1
if exist "%APP_DIR%" rmdir /S /Q "%APP_DIR%"

echo [OK] Removed %TASK_NAME% and %APP_DIR%.
echo      No background watcher remains on this PC.
echo.
pause
exit /b 0
