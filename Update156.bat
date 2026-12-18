@echo off
cd /d "%~dp0"
py -3 --version >nul 2>nul
if errorlevel 1 (python Update156.py) else (py -3 Update156.py)
pause
