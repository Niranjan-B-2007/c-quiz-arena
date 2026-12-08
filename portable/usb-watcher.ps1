$ErrorActionPreference = "SilentlyContinue"
$configDir = Join-Path $env:LOCALAPPDATA "CQuizArena"
$subdirFile = Join-Path $configDir "subdir.txt"
$sub = ""
if (Test-Path $subdirFile) {
  $sub = (Get-Content $subdirFile -Raw).Trim().Trim("\")
}

$lastLaunched = @{}

function Launch-IfPendrive {
  param([string]$DriveRoot)
  if (-not $DriveRoot) { return }
  if (-not $DriveRoot.EndsWith("\")) { $DriveRoot += "\" }
  if ($DriveRoot.StartsWith($env:SystemDrive, [System.StringComparison]::OrdinalIgnoreCase)) { return }

  $candidates = @($DriveRoot)
  if ($sub) {
    $candidates += (Join-Path $DriveRoot $sub)
  }

  foreach ($dir in $candidates) {
    $startBat = Join-Path $dir "START.bat"
    $serverMjs = Join-Path $dir "server.mjs"
    $quizDb = Join-Path $dir "data\quiz.db"

    if ((Test-Path $startBat) -and (Test-Path $serverMjs) -and (Test-Path $quizDb)) {
      $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
      if ($lastLaunched.ContainsKey($dir) -and ($now - $lastLaunched[$dir]) -lt 8) {
        continue
      }

      $runtimeFile = Join-Path $dir "data\.runtime.json"
      if (Test-Path $runtimeFile) {
        try {
          $rt = Get-Content $runtimeFile -Raw | ConvertFrom-Json
          $res = Invoke-WebRequest -Uri ("http://127.0.0.1:" + $rt.port + "/api/health") -TimeoutSec 2 -UseBasicParsing
          if ($res.StatusCode -eq 200) {
            continue
          }
        } catch {}
      }

      $lastLaunched[$dir] = $now
      Start-Process -FilePath "cmd.exe" -ArgumentList @("/c", "`"$startBat`"") -WorkingDirectory $dir
    }
  }
}

Register-WmiEvent -Query "SELECT * FROM Win32_VolumeChangeEvent WHERE EventType = 2" -SourceIdentifier "CQuizArenaUsbArrival" | Out-Null

try {
  while ($true) {
    $evt = Wait-Event -SourceIdentifier "CQuizArenaUsbArrival" -Timeout 30
    if ($evt) {
      $driveName = $evt.SourceEventArgs.NewEvent.DriveName
      Remove-Event -EventIdentifier $evt.EventIdentifier -ErrorAction SilentlyContinue
      if ($driveName) {
        Start-Sleep -Milliseconds 600
        Launch-IfPendrive -DriveRoot $driveName
      }
    }
  }
} finally {
  Unregister-Event -SourceIdentifier "CQuizArenaUsbArrival" -ErrorAction SilentlyContinue
}
