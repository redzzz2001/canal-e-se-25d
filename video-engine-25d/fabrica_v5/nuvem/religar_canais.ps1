# Religa os 9 canais com login expirado. Abre o navegador para cada um: escolha a conta/canal certo e autorize.
# Depois envia o login novo para os Secrets do GitHub. Nenhum token aparece na tela.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$repo = 'redzzz2001/canal-e-se-25d'
$canais = [ordered]@{ 'pt-BR-feito'='COMO E FEITO'; 'pt-BR-batalha'='QUEM VENCE?'; 'pt-BR-abrigo'='SOBREVIVENCIA EXTREMA'; 'pt-BR-animal'='ANIMAIS EXPLICADOS'; 'pt-BR-maquinas'='MAQUINAS POR DENTRO'; 'pt-BR-experimento'='EXPERIMENTO EXTREMO'; 'pt-BR-misterios'='MISTERIOS REAIS'; 'pt-BR-espaco'='UNIVERSO EXPLICADO'; 'pt-BR-historia'='HISTORIAS BIZARRAS' }
foreach ($c in $canais.Keys) {
  Write-Host "`n>>> No navegador, escolha o canal: $($canais[$c])" -ForegroundColor Cyan
  Push-Location $raiz
  try { python pipeline\05_youtube_upload.py --channel $c --auth-only } finally { Pop-Location }
  $arq = Join-Path $raiz "tokens\token_$c.json"
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $arq)) { Write-Host "Falhou: $c. Rode o script de novo depois." -ForegroundColor Red; continue }
  $nome = 'YT_TOKEN_' + ($c.ToUpper() -replace '-', '_') + '_JSON'
  Get-Content $arq -Raw | gh secret set $nome -R $repo
  Write-Host "OK: $($canais[$c])" -ForegroundColor Green
}
