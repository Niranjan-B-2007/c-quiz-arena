@echo off
setlocal
cd /d "%~dp0"

if not exist "%~dp0bin\node.exe" (
  echo [ERROR] Portable Node.js binary not found at "%~dp0bin\node.exe".
  pause
  exit /b 1
)

if not exist "%~dp0data\quiz.db" (
  echo [ERROR] SQLite database not found at "%~dp0data\quiz.db".
  pause
  exit /b 1
)

echo Checking for existing C Quiz Arena instance...
"%~dp0bin\node.exe" -e "const fs=require('fs'),path=require('path');const p=path.join(process.cwd(),'data','.runtime.json');if(fs.existsSync(p)){try{const r=JSON.parse(fs.readFileSync(p,'utf8'));fetch('http://127.0.0.1:'+r.port+'/api/health').then(res=>res.ok?process.exit(10):process.exit(0)).catch(()=>process.exit(0));}catch{process.exit(0);}}"
if errorlevel 10 (
  echo C Quiz Arena is already running! Opening browser...
  "%~dp0bin\node.exe" -e "const fs=require('fs'),cp=require('child_process');const r=JSON.parse(fs.readFileSync('data/.runtime.json','utf8'));cp.execFile('cmd',['/c','start','','http://localhost:'+r.port]);"
  exit /b 0
)

echo Starting C Quiz Arena Portable Server...
start "C Quiz Arena Server" "%~dp0bin\node.exe" "%~dp0server.mjs" --open
exit /b 0
