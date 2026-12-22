@echo off
rem Plan B du guide (serveur\README.md). Le script demande une confirmation avant d'allumer quoi que ce soit.
chcp 65001 >nul
title Partage Wi-Fi pour les jeux de Villers
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0partage-wifi.ps1" %*
echo.
pause
