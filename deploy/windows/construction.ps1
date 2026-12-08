<# Site « en construction » : le public voit une page d'attente, l'équipe garde l'accès par un lien secret.
   Dans PowerShell « en tant qu'administrateur » :
     & C:\Ovolina\site\deploy\windows\construction.ps1 -Activer        # page d'attente pour le public
     & C:\Ovolina\site\deploy\windows\construction.ps1 -Desactiver     # ouvre le site à tout le monde
     & C:\Ovolina\site\deploy\windows\construction.ps1                 # affiche l'état et le lien secret
     & C:\Ovolina\site\deploy\windows\construction.ps1 -NouvelleCle    # change le lien (l'ancien ne marche plus)
   Le lien secret (https://votre-domaine/apercu/...) ouvre le vrai site et l'administration pendant 30 jours sur le navigateur utilisé. #>
param([switch]$Activer, [switch]$Desactiver, [switch]$NouvelleCle, [string]$Racine = 'C:\Ovolina')
$ErrorActionPreference = 'Stop'
$env_ = Join-Path $Racine 'site\server\.env'
if (-not (Test-Path $env_)) { throw "Fichier introuvable : $env_" }
function Ecrire($chemin, $texte) { [IO.File]::WriteAllText($chemin, $texte, (New-Object Text.UTF8Encoding $false)) }

$lignes = [Collections.Generic.List[string]](Get-Content $env_)
function Lire($nom) { foreach ($l in $lignes) { if ($l -match "^\s*$nom=(.*)$") { return $Matches[1].Trim() } }; return '' }
function Regler($nom, $valeur) {
  for ($i = 0; $i -lt $lignes.Count; $i++) { if ($lignes[$i] -match "^\s*#?\s*$nom=") { $lignes[$i] = "$nom=$valeur"; return } }
  $lignes.Add("$nom=$valeur")
}

$cle = Lire 'APERCU_CLE'
$change = $false
if ($NouvelleCle -or ($Activer -and $cle.Length -lt 12)) {
  $car = 'abcdefghijkmnpqrstuvwxyz23456789'.ToCharArray()
  $octets = New-Object byte[] 20; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($octets)
  $cle = -join ($octets | ForEach-Object { $car[$_ % $car.Length] })
  Regler 'APERCU_CLE' $cle; $change = $true
}
if ($Activer) { Regler 'CONSTRUCTION' '1'; $change = $true }
if ($Desactiver) { Regler 'CONSTRUCTION' '0'; $change = $true }

if ($change) {
  Ecrire $env_ (($lignes -join "`n") + "`n")
  Restart-Service ovolina -Force
  Start-Service ovolina-caddy -ErrorAction SilentlyContinue
  $ok = $false
  for ($i = 0; $i -lt 30 -and -not $ok; $i++) {
    Start-Sleep -Seconds 1
    try { $null = Invoke-WebRequest 'http://127.0.0.1:4000/logo.png' -UseBasicParsing -TimeoutSec 3; $ok = $true } catch { }
  }
  if (-not $ok) { throw "Le site ne redémarre pas. Journal : $Racine\journaux\ovolina-service.out.log" }
}

# Adresse du site (domaine relié, sinon IP)
$autres = @()
$fa = Join-Path $Racine 'caddy\autres-sites.txt'
if (Test-Path $fa) { $autres = @((Get-Content $fa | Select-Object -First 1) -split ',') }
$domaine = Select-String -Path (Join-Path $Racine 'caddy\Caddyfile') -Pattern '^\s*([a-z0-9.-]+\.[a-z]{2,})\b' -ErrorAction SilentlyContinue |
  ForEach-Object { $_.Matches[0].Groups[1].Value } | Where-Object { $autres -notcontains $_ } | Select-Object -First 1
$adresse = if ($domaine) { "https://$domaine" } else { 'http://<adresse IP du serveur>' }

Write-Host ''
if ((Lire 'CONSTRUCTION') -match '^(1|true|oui|on)$') {
  Write-Host '  Site EN CONSTRUCTION : le public voit la page d''attente.' -ForegroundColor Yellow
  Write-Host "  Lien secret (à ouvrir une fois, valable 30 jours sur ce navigateur) :"
  Write-Host "    $adresse/apercu/$(Lire 'APERCU_CLE')" -ForegroundColor Green
  Write-Host "  Puis l'administration : $adresse/admin"
  Write-Host '  Pour ouvrir le site à tous : construction.ps1 -Desactiver'
} else {
  Write-Host "  Site OUVERT à tout le monde : $adresse" -ForegroundColor Green
  Write-Host '  Pour afficher la page d''attente : construction.ps1 -Activer'
}
