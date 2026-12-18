@echo off
chcp 65001 >nul
title Mega Brain - Fabrica Dual-Channel (PT-BR + EN-US)
cd /d "%~dp0video-engine-25d"
echo ============================================================
echo   MEGA BRAIN - FABRICA DIARIA YOUTUBE 2.5D (PT-BR + EN-US)
echo ============================================================
echo.
python pipeline/run_dual_channel.py
echo.
echo Concluido! Verifique a pasta video-engine-25d\output e video-engine-25d\logs.
pause
