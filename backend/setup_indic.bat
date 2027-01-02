@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Run start.bat --setup-only first.
  exit /b 1
)
".venv\Scripts\python.exe" -m app.setup_indic
exit /b %errorlevel%
