$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$version = (Get-Content -LiteralPath (Join-Path $workspace 'package.json') -Raw | ConvertFrom-Json).version
$package = Join-Path $workspace ('dist\Kurgu-Atolyesi-' + $version)
New-Item -ItemType Directory -Force -Path $package | Out-Null
$packageExtension = Join-Path $package 'extension'
New-Item -ItemType Directory -Force -Path $packageExtension | Out-Null
Get-ChildItem -LiteralPath (Join-Path $workspace 'extension') -Force | Copy-Item -Destination $packageExtension -Recurse -Force
$moduleTarget = Join-Path $packageExtension 'node_modules\@xmldom'
New-Item -ItemType Directory -Force -Path $moduleTarget | Out-Null
Copy-Item -LiteralPath (Join-Path $workspace 'node_modules\@xmldom\xmldom') -Destination $moduleTarget -Recurse -Force
$packageScripts = Join-Path $package 'scripts'
New-Item -ItemType Directory -Force -Path $packageScripts | Out-Null
foreach ($file in @('install.ps1','uninstall.ps1','disable.ps1')) { Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $packageScripts -Force }
foreach ($file in @('KUR.vbs','DEVRE_DISI_BIRAK.vbs','README.md','THIRD_PARTY_NOTICES.md','DOGRULAMA.md')) { Copy-Item -LiteralPath (Join-Path $workspace $file) -Destination $package -Force }
$zip = Join-Path $workspace ('dist\Kurgu-Atolyesi-' + $version + '.zip')
Compress-Archive -LiteralPath $package -DestinationPath $zip -CompressionLevel Optimal -Force
Get-FileHash -LiteralPath $zip -Algorithm SHA256 | Format-List
Write-Output ('Paket: ' + $zip)
