@echo off
cd /d C:\Users\kakik\aetherion-mmo

echo.
echo  === ETERNAL QUEST - Starting... ===
echo.

if not exist "node_modules" (
    echo  node_modules not found. Running npm install...
    call npm install
    if errorlevel 1 (
        echo  ERROR: npm install failed.
        pause
        exit /b 1
    )
    echo  npm install OK
    echo.
)

if not exist "server.cjs" (
    echo  ERROR: server.cjs not found.
    pause
    exit /b 1
)

REM Remove old tunnel log so we do not pick up the previous URL
if exist tunnel.log del tunnel.log

echo  [1/3] Starting WebSocket Server...
start "EQ-Server" cmd /k "cd /d C:\Users\kakik\aetherion-mmo && node server.cjs"

timeout /t 2 /nobreak >nul

echo  [2/3] Starting Vite Client...
start "EQ-Vite" cmd /k "cd /d C:\Users\kakik\aetherion-mmo && npm run dev"

timeout /t 3 /nobreak >nul

echo  [3/3] Starting Cloudflare Tunnel...
start "EQ-Tunnel" cmd /k "cd /d C:\Users\kakik\aetherion-mmo && cloudflared tunnel --url http://localhost:5173 --logfile tunnel.log"

echo.
echo  Detecting tunnel URL... (up to 60s)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$log='C:\Users\kakik\aetherion-mmo\tunnel.log'; $url=$null; for($i=0;$i -lt 60;$i++){Start-Sleep -Seconds 1; if(Test-Path $log){$m=Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' | Select-Object -Last 1; if($m){$url=$m.Matches[0].Value; break}}}; if($url){Set-Clipboard -Value $url; Write-Host ''; Write-Host ('  URL copied to clipboard: '+$url); }else{Write-Host '  Could not detect URL. Check EQ-Tunnel window.'}"

echo.
echo  === Ready! ===
echo  Local   : http://localhost:5173
echo  Online  : (URL copied to clipboard - just paste it)
echo.
echo  To stop: run stop.bat
echo.
pause