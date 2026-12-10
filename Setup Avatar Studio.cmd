@echo off
setlocal
title Set up Avatar Studio
cd /d "%~dp0" || exit /b 1
if not "%PROCESSOR_ARCHITECTURE%"=="AMD64" goto hardware
if exist "runtime\windows\python_embeded\python.exe" if exist "runtime\windows\ComfyUI\main.py" goto models

if not exist "runtime" mkdir "runtime"
if not exist "runtime" goto failed
set "archive=runtime\ComfyUI_windows_portable_nvidia.7z"
for %%F in ("%archive%") do if "%%~zF"=="2107960067" goto verify
echo Downloading ComfyUI for Windows with NVIDIA support...
curl.exe --fail --location --retry 2 --continue-at - --output "%archive%" "https://github.com/Comfy-Org/ComfyUI/releases/download/v0.47.0/ComfyUI_windows_portable_nvidia.7z"
if errorlevel 1 goto failed

:verify
echo Verifying the ComfyUI download...
powershell.exe -NoProfile -Command "if ((Get-FileHash -LiteralPath 'runtime/ComfyUI_windows_portable_nvidia.7z' -Algorithm SHA256).Hash -ne '8ab3f3f22161689436befe60fcc127a306577ab4eec3b524d0ef6ecd1aed8153') { exit 1 }"
if errorlevel 1 goto bad_archive
echo Extracting ComfyUI...
if not exist "runtime\unpack" mkdir "runtime\unpack"
if not exist "runtime\unpack" goto failed
tar.exe -xf "%archive%" -C "runtime\unpack"
if errorlevel 1 goto failed
if not exist "runtime\unpack\ComfyUI_windows_portable\python_embeded\python.exe" goto failed
if not exist "runtime\unpack\ComfyUI_windows_portable\ComfyUI\main.py" goto failed
move "runtime\unpack\ComfyUI_windows_portable" "runtime\windows" >nul
if errorlevel 1 goto failed
rmdir "runtime\unpack"
del "%archive%"

:models
set "models="
echo 1. FLUX.2 Klein 4B - 8.3 GB, public download
echo 2. FLUX 3 Image Klein - 11 GB, requires Hugging Face access
echo 3. Both models
choice /C 123 /N /M "Choose what to install [1, 2, 3]: "
set "selected=%errorlevel%"
if "%selected%"=="1" set "models=flux2"
if "%selected%"=="2" set "models=flux3"
if "%selected%"=="3" set "models=both"
if not defined models goto failed
"runtime\windows\python_embeded\python.exe" -s "studio.py" download "%models%"
if errorlevel 1 goto failed
echo Setup complete. Double-click Open Avatar Studio to generate an avatar.
pause
exit /b 0

:bad_archive
echo The archive failed its checksum. Removing the incomplete or corrupted download.
del "%archive%"
goto failed

:hardware
echo This starter kit requires Windows on an x64 PC.

:failed
echo Setup stopped. After fixing the error above, run Setup Avatar Studio again.
pause
exit /b 1
