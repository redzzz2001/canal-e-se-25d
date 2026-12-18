@echo off
chcp 65001 >nul
title Conectar Instagram Reels na Nuvem 24/7
echo ============================================================
echo   CONEXAO DO INSTAGRAM REELS NA NUVEM (GITHUB SECRETS)
echo ============================================================
echo.
set /p IG_USER_ID=Cole o seu IG_USER_ID (numero da conta profissional): 
set /p IG_ACCESS_TOKEN=Cole o seu IG_ACCESS_TOKEN (token Meta de longa duracao): 
if "%IG_USER_ID%"=="" (
    echo [ERRO] IG_USER_ID vazio.
    pause
    exit /b 1
)
if "%IG_ACCESS_TOKEN%"=="" (
    echo [ERRO] IG_ACCESS_TOKEN vazio.
    pause
    exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$env:Path = \"$env:ProgramFiles\GitHub CLI;$env:Path\"; '%IG_USER_ID%' | gh secret set IG_USER_ID --repo redzzz2001/canal-e-se-25d; '%IG_ACCESS_TOKEN%' | gh secret set IG_ACCESS_TOKEN --repo redzzz2001/canal-e-se-25d"
echo.
echo [OK] Instagram conectado na nuvem 24/7! Os proximos videos serao publicados automaticamente no Reels!
pause
