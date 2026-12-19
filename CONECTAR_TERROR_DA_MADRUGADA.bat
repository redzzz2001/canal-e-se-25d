@echo off
chcp 65001 >nul
title Conectar Canal TERROR DA MADRUGADA na Nuvem 24/7
cd /d "%~dp0video-engine-25d"
echo ============================================================
echo   CONEXAO 1-CLIQUE DO CANAL "TERROR DA MADRUGADA" + NUVEM
echo ============================================================
echo.
echo [1/3] Escolha o canal "TERROR DA MADRUGADA" no navegador...
python pipeline/05_youtube_upload.py --channel pt-BR-terror --auth-only
if errorlevel 1 ( pause & exit /b 1 )
echo [2/3] Atualizando descricao e palavras-chave automaticamente...
python pipeline/06_channel_branding.py --channel pt-BR-terror
echo [3/3] Enviando token para os Secrets do GitHub...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$env:Path = \"$env:ProgramFiles\GitHub CLI;$env:Path\"; Get-Content 'tokens\token_pt-BR-terror.json' -Raw | gh secret set YT_TOKEN_PT_BR_TERROR_JSON --repo redzzz2001/canal-e-se-25d"
echo.
echo [OK] CANAL "TERROR DA MADRUGADA" ATIVO NA NUVEM 24/7 (sai todo dia as 22:30)!
pause
