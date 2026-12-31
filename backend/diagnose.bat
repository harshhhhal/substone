@echo off
rem Shows what the backend can see: FFmpeg, GPU, CUDA, downloaded models.
setlocal
cd /d "%~dp0"
if not exist ".venv\.installed" goto :missing
".venv\Scripts\python.exe" -m app.diagnose
pause
exit /b 0
:missing
echo Run start.bat in the project folder first.
pause
exit /b 1
