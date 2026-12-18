@echo off
chcp 65001 >nul
title Conectar Canal YouTube - E se... (PT-BR)
cd /d "%~dp0video-engine-25d"
echo ============================================================
echo   CONEXAO UNICA + BRANDING DO CANAL - E se... (PT-BR)
echo ============================================================
echo.
echo [1/2] Escolha o canal "E se..." (PT-BR) na janela do navegador...
python pipeline/05_youtube_upload.py --channel pt-BR --auth-only
if errorlevel 1 (
    echo.
    echo [ERRO] Certifique-se de colocar client_secret.json em video-engine-25d\client_secret.json
    pause
    exit /b 1
)
echo.
echo [2/2] Atualizando descricao e palavras-chave do canal automaticamente...
python pipeline/06_channel_branding.py --channel pt-BR
echo.
echo [OK] Canal "E se..." conectado e configurado!
echo      Para a foto de perfil e banner, suba os arquivos em:
echo      video-engine-25d\assets\branding\avatar_e_se.png
echo      video-engine-25d\assets\branding\banner_e_se.png
pause
