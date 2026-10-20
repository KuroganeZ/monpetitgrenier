@echo off
rem Lanceur de backup.ps1 : contourne la politique d'execution de Windows,
rem qui bloque par defaut les scripts .ps1 telecharges ou non signes.
rem Sauvegarde la base sur le NAS, verifie qu'elle se restaure, et en
rem garde une copie dans Documents\Sauvegardes\MonPetitGrenier.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0backup.ps1" %*
