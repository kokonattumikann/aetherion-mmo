@echo off
setlocal EnableExtensions

REM ============================================================
REM Aetherion MMO Cleanup v3 ASCII only
REM Target folder only: C:\Users\kakik\aetherion-mmo
REM This script does NOT delete or edit git_push.bat
REM ============================================================

set "TARGET=C:\Users\kakik\aetherion-mmo"
set "LOG=%TARGET%\cleanup_aetherion_log.txt"

if not exist "%TARGET%\" (
  echo [ABORT] Target folder was not found:
  echo %TARGET%
  pause
  exit /b 1
)

cd /d "%TARGET%"
if errorlevel 1 (
  echo [ABORT] Could not move to target folder:
  echo %TARGET%
  pause
  exit /b 1
)

if /i not "%CD%"=="%TARGET%" (
  echo [ABORT] Current folder is not target folder.
  echo Current: %CD%
  echo Target : %TARGET%
  pause
  exit /b 1
)

echo [%DATE% %TIME%] cleanup v3 start > "%LOG%"
echo Target: %CD% >> "%LOG%"

echo ============================================================
echo Aetherion MMO Cleanup v3
echo Target: %CD%
echo Log   : %LOG%
echo git_push.bat will be kept.
echo ============================================================
echo.

echo [1/3] Removing generated folders...
call :RemoveDir "node_modules"
call :RemoveDir "dist"
call :RemoveDir "build"
call :RemoveDir ".cache"
call :RemoveDir ".vite"
call :RemoveDir ".bin"
call :RemoveDir "logs"
call :RemoveDir "mnt\user-data\outputs"

echo.
echo [2/3] Removing temporary files...
call :DeletePattern "npm-debug.log*"
call :DeletePattern "yarn-debug.log*"
call :DeletePattern "yarn-error.log*"
call :DeletePattern "pnpm-debug.log*"
call :DeletePattern "*.tmp"
call :DeletePattern "*.temp"
call :DeletePattern "*.bak"
call :DeletePattern "*.backup"
call :DeletePattern "*.old"
call :DeletePattern "*.orig"
call :DeletePattern "*.swp"
call :DeletePattern "*.swo"
call :DeletePattern "~*"
call :DeletePattern ".DS_Store"
call :DeletePattern "Thumbs.db"
call :DeletePattern "desktop.ini"

REM Delete normal log files, but keep this cleanup log.
for /f "delims=" %%F in ('dir /a-d /s /b "*.log" 2^>nul') do (
  if /i not "%%F"=="%LOG%" (
    echo Delete file: %%F
    echo Delete file: %%F >> "%LOG%"
    del /f /q "%%F" >> "%LOG%" 2>&1
  )
)

echo.
echo [3/3] Checking protected files...
if exist "git_push.bat" (
  echo OK: git_push.bat exists and was kept.
  echo Protected: git_push.bat exists >> "%LOG%"
) else (
  echo INFO: git_push.bat was not found.
  echo Info: git_push.bat not found >> "%LOG%"
)

if exist ".env" (
  echo INFO: .env was kept.
  echo Kept: .env >> "%LOG%"
)
if exist ".env.local" (
  echo INFO: .env.local was kept.
  echo Kept: .env.local >> "%LOG%"
)

echo [%DATE% %TIME%] cleanup v3 finished >> "%LOG%"

echo.
echo ============================================================
echo Cleanup finished.
echo Log: %LOG%
echo.
echo If you want to run the game next:
echo   cd /d C:\Users\kakik\aetherion-mmo
echo   npm install
echo   npm run dev
echo ============================================================
echo.
pause
exit /b 0

:RemoveDir
if exist "%~1\" (
  echo Remove dir: %~1
  echo Remove dir: %~1 >> "%LOG%"
  rmdir /s /q "%~1" >> "%LOG%" 2>&1
) else (
  echo Skip dir: %~1
  echo Skip dir: %~1 >> "%LOG%"
)
exit /b 0

:DeletePattern
for /f "delims=" %%F in ('dir /a-d /s /b "%~1" 2^>nul') do (
  if /i not "%%~nxF"=="git_push.bat" (
    if /i not "%%~nxF"=="cleanup_aetherion_project_only_v3.bat" (
      echo Delete file: %%F
      echo Delete file: %%F >> "%LOG%"
      del /f /q "%%F" >> "%LOG%" 2>&1
    )
  )
)
exit /b 0
