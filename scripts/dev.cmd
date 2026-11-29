@echo off
rem Double-click to start the SmartStock API and web app on Windows.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0dev.ps1" %*
pause
