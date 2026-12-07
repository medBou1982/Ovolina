<# Relie un nom de domaine au site, avec HTTPS automatique (certificat Let's Encrypt renouvelé par Caddy).
   1. Chez votre fournisseur de domaine, faites pointer le domaine (enregistrement A) vers l'adresse IP de ce serveur.
   2. Dans PowerShell « en tant qu'administrateur » :
        & C:\Ovolina\site\deploy\windows\lier-domaine.ps1 -Domaine ovolina.tn -Email contact@ovolina.com
   Pour revenir à l'accès par adresse IP : -Domaine ip #>
param(
  [Parameter(Mandatory = $true)][string]$Domaine,
  [string]$Email,
  [string]$Racine = 'C:\Ovolina',
  [switch]$SansVerificationDns
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$SITE = Join-Path $Racine 'site'
$caddyfile = Join-Path $Racine 'caddy\Caddyfile'
function Ecrire($chemin, $texte) { [IO.File]::WriteAllText($chemin, $texte, (New-Object Text.UTF8Encoding $false)) }

$Domaine = $Domaine.Trim().ToLower() -replace '^https?://', '' -replace '^www\.', '' -replace '/.*$', ''
$modele = Get-Content (Join-Path $SITE 'deploy\windows\Caddyfile.modele') -Raw

if ($Domaine -eq 'ip') {
  $texte = $modele.Replace('__ADRESSES__', ':80').Replace('__OPTIONS__', '').Replace('__REDIRECTION__', '')
  $adresse = 'http://<adresse IP du serveur>'
} else {
  $ip = try { Invoke-RestMethod 'https://api.ipify.org' -UseBasicParsing -TimeoutSec 5 } catch { $null }
  $adresses = @($Domaine)
  foreach ($d in @($Domaine, "www.$Domaine")) {
    $dns = try { (Resolve-DnsName $d -Type A -ErrorAction Stop | Where-Object { $_.IPAddress } | Select-Object -First 1).IPAddress } catch { $null }
    if ($d -eq $Domaine -and -not $SansVerificationDns -and $ip -and $dns -ne $ip) {
      throw "$d pointe vers « $dns » au lieu de ce serveur ($ip). Corrigez le DNS, attendez quelques minutes, puis relancez."
    }
    if ($d -ne $Domaine -and $dns -and $dns -eq $ip) { $adresses += $d }
  }
  # Le port 443 doit être libre (ou déjà tenu par Caddy) : sinon Caddy ne démarrerait pas du tout
  foreach ($c in @(Get-NetTCPConnection -LocalPort 443 -State Listen -ErrorAction SilentlyContinue)) {
    $proc = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
    if ($proc.ProcessName -ne 'caddy') {
      $nom = if ($c.OwningProcess -eq 4) { 'System (HTTP.sys : IIS, WinRM HTTPS, passerelle Bureau à distance, SSTP…)' } else { "$($proc.ProcessName) (PID $($c.OwningProcess))" }
      throw "Le port 443 est déjà utilisé par : $nom. Libérez-le, puis relancez. Rien n'a été modifié."
    }
  }
  $options = if ($Email) { "{`n`temail $Email`n}`n" } else { '' }
  # Quelqu'un qui tape l'adresse IP est renvoyé vers le domaine
  $redirection = ":80 {`n`tredir https://$Domaine{uri} permanent`n}"
  $texte = $modele.Replace('__ADRESSES__', ($adresses -join ', ')).Replace('__OPTIONS__', $options).Replace('__REDIRECTION__', $redirection)
  $adresse = "https://$Domaine"
}

Copy-Item $caddyfile "$caddyfile.precedent" -Force -ErrorAction SilentlyContinue
Ecrire $caddyfile $texte
& (Join-Path $Racine 'outils\caddy.exe') validate --config $caddyfile --adapter caddyfile
if ($LASTEXITCODE -ne 0) {
  Copy-Item "$caddyfile.precedent" $caddyfile -Force
  throw 'Configuration refusée par Caddy : l''ancienne est remise en place.'
}
Restart-Service ovolina-caddy -Force
# Vérifie que Caddy tourne vraiment ; sinon on remet l'ancienne configuration pour ne pas couper le site
$ok = $false
for ($i = 0; $i -lt 10 -and -not $ok; $i++) {
  Start-Sleep -Seconds 2
  $ok = [bool](Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue | Where-Object { (Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName -eq 'caddy' })
}
if (-not $ok) {
  if (Test-Path "$caddyfile.precedent") { Copy-Item "$caddyfile.precedent" $caddyfile -Force; Restart-Service ovolina-caddy -Force }
  $err = Get-Content (Join-Path $Racine 'journaux\ovolina-caddy-service.err.log') -Tail 30 -ErrorAction SilentlyContinue | Select-String '"level":"error"' | Select-Object -Last 1
  throw "Caddy n'a pas démarré avec la nouvelle configuration : l'ancienne est remise en place. Détail : $err"
}
Write-Host ''
Write-Host "Domaine relié : $adresse" -ForegroundColor Green
Write-Host '  Le certificat HTTPS est obtenu automatiquement dans la minute (et renouvelé tout seul).'
