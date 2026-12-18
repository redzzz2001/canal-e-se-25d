@echo off
chcp 65001 >nul
title Mega Brain - Ativar Nuvem 24/7 no GitHub
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0video-engine-25d\scripts\setup_github_cloud.ps1"
echo.
pause
