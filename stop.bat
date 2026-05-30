@echo off
echo Stopping Eternal Quest...

taskkill /f /fi "WINDOWTITLE eq EQ-Vite*"    >nul 2>&1
taskkill /f /fi "WINDOWTITLE eq EQ-Server*"  >nul 2>&1
taskkill /f /fi "WINDOWTITLE eq EQ-Tunnel*"  >nul 2>&1
taskkill /f /im "cloudflared.exe"            >nul 2>&1

echo Done.
pause
