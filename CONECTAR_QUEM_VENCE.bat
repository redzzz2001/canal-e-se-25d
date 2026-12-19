@echo off
chcp 65001 >nul
title Conectar Canal QUEM VENCE na Nuvem 24/7
cd /d "%~dp0video-engine-25d"
echo ============================================================
echo   CONEXAO 1-CLIQUE DO CANAL "QUEM VENCE?" + NUVEM 24/7
echo ============================================================
echo.
echo [1/3] Escolha o canal "QUEM VENCE?" no navegador...
python pipeline/05_youtube_upload.py --channel pt-BR-batalha --auth-only
if errorlevel 1 ( pause & exit /b 1 )
echo [2/3] Atualizando descricao e palavras-chave automaticamente...
python pipeline/06_channel_branding.py --channel pt-BR-batalha
echo [3/3] Enviando token para os Secrets do GitHub...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$env:Path = \"$env:ProgramFiles\GitHub CLI;$env:Path\"; Get-Content 'tokens\token_pt-BR-batalha.json' -Raw | gh secret set YT_TOKEN_PT_BR_BATALHA_JSON --repo redzzz2001/canal-e-se-25d"
echo.
echo [OK] CANAL "QUEM VENCE?" ATIVO NA NUVEM 24/7 (sai todo dia as 16:30)!
pause
