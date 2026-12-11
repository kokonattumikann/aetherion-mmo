@echo off
setlocal EnableExtensions
cd /d "%~dp0"

if not exist "%CD%\create_notebook_context.ps1" (
  echo ERROR: create_notebook_context.ps1 was not found.
  echo Keep the BAT and PS1 files in the same folder.
  pause
  exit /b 1
)

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%CD%\create_notebook_context.ps1"
set "EXITCODE=%ERRORLEVEL%"

echo.
if not "%EXITCODE%"=="0" (
  echo ERROR: Context creation failed. Exit code: %EXITCODE%
  pause
  exit /b %EXITCODE%
)

echo SUCCESS: Notebook context files created.
echo.
pause
endlocal
