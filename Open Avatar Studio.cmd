@echo off
setlocal
title Avatar Studio
cd /d "%~dp0" || exit /b 1
if not exist "runtime\windows\python_embeded\python.exe" (
    echo Double-click Setup Avatar Studio first.
    pause
    exit /b 1
)
"runtime\windows\python_embeded\python.exe" -s "studio.py" start %*
if errorlevel 1 (
    pause
    exit /b 1
)
