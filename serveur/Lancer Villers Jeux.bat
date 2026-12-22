@echo off
rem Double-clic : lance le serveur local des jeux de Villers et ouvre la télé dans le navigateur.
chcp 65001 >nul
title Les jeux de Villers - laisser cette fenetre ouverte
cd /d "%~dp0.."
set "NODE=node"
where node >nul 2>nul
if not errorlevel 1 goto version
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe" & goto version
if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE=%LOCALAPPDATA%\Programs\nodejs\node.exe" & goto version
echo.
echo   Il manque Node.js, le petit programme gratuit qui fait tourner le serveur.
echo.
echo   1. Ouvre https://nodejs.org et télécharge la version « LTS » pour Windows.
echo   2. Installe-la en cliquant sur « Suivant » jusqu'au bout.
echo   3. Double-clique à nouveau sur « Lancer Villers Jeux ».
echo.
echo   Pas le temps ? Les jeux marchent aussi par Internet, sans rien installer :
echo   https://etiennec89.github.io/villers-jeux/
echo.
pause
exit /b 1

:version
"%NODE%" -e "process.exit(+process.versions.node.split('.')[0]>=20?0:1)"
if not errorlevel 1 goto lancer
echo.
echo   Node.js est installé, mais trop ancien : il faut la version 20 ou plus récente.
echo   Télécharge la version « LTS » sur https://nodejs.org, installe-la, puis relance.
echo.
pause
exit /b 1

:lancer
"%NODE%" serveur\serveur.mjs --ouvrir
if not errorlevel 1 exit /b 0
echo.
echo   Le serveur s'est arrêté à cause d'un problème (message ci-dessus).
echo   Ferme les autres fenêtres noires « Les jeux de Villers », puis relance.
echo   Si cela recommence, redémarre l'ordinateur ou regarde serveur\README.md.
echo.
pause
exit /b 1
