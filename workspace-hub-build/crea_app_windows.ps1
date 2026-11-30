# Workspace Hub - crea l'exe per Windows e lo installa (solo PowerShell, gia incluso in Windows).
# Opzioni: -NoInstall (solo creazione exe)  -Silent (installa senza finestre)
param([switch]$NoInstall, [switch]$Silent)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root
$Tools = Join-Path $Root '.build-tools'
$NodeMajor = 22

function Log($m) { Write-Host ""; Write-Host "=== $m" -ForegroundColor Cyan }
function IsAdmin {
  $p = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
  return $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-NodeDir {
  $n = Get-Command node -ErrorAction SilentlyContinue
  if ($n) {
    $v = (& node -v) -replace '^v',''
    if ([int]($v.Split('.')[0]) -ge 18) { Log "Node.js gia presente: $($n.Source)"; return (Split-Path $n.Source) }
  }
  $base = "https://nodejs.org/dist/latest-v$NodeMajor.x/"
  Log "Scarico Node.js (portatile, nessuna installazione di sistema)..."
  $sums = (Invoke-WebRequest -UseBasicParsing "$base/SHASUMS256.txt").Content
  $m = [regex]::Match($sums, '([0-9a-f]{64})\s+(node-v[\d.]+-win-x64\.zip)')
  if (-not $m.Success) { throw "Node.js per Windows x64 non trovato su nodejs.org" }
  $hash = $m.Groups[1].Value; $name = $m.Groups[2].Value
  $dir = Join-Path $Tools ($name -replace '\.zip$','')
  if (Test-Path (Join-Path $dir 'node.exe')) { return $dir }
  New-Item -ItemType Directory -Force $Tools | Out-Null
  $zip = Join-Path $Tools $name
  Invoke-WebRequest -UseBasicParsing "$base$name" -OutFile $zip
  if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLower() -ne $hash) { Remove-Item $zip; throw "Checksum di Node.js non valido: download corrotto" }
  Expand-Archive $zip -DestinationPath $Tools -Force
  Remove-Item $zip
  return $dir
}

function Run-Logged($file, $arguments, $logFile) {
  $ErrorActionPreference = 'Continue'
  & $file @arguments 2>&1 | Tee-Object -FilePath $logFile
  $code = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  return $code
}

try {
  $nodeDir = Get-NodeDir
  $env:Path = "$nodeDir;$env:Path"
  $env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
  $npm = Join-Path $nodeDir 'npm.cmd'
  $logFile = Join-Path $Tools 'build.log'
  New-Item -ItemType Directory -Force $Tools | Out-Null

  Log "Installo le dipendenze (Electron, electron-builder)... puo richiedere qualche minuto"
  if ((Run-Logged $npm @('install','--no-audit','--no-fund') $logFile) -ne 0) { throw "npm install non riuscito" }

  Log "Creo gli exe..."
  if (Test-Path release) { Remove-Item release -Recurse -Force }
  $code = Run-Logged $npm @('run','dist:win') $logFile
  if ($code -ne 0) {
    $out = Get-Content $logFile -Raw
    if (-not (IsAdmin) -and $out -match 'symbolic link|privilege|EPERM') {
      Log "Servono i permessi di amministratore (link simbolici): riavvio con elevazione..."
      $a = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
      if ($NoInstall) { $a += ' -NoInstall' }
      if ($Silent) { $a += ' -Silent' }
      Start-Process powershell -Verb RunAs -ArgumentList $a
      exit 0
    }
    throw "Build non riuscita (vedi messaggi sopra)"
  }

  $rel = Join-Path $Root 'release'
  $installer = Get-ChildItem $rel -Filter *.exe | Where-Object { $_.Name -notmatch 'portable|uninstall' } | Select-Object -First 1
  Log "Fatto! File creati in $rel"
  Get-ChildItem $rel -Filter *.exe | ForEach-Object { Write-Host "  - $($_.Name)" }

  if ($NoInstall -or -not $installer) { Start-Process explorer $rel }
  else {
    Log "Avvio l'installazione..."
    if ($Silent) { Start-Process $installer.FullName -ArgumentList '/S' -Wait } else { Start-Process $installer.FullName -Wait }
    Write-Host "Installazione completata. Trovi Workspace Hub nel menu Start e sul Desktop."
  }
} catch {
  Write-Host ""; Write-Host "ERRORE: $($_.Exception.Message)" -ForegroundColor Red
  Read-Host "Premi Invio per chiudere"; exit 1
}
Read-Host "Premi Invio per chiudere"
