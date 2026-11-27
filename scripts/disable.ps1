$ErrorActionPreference = 'Stop'
if (Get-Process -Name 'Adobe Premiere Pro' -ErrorAction SilentlyContinue) { throw 'Once Premiere Pro uygulamasini kapat.' }
$extensionRoot = [IO.Path]::GetFullPath((Join-Path $env:APPDATA 'Adobe\CEP\extensions')).TrimEnd('\') + '\'
$sourcePath = [IO.Path]::GetFullPath((Join-Path $extensionRoot 'com.kurguatolyesi.premiere'))
$backupRoot = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'Kurgu Atolyesi\disabled-extensions')).TrimEnd('\') + '\'
$targetPath = [IO.Path]::GetFullPath((Join-Path $backupRoot ('com.kurguatolyesi.premiere-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [Guid]::NewGuid().ToString('N').Substring(0,8))))
if (-not $sourcePath.StartsWith($extensionRoot,[StringComparison]::OrdinalIgnoreCase) -or -not $targetPath.StartsWith($backupRoot,[StringComparison]::OrdinalIgnoreCase)) { throw 'Gecersiz yedekleme hedefi.' }
if (-not (Test-Path -LiteralPath $sourcePath)) { Write-Output 'Kurgu Atolyesi zaten devre disi.'; exit 0 }
if ((Get-Item -LiteralPath $sourcePath).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Beklenmeyen baglanti klasoru; islem durduruldu.' }
[xml]$manifest = Get-Content -LiteralPath (Join-Path $sourcePath 'CSXS\manifest.xml') -Raw
if ($manifest.ExtensionManifest.ExtensionBundleId -ne 'com.kurguatolyesi.premiere') { throw 'Kurgu Atolyesi manifest dogrulanamadi.' }
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
Move-Item -LiteralPath $sourcePath -Destination $targetPath
Write-Output ('Kurgu Atolyesi devre disi; yedek: ' + $targetPath)
