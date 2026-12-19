@echo off
chcp 65001 >nul
title Conectar Canal JOGADA BILIONARIA na Nuvem 24/7
cd /d "%~dp0video-engine-25d"
echo ============================================================
echo   CONEXAO 1-CLIQUE DO CANAL "JOGADA BILIONARIA" + NUVEM 24/7
echo ============================================================
echo.
echo [1/3] Escolha o canal "JOGADA BILIONARIA" no navegador...
python pipeline/05_youtube_upload.py --channel pt-BR-negocios --auth-only
if errorlevel 1 ( pause & exit /b 1 )
echo [2/3] Atualizando descricao e palavras-chave automaticamente...
python pipeline/06_channel_branding.py --channel pt-BR-negocios
echo [3/3] Enviando token para os Secrets do GitHub...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$env:Path = \"$env:ProgramFiles\GitHub CLI;$env:Path\"; Get-Content 'tokens\token_pt-BR-negocios.json' -Raw | gh secret set YT_TOKEN_PT_BR_NEGOCIOS_JSON --repo redzzz2001/canal-e-se-25d"
echo.
echo [OK] CANAL "JOGADA BILIONARIA" ATIVO NA NUVEM 24/7 (sai todo dia as 19:30)!
pause
