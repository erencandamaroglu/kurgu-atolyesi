$ErrorActionPreference = 'Stop'
if (Get-Process -Name 'Adobe Premiere Pro' -ErrorAction SilentlyContinue) { throw 'Premiere halen acik; profil degistirilmedi.' }
$documentsRoot = [IO.Path]::GetFullPath([Environment]::GetFolderPath('MyDocuments'))
$versionRoot = [IO.Path]::GetFullPath((Join-Path $documentsRoot 'Adobe\Premiere Pro\26.0')).TrimEnd('\') + '\'
$profileName = 'Profile-' + $env:USERNAME
$sourcePath = [IO.Path]::GetFullPath((Join-Path $versionRoot $profileName))
$recoveryParent = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'Kurgu Atolyesi\recovery')).TrimEnd('\') + '\'
$backupRoot = [IO.Path]::GetFullPath((Join-Path $recoveryParent ('clean-profile-' + (Get-Date -Format 'yyyyMMdd-HHmmss')))).TrimEnd('\') + '\'
$targetPath = [IO.Path]::GetFullPath((Join-Path $backupRoot $profileName))
if (-not $sourcePath.StartsWith($versionRoot,[StringComparison]::OrdinalIgnoreCase) -or -not $backupRoot.StartsWith($recoveryParent,[StringComparison]::OrdinalIgnoreCase) -or -not $targetPath.StartsWith($backupRoot,[StringComparison]::OrdinalIgnoreCase)) { throw 'Beklenmeyen profil yedekleme hedefi.' }
if (-not (Test-Path -LiteralPath (Join-Path $sourcePath 'Adobe Premiere Pro Prefs'))) { throw 'Beklenen Premiere 26 profili bulunamadi; islem yapilmadi.' }
if ((Get-Item -LiteralPath $sourcePath).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Profil bir baglanti klasoru; islem durduruldu.' }
if (Get-ChildItem -LiteralPath $sourcePath -Recurse -File | Where-Object { $_.Extension -match '^\.(prproj|aep|mp4|mov|mxf|wav|mp3)$' }) { throw 'Profil altinda proje veya medya bulundu; tasima durduruldu.' }
$extensionRoot = Join-Path $env:APPDATA 'Adobe\CEP\extensions'
foreach ($bundle in @('com.kurguatolyesi.premiere','com.kurguatolyesi.premiere.check')) {
    if (Test-Path -LiteralPath (Join-Path $extensionRoot $bundle)) { throw 'Kurgu Atolyesi halen kurulu; once devre disi birakilmali.' }
}
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
# Preserve both the original installer snapshot and the current three Adobe values.
$installationBackup = Join-Path $env:LOCALAPPDATA 'Kurgu Atolyesi\installation\cep-development-settings.json'
if (Test-Path -LiteralPath $installationBackup) {
    Copy-Item -LiteralPath $installationBackup -Destination (Join-Path $backupRoot 'cep-settings-before-install.json')
    $settings = Get-Content -LiteralPath $installationBackup -Raw | ConvertFrom-Json
    if ($settings.Count -ne 3) { throw 'Beklenmeyen kurulum ayari yedegi.' }
    $current = foreach ($setting in $settings) {
        if ($setting.Version -notin @('11','12','13')) { throw 'Beklenmeyen Adobe CEP surumu.' }
        $key = 'HKCU:\Software\Adobe\CSXS.' + $setting.Version
        $old = Get-ItemProperty -LiteralPath $key -Name PlayerDebugMode -ErrorAction SilentlyContinue
        [pscustomobject]@{ Version=$setting.Version; HadValue=($null -ne $old); Value=$(if ($old) { $old.PlayerDebugMode } else { $null }) }
    }
    $current | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $backupRoot 'cep-settings-before-recovery.json') -Encoding UTF8
    foreach ($setting in $settings) {
        $key = 'HKCU:\Software\Adobe\CSXS.' + $setting.Version
        if ($setting.HadValue) { New-ItemProperty -LiteralPath $key -Name PlayerDebugMode -PropertyType String -Value $setting.Value -Force | Out-Null }
        else { Remove-ItemProperty -LiteralPath $key -Name PlayerDebugMode -ErrorAction SilentlyContinue }
    }
}
# Move only this named settings profile. No project or media folder is touched.
Move-Item -LiteralPath $sourcePath -Destination $targetPath
[pscustomobject]@{ OriginalProfile=$sourcePath; BackupProfile=$targetPath; Date=(Get-Date).ToString('o'); ExtensionDisabled=$true; ProjectsModified=$false } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $backupRoot 'recovery.json') -Encoding UTF8
Write-Output ('Profile backup: ' + $targetPath)
Write-Output 'Premiere 26 will create a clean profile on next launch. Projects and media were not changed.'
