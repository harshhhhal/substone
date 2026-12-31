@echo off
rem Download models ahead of time, for example:  download_models.bat small medium
rem With no name, the model recommended for this computer is downloaded.
setlocal
cd /d "%~dp0"
if not exist ".venv\.installed" call "..\start.bat" --setup-only
cd /d "%~dp0"
if not exist ".venv\.installed" goto :end
".venv\Scripts\python.exe" -m app.download_models %*
:end
pause
