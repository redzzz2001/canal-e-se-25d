@echo off
chcp 65001 >nul
title Mega Brain - Programar 7 Dias de Videos (10:00)
cd /d "%~dp0video-engine-25d"
echo ============================================================
echo   MEGA BRAIN - PROGRAMANDO 7 EPISODIOS SEGUIDOS (10:00)
echo ============================================================
echo.
for /L %%i in (1,1,7) do (
    echo.
    echo [DIA %%i/7] Gerando, renderizando e programando episodio...
    python pipeline/run_dual_channel.py
)
echo.
echo [OK] Lote concluido! Verifique os videos programados no YouTube Studio.
pause
