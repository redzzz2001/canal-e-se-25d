param(
    [ValidateSet("pt-BR", "en-US")]
    [string]$Lang = "pt-BR",

    [ValidateSet("9:16", "16:9")]
    [string]$Aspect = "9:16",

    [ValidateSet("elevenlabs", "edge")]
    [string]$Tts = "elevenlabs",

    [string]$Topic = "",
    [switch]$SkipRender
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

$PyArgs = @("pipeline/run_episode.py", "--lang", $Lang, "--aspect", $Aspect, "--tts", $Tts)
if ($Topic -ne "") {
    $PyArgs += @("--topic", $Topic)
}
if ($SkipRender) {
    $PyArgs += "--skip-render"
}

& python @PyArgs
exit $LASTEXITCODE
