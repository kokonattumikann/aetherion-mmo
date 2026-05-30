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

echo  [1/3] Starting WebSocket Server...
start "EQ-Server" cmd /k "cd /d C:\Users\kakik\aetherion-mmo && node server.cjs"

timeout /t 2 /nobreak >nul

echo  [2/3] Starting Vite Client...
start "EQ-Vite" cmd /k "cd /d C:\Users\kakik\aetherion-mmo && npm run dev"

timeout /t 3 /nobreak >nul

echo  [3/3] Starting Cloudflare Tunnel...
start "EQ-Tunnel" cmd /k "cd /d C:\Users\kakik\aetherion-mmo && cloudflared tunnel --url http://localhost:5173"

echo.
echo  === Ready! ===
echo  Local   : http://localhost:5173
echo  Online  : See EQ-Tunnel window
echo.
echo  To stop: run stop.bat
echo.
pause
