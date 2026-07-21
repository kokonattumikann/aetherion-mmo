@echo off
cd /d "%~dp0"

git rev-parse --git-dir >nul 2>&1
if errorlevel 1 (
    echo ERROR: Not a git repository.
    echo Put this bat file inside aetherion-mmo folder.
    pause
    exit /b 1
)

git add .

git diff --cached --quiet
if not errorlevel 1 (
    echo No changes.
    pause
    exit /b 0
)

set "MSG="
set /p MSG="Commit message: "
if "%MSG%"=="" set "MSG=update"

git commit -m "%MSG%"
if errorlevel 1 (
    echo ERROR: commit failed.
    pause
    exit /b 1
)

git push
if errorlevel 1 (
    echo ERROR: push failed.
    pause
    exit /b 1
)

echo Done.
pause
