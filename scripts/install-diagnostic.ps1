$ErrorActionPreference = 'Stop'
if (Get-Process -Name 'Adobe Premiere Pro' -ErrorAction SilentlyContinue) { throw 'Once Premiere Pro uygulamasini kapat.' }
$sourceDirectory = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\diagnostics\extension'))
$destination = [IO.Path]::GetFullPath((Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.kurguatolyesi.premiere.check'))
if (Test-Path -LiteralPath $destination) { throw 'Tani paneli zaten kurulu; uzerine yazilmadi.' }
[xml]$manifest = Get-Content -LiteralPath (Join-Path $sourceDirectory 'CSXS\manifest.xml') -Raw
if ($manifest.ExtensionManifest.ExtensionBundleId -ne 'com.kurguatolyesi.premiere.check') { throw 'Beklenmeyen tani paketi.' }
New-Item -ItemType Directory -Path $destination -Force | Out-Null
Get-ChildItem -LiteralPath $sourceDirectory -Force | Copy-Item -Destination $destination -Recurse -Force
Write-Output ('Yalnizca acilis kontrol panelleri kuruldu: ' + $destination)
