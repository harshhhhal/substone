@echo off
rem Starts the backend on http://127.0.0.1:8000 (press Ctrl+C to stop).
setlocal
cd /d "%~dp0"
if exist ".venv\.installed" goto :run
call "..\start.bat" --setup-only
if errorlevel 1 goto :fail
:run
cd /d "%~dp0"
".venv\Scripts\python.exe" run.py
if errorlevel 1 goto :fail
exit /b 0
:fail
echo.
echo The backend stopped. See the message above and logs\backend.log.
pause
exit /b 1
