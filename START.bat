@echo off
title AGENT TAMIL Studio
cd /d %~dp0
echo Starting AGENT TAMIL ^(API :4317, Web :5173^)...
echo Opening http://localhost:5173 in a few seconds. Close this window to stop.
start "AGENT TAMIL" cmd /k npm run dev
timeout /t 7 >nul
start http://localhost:5173
