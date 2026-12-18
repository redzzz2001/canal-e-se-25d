$ErrorActionPreference = "Continue"
$RepoRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path))
$EngineDir = Join-Path $RepoRoot "video-engine-25d"
Set-Location $RepoRoot

# Garante que gh esta no PATH
$ghPaths = @(
    "$env:ProgramFiles\GitHub CLI",
    "$env:LOCALAPPDATA\Programs\GitHub CLI"
)
foreach ($p in $ghPaths) {
    if ((Test-Path $p) -and ($env:Path -notlike "*$p*")) {
        $env:Path = "$p;$env:Path"
    }
}

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host "[ERRO] GitHub CLI (gh) nao encontrado. Instale com: winget install GitHub.cli" -ForegroundColor Red
    exit 1
}

Write-Host "=== [1/4] Verificando login no GitHub ===" -ForegroundColor Cyan
gh auth status 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Abrindo navegador para autorizar o GitHub (so 1 clique)..." -ForegroundColor Yellow
    gh auth login --hostname github.com --git-protocol https --web
    if ($LASTEXITCODE -ne 0) { exit 1 }
}

$RepoName = "canal-e-se-25d"
$User = (gh api user --jq ".login").Trim()
$FullRepo = "$User/$RepoName"

Write-Host "=== [2/4] Criando/conectando repositorio privado $FullRepo ===" -ForegroundColor Cyan
$exists = $true
gh repo view $FullRepo 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { $exists = $false }

if (-not $exists) {
    gh repo create $RepoName --private --source="$RepoRoot" --remote=origin --push
} else {
    $remotes = git remote
    if ($remotes -notcontains "origin") {
        git remote add origin "https://github.com/$FullRepo.git"
    }
    git push -u origin main
}
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "=== [3/4] Enviando automaticamente os 4 Secrets (sem copiar/colar) ===" -ForegroundColor Cyan
$envLines = Get-Content (Join-Path $EngineDir ".env")
$envMap = @{}
foreach ($line in $envLines) {
    if ($line -match "^\s*([^#=]+?)\s*=\s*(.+?)\s*$") {
        $envMap[$matches[1]] = $matches[2].Trim('"').Trim("'")
    }
}

$geminiKey = $envMap["GEMINI_API_KEY"]
if (-not $geminiKey -and (Test-Path (Join-Path $EngineDir "gemini_key.txt"))) {
    $geminiKey = (Get-Content (Join-Path $EngineDir "gemini_key.txt") -Raw).Trim()
}
$elevenKey = $envMap["ELEVENLABS_API_KEY"]

if ($geminiKey) { $geminiKey | gh secret set GEMINI_API_KEY --repo $FullRepo }
if ($elevenKey) { $elevenKey | gh secret set ELEVENLABS_API_KEY --repo $FullRepo }

$clientSecretPath = Join-Path $EngineDir "client_secret.json"
if (Test-Path $clientSecretPath) {
    Get-Content $clientSecretPath -Raw | gh secret set YT_CLIENT_SECRET_JSON --repo $FullRepo
}

$tokenPtPath = Join-Path $EngineDir "tokens\token_pt-BR.json"
if (Test-Path $tokenPtPath) {
    Get-Content $tokenPtPath -Raw | gh secret set YT_TOKEN_PT_BR_JSON --repo $FullRepo
}

Write-Host "=== [4/4] Tudo pronto na nuvem 24/7! ===" -ForegroundColor Green
Write-Host "Repositorio: https://github.com/$FullRepo" -ForegroundColor Green
Write-Host "A partir de agora, todo dia as 08:30 (Brasilia) o GitHub gera o video e programa para as 10:00 no YouTube - mesmo com o PC desligado!" -ForegroundColor Green
