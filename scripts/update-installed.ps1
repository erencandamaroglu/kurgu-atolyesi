param([string]$Source = (Join-Path $PSScriptRoot '..\extension'))
$ErrorActionPreference = 'Stop'
if (Get-Process -Name 'Adobe Premiere Pro' -ErrorAction SilentlyContinue) { throw 'Önce Premiere Pro uygulamasını kapat. Açık uygulamanın eklenti dosyaları güncellenmez.' }
$sourceDirectory = (Resolve-Path -LiteralPath $Source).Path
$destination = Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.kurguatolyesi.premiere'
$manifestFile = Join-Path $destination 'CSXS\manifest.xml'
if (-not (Test-Path -LiteralPath $manifestFile)) { throw 'Önceden kurulmuş Kurgu Atölyesi bulunamadı; KUR.vbs ile kur.' }
[xml]$manifest = Get-Content -LiteralPath $manifestFile -Raw
if ($manifest.ExtensionManifest.ExtensionBundleId -ne 'com.kurguatolyesi.premiere') { throw 'Hedef Kurgu Atölyesi eklentisi değil.' }
Get-ChildItem -LiteralPath $sourceDirectory -Force | Copy-Item -Destination $destination -Recurse -Force
Write-Output 'Kurulu Kurgu Atölyesi dosyaları güncellendi. Paneli kapatıp yeniden aç.'
