param(
    [string]$Time = "09:00"
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$PyExe = (Get-Command python).Source
$TaskName = "MegaBrain_YouTube25D_DualChannel_Daily"

$Action = New-ScheduledTaskAction `
    -Execute $PyExe `
    -Argument "`"$Root\pipeline\run_dual_channel.py`"" `
    -WorkingDirectory $Root

$Trigger = New-ScheduledTaskTrigger -Daily -At $Time
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings -Force | Out-Null
Write-Host "[OK] Tarefa agendada '$TaskName' ativa para rodar TODO DIA as $Time (PT-BR + EN-US)." -ForegroundColor Green
