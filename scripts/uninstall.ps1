$ErrorActionPreference = 'Stop'
$extensionRoot = [IO.Path]::GetFullPath((Join-Path $env:APPDATA 'Adobe\CEP\extensions')).TrimEnd('\') + '\'
$destination = [IO.Path]::GetFullPath((Join-Path $extensionRoot 'com.kurguatolyesi.premiere'))
if (-not $destination.StartsWith($extensionRoot, [StringComparison]::OrdinalIgnoreCase)) { throw 'Geçersiz kaldırma hedefi.' }
$manifestFile = Join-Path $destination 'CSXS\manifest.xml'
if (Test-Path -LiteralPath $manifestFile) {
    [xml]$manifest = Get-Content -LiteralPath $manifestFile -Raw
    if ($manifest.ExtensionManifest.ExtensionBundleId -ne 'com.kurguatolyesi.premiere') { throw 'Klasör Kurgu Atölyesi eklentisine ait değil.' }
    Remove-Item -LiteralPath $destination -Recurse -Force
}
$backupPath = Join-Path $env:LOCALAPPDATA 'Kurgu Atolyesi\installation\cep-development-settings.json'
if (-not (Test-Path -LiteralPath $backupPath)) { $backupPath = Join-Path $env:LOCALAPPDATA 'ECD Kurgu\installation\cep-development-settings.json' }
if (Test-Path -LiteralPath $backupPath) {
    $settings = Get-Content -LiteralPath $backupPath -Raw | ConvertFrom-Json
    foreach ($setting in $settings) {
        $key = 'HKCU:\Software\Adobe\CSXS.' + $setting.Version
        if ($setting.HadValue) { New-ItemProperty -LiteralPath $key -Name PlayerDebugMode -PropertyType String -Value $setting.Value -Force | Out-Null }
        else { Remove-ItemProperty -LiteralPath $key -Name PlayerDebugMode -ErrorAction SilentlyContinue }
    }
    Remove-Item -LiteralPath $backupPath
}
Write-Output 'Eklenti kaldırıldı. Projeler ve bağlı altyazı çalışma dosyaları korundu.'
