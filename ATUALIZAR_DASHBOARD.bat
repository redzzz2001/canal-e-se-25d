@echo off
chcp 65001 >nul
title Atualizar Mega Brain Analytics + Juiz
cd /d "%~dp0"
python video-engine-25d/pipeline/09_dashboard_collector.py
powershell -NoProfile -ExecutionPolicy Bypass -Command "$env:Path = \"$env:ProgramFiles\GitHub CLI;$env:Path\"; $tmp = Join-Path $env:TEMP 'megabrain-analytics-site'; if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }; New-Item -ItemType Directory -Force $tmp | Out-Null; Copy-Item 'dashboard\index.html' (Join-Path $tmp 'index.html'); Copy-Item 'dashboard\dashboard_data.json' (Join-Path $tmp 'dashboard_data.json'); Set-Location $tmp; git init -q; git config user.name 'Nicolas'; git config user.email 'nicolas@local'; git add .; git commit -q -m 'chore: atualiza analytics'; git branch -M main; git remote add origin https://github.com/redzzz2001/megabrain-analytics.git; git push -f origin main"
echo.
echo [OK] Dashboard atualizado em: https://redzzz2001.github.io/megabrain-analytics/
pause
