param([string]$ArchivePath)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$version = (Get-Content -LiteralPath (Join-Path $workspace 'package.json') -Raw | ConvertFrom-Json).version
if (-not $ArchivePath) { $ArchivePath = Join-Path $workspace ('dist\Kurgu-Atolyesi-' + $version + '.zip') }
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ArchivePath).Path)
try {
    $entries = @{}
    foreach ($entry in $archive.Entries) { $entries[$entry.FullName.Replace('\','/')] = $entry }
    $prefix = 'Kurgu-Atolyesi-' + $version + '/'
    function Read-ZipText([string]$Name) {
        $entry = $entries[$prefix + $Name]
        if (-not $entry) { throw ('Missing ZIP entry: ' + $Name) }
        $reader = New-Object IO.StreamReader($entry.Open())
        try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
    }
    function Check-ZipHash([string]$Name,[string]$Expected) {
        $entry = $entries[$prefix + $Name]
        if (-not $entry) { throw ('Missing ZIP entry: ' + $Name) }
        $stream = $entry.Open()
        $sha = [Security.Cryptography.SHA256]::Create()
        try {
            $actual = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','').ToLowerInvariant()
            if ($actual -ne $Expected.ToLowerInvariant()) { throw ('ZIP checksum mismatch: ' + $Name) }
        } finally { $stream.Dispose(); $sha.Dispose() }
    }
    [xml]$manifest = Read-ZipText 'extension/CSXS/manifest.xml'
    if ($manifest.ExtensionManifest.ExtensionBundleVersion -ne $version -or $manifest.ExtensionManifest.ExtensionBundleId -ne 'com.kurguatolyesi.premiere') { throw 'ZIP manifest version or bundle mismatch.' }
    if ($manifest.GetElementsByTagName('ScriptPath').Count -or $manifest.GetElementsByTagName('StartOn').Count -or $manifest.GetElementsByTagName('AutoVisible')[0].InnerText -ne 'true') { throw 'Unexpected startup activation in ZIP manifest.' }
    $assets = (Read-ZipText 'extension/runtime/assets.json' | ConvertFrom-Json).assets
    foreach ($asset in $assets) { Check-ZipHash ('extension/runtime/' + $asset.name) $asset.sha256 }
    foreach ($relative in @('extension/index.html','extension/panel.js','extension/service.js','extension/style.css','extension/host/premiere.jsx','extension/core/audio.js','extension/core/captions.js','extension/core/timeline.js','extension/core/wav.js','extension/core/social.js','extension/caption-timeline.js','extension/social-render.js','extension/i18n.js','extension/runtime/assets.json','scripts/install.ps1','scripts/disable.ps1','scripts/uninstall.ps1','KUR.vbs','DEVRE_DISI_BIRAK.vbs','README.md','DOGRULAMA.md','THIRD_PARTY_NOTICES.md')) {
        Check-ZipHash $relative (Get-FileHash -LiteralPath (Join-Path $workspace $relative) -Algorithm SHA256).Hash
    }
    $dependency = Read-ZipText 'extension/node_modules/@xmldom/xmldom/package.json' | ConvertFrom-Json
    if ($dependency.version -ne '0.9.12') { throw 'Incorrect XML dependency version.' }
    Write-Output ('ZIP verified: ' + $version + ', ' + $assets.Count + ' runtime checksums, current source/installer/documents, no startup scripts, XML dependency ' + $dependency.version)
} finally { $archive.Dispose() }
