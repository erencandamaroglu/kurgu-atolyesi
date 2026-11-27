param([string]$Source = (Join-Path $PSScriptRoot '..\extension'))
$ErrorActionPreference = 'Stop'
if (Get-Process -Name 'Adobe Premiere Pro' -ErrorAction SilentlyContinue) { throw 'Önce Premiere Pro uygulamasını kapat. Açık uygulamaya eklenti kurulmaz.' }
$sourceDirectory = (Resolve-Path -LiteralPath $Source).Path
$extensionRoot = Join-Path $env:APPDATA 'Adobe\CEP\extensions'
$destination = [IO.Path]::GetFullPath((Join-Path $extensionRoot 'com.kurguatolyesi.premiere'))
$approvedRoot = [IO.Path]::GetFullPath($extensionRoot).TrimEnd('\') + '\'
if (-not $destination.StartsWith($approvedRoot, [StringComparison]::OrdinalIgnoreCase)) { throw 'Geçersiz kurulum hedefi.' }
$manifestPath = Join-Path $sourceDirectory 'CSXS\manifest.xml'
if (-not (Test-Path -LiteralPath $manifestPath)) { throw 'Eklenti dosyaları bulunamadı.' }
[xml]$manifest = Get-Content -LiteralPath $manifestPath -Raw
if ($manifest.ExtensionManifest.ExtensionBundleId -ne 'com.kurguatolyesi.premiere') { throw 'Yanlış eklenti paketi.' }
$assets = Get-Content -LiteralPath (Join-Path $sourceDirectory 'runtime\assets.json') -Raw | ConvertFrom-Json
foreach ($asset in $assets.assets) {
    $assetFile = Join-Path $sourceDirectory ('runtime\' + $asset.name)
    if (-not (Test-Path -LiteralPath $assetFile)) { throw ('Eksik dosya: ' + $asset.name) }
    $actualHash = (Get-FileHash -LiteralPath $assetFile -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $asset.sha256) { throw ('Dosya doğrulanamadı: ' + $asset.name) }
}
if (-not (Test-Path -LiteralPath (Join-Path $sourceDirectory 'node_modules\@xmldom\xmldom\package.json'))) { throw 'XML modülü eksik. Tam paket gerekli.' }
$backupDirectory = Join-Path $env:LOCALAPPDATA 'Kurgu Atolyesi\installation'
New-Item -ItemType Directory -Force -Path $backupDirectory | Out-Null
$backupPath = Join-Path $backupDirectory 'cep-development-settings.json'
# Former name (ECD Kurgu): keep its original Adobe settings snapshot, then remove the old panel so only one is listed.
$legacyBackup = Join-Path $env:LOCALAPPDATA 'ECD Kurgu\installation\cep-development-settings.json'
if ((Test-Path -LiteralPath $legacyBackup) -and -not (Test-Path -LiteralPath $backupPath)) { Copy-Item -LiteralPath $legacyBackup -Destination $backupPath }
$legacyExtension = [IO.Path]::GetFullPath((Join-Path $extensionRoot 'com.ecd.premiere'))
if ($legacyExtension.StartsWith($approvedRoot, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath (Join-Path $legacyExtension 'CSXS\manifest.xml'))) {
    [xml]$legacyManifest = Get-Content -LiteralPath (Join-Path $legacyExtension 'CSXS\manifest.xml') -Raw
    if ($legacyManifest.ExtensionManifest.ExtensionBundleId -eq 'com.ecd.premiere') {
        Remove-Item -LiteralPath $legacyExtension -Recurse -Force
        Write-Output 'Eski adla (ECD Kurgu) kurulu panel kaldırıldı. Eski çalışma dosyaları yerinde duruyor.'
    }
}
if (-not (Test-Path -LiteralPath $backupPath)) {
    $savedSettings = foreach ($version in @('11', '12', '13')) {
        $key = 'HKCU:\Software\Adobe\CSXS.' + $version
        $old = Get-ItemProperty -LiteralPath $key -Name PlayerDebugMode -ErrorAction SilentlyContinue
        [pscustomobject]@{ Version=$version; HadValue=($null -ne $old); Value=$(if ($old) { $old.PlayerDebugMode } else { $null }) }
    }
    $savedSettings | ConvertTo-Json | Set-Content -LiteralPath $backupPath -Encoding UTF8
}
# Development package only: Adobe's documented switch for unsigned CEP panels.
# The previous value is backed up and restored by uninstall.ps1.
foreach ($version in @('11', '12', '13')) {
    $key = 'HKCU:\Software\Adobe\CSXS.' + $version
    New-Item -Path $key -Force | Out-Null
    New-ItemProperty -LiteralPath $key -Name PlayerDebugMode -PropertyType String -Value '1' -Force | Out-Null
}
New-Item -ItemType Directory -Force -Path $destination | Out-Null
Get-ChildItem -LiteralPath $sourceDirectory -Force | Copy-Item -Destination $destination -Recurse -Force
Write-Output ('Kuruldu: ' + $destination)
Write-Output 'Premiere yeniden açıldıktan sonra Window > Extensions > Kurgu Atölyesi menüsünü kullan.'
