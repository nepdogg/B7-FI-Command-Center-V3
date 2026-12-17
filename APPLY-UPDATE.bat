@echo off
cd /d "%~dp0"
py -3 --version >nul 2>nul
if errorlevel 1 (python patch155.py) else (py -3 patch155.py)
pause
