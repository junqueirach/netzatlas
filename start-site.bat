@echo off
rem Windows: double-click to start the site.
title Netzatlas
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install it from https://nodejs.org and try again.
) else (
  node scripts\start.mjs
)
echo.
pause
