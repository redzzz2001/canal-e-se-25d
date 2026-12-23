# ==============================================================================
# CONECTOR 1-CLIQUE — PROJETO MEGA BRAIN (9 NOVOS CANAIS PT-BR)
# Uso: .\CONECTAR_NOVOS_CANAIS.ps1
# Para cada canal que voce escolher, abre o navegador para autorizar o YouTube
# e ja envia o token automaticamente pros GitHub Secrets (100% seguro)!
# ==============================================================================
$ErrorActionPreference = "Stop"
Set-Location "c:\Users\nicolas\Documents\Ficar rico\video-engine-25d"

$canais = @(
    @{ idx = "1"; key = "pt-BR-animal";      name = "ANIMAL EXPLICADO";     secret = "YT_TOKEN_PT_BR_ANIMAL_JSON" },
    @{ idx = "2"; key = "pt-BR-historia";    name = "HISTORIA BIZARRA";     secret = "YT_TOKEN_PT_BR_HISTORIA_JSON" },
    @{ idx = "3"; key = "pt-BR-espaco";      name = "ESPACO EXPLICADO";     secret = "YT_TOKEN_PT_BR_ESPACO_JSON" },
    @{ idx = "4"; key = "pt-BR-mente";       name = "MENTE EXPLICADA";      secret = "YT_TOKEN_PT_BR_MENTE_JSON" },
    @{ idx = "5"; key = "pt-BR-batalha";     name = "QUEM VENCE?";          secret = "YT_TOKEN_PT_BR_BATALHA_JSON" },
    @{ idx = "6"; key = "pt-BR-experimento"; name = "EXPERIMENTO EXTREMO";  secret = "YT_TOKEN_PT_BR_EXPERIMENTO_JSON" },
    @{ idx = "7"; key = "pt-BR-misterios";   name = "MISTERIOS REAIS";      secret = "YT_TOKEN_PT_BR_MISTERIOS_JSON" },
    @{ idx = "8"; key = "pt-BR-futuro";      name = "ANO 2100";             secret = "YT_TOKEN_PT_BR_FUTURO_JSON" },
    @{ idx = "9"; key = "pt-BR-terror";      name = "TERROR DA MADRUGADA";  secret = "YT_TOKEN_PT_BR_TERROR_JSON" }
)

while ($true) {
    Write-Host ""
    Write-Host "=== PROJETO MEGA BRAIN: CONECTAR NOVOS CANAIS ===" -ForegroundColor Cyan
    foreach ($c in $canais) {
        $tok = "tokens\token_$($c.key).json"
        $status = if (Test-Path $tok) { "[CONECTADO]" } else { "[PENDENTE] " }
        $color = if (Test-Path $tok) { "Green" } else { "Yellow" }
        Write-Host ("  [{0}] {1} {2,-22} ({3})" -f $c.idx, $status, $c.name, $c.key) -ForegroundColor $color
    }
    Write-Host "  [0] Sair" -ForegroundColor Gray
    $pick = Read-Host "`nDigite o numero do canal para conectar agora"
    if ($pick -eq "0" -or [string]::IsNullOrWhiteSpace($pick)) { break }
    $sel = $canais | Where-Object { $_.idx -eq $pick }
    if (-not $sel) { Write-Host "Opcao invalida." -ForegroundColor Red; continue }

    Write-Host "`nAbrindo navegador para conectar [$($sel.name)]..." -ForegroundColor Cyan
    python pipeline/05_youtube_upload.py --channel $sel.key --auth-only
    $tokFile = "tokens\token_$($sel.key).json"
    if (Test-Path $tokFile) {
        Write-Host "Enviando $($sel.secret) para GitHub Secrets..." -ForegroundColor Green
        Get-Content -Raw $tokFile | gh secret set $sel.secret -R redzzz2001/canal-e-se-25d
        Write-Host "PRONTO! [$($sel.name)] conectado localmente e na nuvem!" -ForegroundColor Green
    }
}
