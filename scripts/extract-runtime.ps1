param([Parameter(Mandatory=$true)][string]$Archive,[Parameter(Mandatory=$true)][string]$Destination,[switch]$RuntimeOnly)
$ErrorActionPreference = 'Stop'
if (-not $RuntimeOnly) { Expand-Archive -LiteralPath $Archive -DestinationPath $Destination -Force; exit }
Add-Type -AssemblyName System.IO.Compression.FileSystem
New-Item -ItemType Directory -Force -Path $Destination | Out-Null
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Archive).Path)
try {
    foreach ($entry in $zip.Entries) {
        $name = [IO.Path]::GetFileName($entry.FullName.Replace('/','\'))
        if ($name -ne 'whisper-cli.exe' -and $name -notmatch '\.dll$') { continue }
        $inputStream = $entry.Open()
        $outputStream = [IO.File]::Create((Join-Path $Destination $name))
        try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose(); $inputStream.Dispose() }
    }
} finally { $zip.Dispose() }
