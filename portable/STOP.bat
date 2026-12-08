@echo off
setlocal
cd /d "%~dp0"

if not exist "%~dp0bin\node.exe" (
  echo [ERROR] Portable Node.js binary not found at "%~dp0bin\node.exe".
  pause
  exit /b 1
)

echo Stopping C Quiz Arena cleanly before USB eject...
"%~dp0bin\node.exe" -e "const fs=require('fs'),path=require('path');const p=path.join(process.cwd(),'data','.runtime.json');if(!fs.existsSync(p)){console.log('Server is not running. Safe to eject pendrive.');process.exit(0);}const r=JSON.parse(fs.readFileSync(p,'utf8'));(async()=>{try{const res=await fetch('http://127.0.0.1:'+r.port+'/api/admin/shutdown',{method:'POST',headers:{'x-shutdown-token':r.shutdownToken},signal:AbortSignal.timeout(3000)});if(!res.ok)throw new Error('HTTP '+res.status);for(let i=0;i<30;i++){if(!fs.existsSync(p))break;await new Promise(ok=>setTimeout(ok,150));}console.log('Server and SQLite database closed cleanly. Safe to eject pendrive.');}catch(e){try{process.kill(r.pid,'SIGTERM');}catch{}try{fs.unlinkSync(p);}catch{}console.log('Cleaned up runtime state. Safe to eject pendrive.');}})();"
echo.
pause
exit /b 0
