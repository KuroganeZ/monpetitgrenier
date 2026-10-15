@echo off
rem Lanceur de deploy.ps1 : contourne la politique d'execution de Windows,
rem qui bloque par defaut les scripts .ps1 telecharges ou non signes.
rem Utilisation : deploy.cmd [-Pr 2] [-DryRun] [-SkipBackup] [-Yes] [-Docker docker]
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy.ps1" %*
