# Plan B de la soirée : l'ordinateur crée son propre Wi-Fi (point d'accès mobile de Windows) et les téléphones s'y connectent.
# À lancer soi-même : double-clic sur « Partager le Wi-Fi.bat ». Rien ne s'allume sans confirmation.
#   partage-wifi.ps1            allume le partage, affiche le nom du réseau, le mot de passe et un QR code
#   partage-wifi.ps1 -Arreter   l'éteint
# Utilise le nom et le mot de passe déjà choisis dans les Paramètres de Windows, sans les changer. Le mot de passe est seulement
# affiché dans cette fenêtre : jamais écrit dans un fichier ni dans un journal (d'où [Console] au lieu de Write-Host pour lui).
# Ne touche pas au pare-feu.
param([switch]$Arreter)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$OutputEncoding = New-Object System.Text.UTF8Encoding $false

function Show-Repli([string]$raison) {
  Write-Host ''
  Write-Host "  Partage impossible : $raison" -ForegroundColor Yellow
  Write-Host ''
  Write-Host '  Windows ne sait partager que s''il a déjà une connexion (Wi-Fi, câble ou téléphone en USB), même lente.'
  Write-Host '  À la place :'
  Write-Host '   - Plan C : sur UN téléphone, allume « Partage de connexion » (iPhone) ou « Point d''accès Wi-Fi » (Android).'
  Write-Host '     Connecte l''ordinateur ET les autres téléphones à ce Wi-Fi, puis relance « Lancer Villers Jeux ».'
  Write-Host '     Les jeux restent sur l''ordinateur : presque rien n''est pris sur le forfait.'
  Write-Host '   - Ou branche ce téléphone à l''ordinateur en USB avec le partage de connexion, puis relance ce script.'
  Write-Host '  Détails : serveur\README.md'
}

if ($PSVersionTable.PSEdition -eq 'Core') {
  Write-Host '  Ce script a besoin du PowerShell fourni avec Windows : double-clique sur « Partager le Wi-Fi.bat ».' -ForegroundColor Yellow
  exit 1
}

# attend la fin d'une opération Windows asynchrone (PowerShell 5.1 ne sait pas le faire seul)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$script:EnTache = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Operation($operation, [Type]$type) {
  $tache = $script:EnTache.MakeGenericMethod($type).Invoke($null, @($operation))
  if (-not $tache.Wait(30000)) { throw 'Windows n''a pas répondu en 30 secondes.' }
  $tache.Result
}

try {
  $null = [Windows.Networking.Connectivity.NetworkInformation, Windows.Networking.Connectivity, ContentType = WindowsRuntime]
  $null = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager, Windows.Networking.NetworkOperators, ContentType = WindowsRuntime]
  $resultat = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringOperationResult, Windows.Networking.NetworkOperators, ContentType = WindowsRuntime]
} catch { Show-Repli 'cette version de Windows ne propose pas le point d''accès mobile.'; exit 1 }

# la connexion à partager : celle d'Internet, sinon n'importe quelle connexion que Windows accepte de partager
$gestion = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]
$candidats = @([Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile()) + @([Windows.Networking.Connectivity.NetworkInformation]::GetConnectionProfiles())
$profil = $null; $raison = 'l''ordinateur n''est connecté à aucun réseau.'
foreach ($c in $candidats) {
  if ($null -eq $c) { continue }
  try {
    $capacite = $gestion::GetTetheringCapabilityFromConnectionProfile($c)
    if ("$capacite" -eq 'Enabled') { $profil = $c; break }
    $raison = switch ("$capacite") {
      'DisabledByGroupPolicy' { 'il est interdit par l''administrateur de cet ordinateur.' }
      'DisabledByHardwareLimitation' { 'la carte Wi-Fi ne sait pas le faire.' }
      'DisabledByOperator' { 'l''opérateur ne l''autorise pas.' }
      'DisabledBySku' { 'cette édition de Windows ne le permet pas.' }
      default { "Windows répond « $capacite »." }
    }
  } catch { continue }
}
if ($null -eq $profil) { Show-Repli $raison; exit 1 }

try { $partage = $gestion::CreateFromConnectionProfile($profil) } catch { Show-Repli 'Windows a refusé cette connexion.'; exit 1 }
$allume = "$($partage.TetheringOperationalState)" -eq 'On'

if ($Arreter) {
  if (-not $allume) { Write-Host '  Le partage Wi-Fi est déjà éteint.'; exit 0 }
  $r = Wait-Operation ($partage.StopTetheringAsync()) $resultat
  if ("$($r.Status)" -eq 'Success') { Write-Host '  Partage Wi-Fi éteint.'; exit 0 }
  Write-Host "  Windows n'a pas pu l'éteindre ($($r.Status)). Va dans Paramètres > Réseau et Internet > Point d'accès mobile." -ForegroundColor Yellow; exit 1
}

$config = $partage.GetCurrentAccessPointConfiguration()
if (-not $allume) {
  Write-Host ''
  Write-Host '  PARTAGE WI-FI POUR LES JEUX DE VILLERS' -ForegroundColor Cyan
  Write-Host ''
  Write-Host "  Je vais allumer le point d'accès mobile de Windows : l'ordinateur crée le Wi-Fi « $($config.Ssid) »."
  Write-Host "  Les téléphones qui s'y connectent utiliseront aussi sa connexion Internet (« $($profil.ProfileName) »)."
  Write-Host '  Pour l''éteindre : Paramètres > Réseau et Internet > Point d''accès mobile.'
  Write-Host ''
  $reponse = Read-Host '  Tape OUI pour l''allumer (autre chose pour annuler)'
  if ($reponse.Trim() -ne 'oui') { Write-Host '  Annulé : rien n''a changé.'; exit 0 }
  try { $r = Wait-Operation ($partage.StartTetheringAsync()) $resultat } catch { Show-Repli 'Windows n''a pas réussi à l''allumer. Vérifie que le Wi-Fi est activé.'; exit 1 }
  if ("$($r.Status)" -ne 'Success') {
    $detail = switch ("$($r.Status)") { 'WiFiDeviceOff' { 'le Wi-Fi de l''ordinateur est éteint : allume-le, puis relance.' } 'EntitlementCheckFailure' { 'l''opérateur ne l''autorise pas.' } default { "Windows répond « $($r.Status) »." } }
    Show-Repli $detail; exit 1
  }
}

Write-Host ''
Write-Host '  Le Wi-Fi des jeux est allumé.' -ForegroundColor Green
Write-Host ''
Write-Host "  Réseau        $($config.Ssid)"
[Console]::WriteLine("  Mot de passe  $($config.Passphrase)")
$node = Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
if (-not $node -and (Test-Path "$env:ProgramFiles\nodejs\node.exe")) { $node = "$env:ProgramFiles\nodejs\node.exe" }
if ($node) {
  Write-Host ''
  Write-Host '  1. Avec l''appareil photo du téléphone, scanne ce code pour rejoindre le Wi-Fi :'
  "$($config.Ssid)`n$($config.Passphrase)" | & $node (Join-Path $PSScriptRoot 'qr-wifi.mjs')
  if ($LASTEXITCODE -ne 0) { Write-Host '  (QR code indisponible : tape le nom et le mot de passe ci-dessus.)' }
} else { Write-Host '  1. Sur chaque téléphone, rejoins ce Wi-Fi avec le mot de passe ci-dessus.' }
Write-Host '  2. Lance « Lancer Villers Jeux » (s''il tourne déjà, la télé change son QR code toute seule).'
Write-Host '  3. Scanne le QR code de la télé.'
Write-Host ''
Write-Host '  « Pas d''Internet » sur le téléphone ? Choisis « Rester connecté ».'
Write-Host '  Windows éteint ce Wi-Fi si aucun téléphone n''est connecté pendant quelques minutes : relance alors ce script.'
Write-Host '  N''affiche pas cette fenêtre sur la télé si tu ne veux pas montrer le mot de passe.'
$config = $null
