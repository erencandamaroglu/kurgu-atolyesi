param([Parameter(Mandatory=$true)][string]$Archive,[Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
New-Item -ItemType Directory -Force -Path $Destination | Out-Null
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Archive).Path)
try {
    $count = 0
    foreach ($entry in $zip.Entries) {
        $name = $entry.FullName.Replace('\','/')
        $target = $null
        if ($name -match '/bin/(cublas(?:Lt)?64_11\.dll)$') { $target = $Matches[1]; $count++ }
        elseif ($name -match '/LICENSE$') { $target = 'NVIDIA_CUBLAS_LICENSE.txt' }
        if ($target) {
            $inputStream = $entry.Open()
            $outputStream = [IO.File]::Create((Join-Path $Destination $target))
            try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose(); $inputStream.Dispose() }
        }
    }
    if ($count -ne 2) { throw 'Arşivde iki cuBLAS DLL dosyası bulunamadı.' }
} finally { $zip.Dispose() }
