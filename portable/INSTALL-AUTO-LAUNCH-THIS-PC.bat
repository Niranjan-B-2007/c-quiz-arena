@echo off
setlocal
cd /d "%~dp0"

set "APP_DIR=%LOCALAPPDATA%\CQuizArena"
set "WATCHER_DEST=%APP_DIR%\usb-watcher.ps1"
set "VBS_DEST=%APP_DIR%\launch-watcher.vbs"
set "SUBDIR_FILE=%APP_DIR%\subdir.txt"
set "TASK_NAME=CQuizArena-USB-Watcher"
set "REG_KEY=HKCU\Software\Microsoft\Windows\CurrentVersion\Run"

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

powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -match '-File\s+[^\r\n]*usb-watcher\.ps1[\x22\s]*$' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1

> "%VBS_DEST%" echo Set sh = CreateObject("WScript.Shell")
>> "%VBS_DEST%" echo sh.Run "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """ ^& sh.ExpandEnvironmentStrings("%%LOCALAPPDATA%%\CQuizArena\usb-watcher.ps1") ^& """", 0, False

schtasks /Delete /TN "%TASK_NAME%" /F >nul 2>&1
reg add "%REG_KEY%" /v "%TASK_NAME%" /t REG_SZ /d "wscript.exe \"%VBS_DEST%\"" /f >nul
if errorlevel 1 (
  echo [ERROR] Could not register auto-launch in "%REG_KEY%".
  pause
  exit /b 1
)

start "" wscript.exe "%VBS_DEST%"

echo [OK] Auto-launch enabled on this PC!
echo      Whenever you plug this pendrive back in, START.bat will run automatically.
echo      Startup Entry  : %REG_KEY%\%TASK_NAME%
echo      Watcher Script : %WATCHER_DEST%
echo.
pause
exit /b 0
