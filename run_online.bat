@echo off
cd /d C:\Users\kakik\aetherion-mmo
start "Eternal Quest WebSocket" cmd /k "cd /d C:\Users\kakik\aetherion-mmo && node server.cjs"
start "Eternal Quest Vite" cmd /k "cd /d C:\Users\kakik\aetherion-mmo && npm run dev"
timeout /t 3 /nobreak >nul
start "Eternal Quest Tunnel" cmd /k "cd /d C:\Users\kakik\aetherion-mmo && cloudflared tunnel --url http://localhost:5173"
