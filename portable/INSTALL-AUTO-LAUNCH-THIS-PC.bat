@echo off
setlocal
cd /d "%~dp0"

set "APP_DIR=%LOCALAPPDATA%\CQuizArena"
set "WATCHER_DEST=%APP_DIR%\usb-watcher.ps1"
set "SUBDIR_FILE=%APP_DIR%\subdir.txt"
set "TASK_NAME=CQuizArena-USB-Watcher"

echo ============================================================
echo  C Quiz Arena - Enable Auto-Launch When Pendrive Plugged In
echo ============================================================
echo.
echo Note: Windows 10/11 blocks autorun.inf code execution on USB
echo drives by design. Running this installer enables a lightweight,
echo removable watcher ONLY on THIS PC so plugging this pendrive
echo back in automatically runs START.bat and opens the quiz.
echo.
echo To remove anytime, run REMOVE-AUTO-LAUNCH-THIS-PC.bat.
echo.

if not exist "%APP_DIR%" mkdir "%APP_DIR%"
copy /Y "%~dp0usb-watcher.ps1" "%WATCHER_DEST%" >nul

powershell -NoProfile -Command "$p = '%~dp0'.TrimEnd('\'); $r = [System.IO.Path]::GetPathRoot($p); $sub = if ($p.Length -gt $r.Length) { $p.Substring($r.Length) } else { '' }; Set-Content -Path '%SUBDIR_FILE%' -Value $sub -Encoding UTF8"

powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*usb-watcher.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1

schtasks /Delete /TN "%TASK_NAME%" /F >nul 2>&1
schtasks /Create /TN "%TASK_NAME%" /TR "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"%WATCHER_DEST%\"" /SC ONLOGON /F >nul
if errorlevel 1 (
  echo [ERROR] Could not register Scheduled Task "%TASK_NAME%".
  pause
  exit /b 1
)

powershell -NoProfile -Command "Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File','%WATCHER_DEST%')"

echo [OK] Auto-launch enabled on this PC!
echo      Whenever you plug this pendrive back in, START.bat will run automatically.
echo      Scheduled Task: %TASK_NAME%
echo      Watcher Script: %WATCHER_DEST%
echo.
pause
exit /b 0
