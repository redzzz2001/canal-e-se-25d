@echo off
chcp 65001 >nul
title Conectar Canal ISSO ACONTECEU na Nuvem 24/7
cd /d "%~dp0video-engine-25d"
echo ============================================================
echo   CONEXAO 1-CLIQUE DO CANAL "ISSO ACONTECEU" + NUVEM 24/7
echo ============================================================
echo.
echo [1/3] Escolha o canal "ISSO ACONTECEU" na janela do navegador...
python pipeline/05_youtube_upload.py --channel pt-BR-real --auth-only
if errorlevel 1 (
    echo [ERRO] Falha na autorizacao do YouTube.
    pause
    exit /b 1
)
echo.
echo [2/3] Atualizando descricao e palavras-chave do canal automaticamente...
python pipeline/06_channel_branding.py --channel pt-BR-real
echo.
echo [3/3] Enviando token automaticamente para os Secrets do GitHub (Nuvem 24/7)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$env:Path = \"$env:ProgramFiles\GitHub CLI;$env:Path\"; Get-Content 'tokens\token_pt-BR-real.json' -Raw | gh secret set YT_TOKEN_PT_BR_REAL_JSON --repo redzzz2001/canal-e-se-25d"
echo.
echo ============================================================
echo   [OK] CANAL "ISSO ACONTECEU" 100%% ATIVO NA NUVEM 24/7!
echo   Todo dia as 08:30 o robo gera e programa as 10:00 nos
echo   2 canais: "E se..." + "ISSO ACONTECEU"!
echo ============================================================
pause
