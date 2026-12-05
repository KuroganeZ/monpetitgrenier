<#
.SYNOPSIS
  Planifie backup.ps1 chaque semaine sur ce PC (tâche Windows
  « MonPetitGrenier - sauvegarde »). À lancer une fois ; relancer le
  remplace sans doublon.

.DESCRIPTION
  - Le dimanche à 12 h, quand le NAS est allumé (il s'éteint souvent la
    nuit). PC éteint ou en veille à cette heure : la sauvegarde part dès
    qu'il redevient disponible.
  - Pour l'utilisateur connecté, sans droits administrateur ni mot de
    passe enregistré, fenêtre masquée.
  - Le compte rendu de la dernière sauvegarde est écrit dans
    Documents\Sauvegardes\MonPetitGrenier\derniere-sauvegarde.log.

  Retirer la tâche :
    Unregister-ScheduledTask -TaskName 'MonPetitGrenier - sauvegarde'

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File .\backup-planifier.ps1
#>
[CmdletBinding()]
param(
  [DayOfWeek]$Day = 'Sunday',
  [string]   $At  = '12:00'
)

$ErrorActionPreference = 'Stop'
$name   = 'MonPetitGrenier - sauvegarde'
$script = Join-Path $PSScriptRoot 'backup.ps1'
$log    = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Sauvegardes\MonPetitGrenier\derniere-sauvegarde.log'
New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null

# *> : tout le compte rendu (y compris Write-Host) part dans le journal.
$command = "& '$script' *> '$log'; exit `$LASTEXITCODE"
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument (
  "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command `"$command`""
)
$trigger  = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $Day -At $At
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries `
  -AllowStartIfOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 1)

Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings `
  -Description 'Sauvegarde de Mon Petit Grenier (base + livrets) sur ce PC. Voir backup-planifier.ps1.' `
  -Force | Out-Null

$task = Get-ScheduledTask -TaskName $name
$next = ($task | Get-ScheduledTaskInfo).NextRunTime
Write-Host "OK  tâche « $name » : chaque $Day à $At, prochaine le $next" -ForegroundColor Green
Write-Host "    Compte rendu : $log"
