$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$toolRoot = 'C:\Program Files\Microsoft Visual Studio\18\Community\VC\Tools\MSVC'
$version = Get-ChildItem -LiteralPath $toolRoot -Directory | Sort-Object Name -Descending | Select-Object -First 1
$vc = $version.FullName
$sdk = 'C:\Program Files (x86)\Windows Kits\10'
$sdkVersion = Get-ChildItem -LiteralPath (Join-Path $sdk 'Include') -Directory | Sort-Object Name -Descending | Select-Object -First 1
$build = Join-Path $workspace '.work\native-build'
New-Item -ItemType Directory -Force -Path $build | Out-Null
$includes = @('/I' + (Join-Path $vc 'include'))
foreach ($directory in @('ucrt','shared','um','winrt')) { $includes += '/I' + (Join-Path $sdk ('Include\' + $sdkVersion.Name + '\' + $directory)) }
$libraries = @('/LIBPATH:' + (Join-Path $vc 'lib\x64'))
foreach ($directory in @('ucrt','um')) { $libraries += '/LIBPATH:' + (Join-Path $sdk ('Lib\' + $sdkVersion.Name + '\' + $directory + '\x64')) }
$compiler = Join-Path $vc 'bin\Hostx64\x64\cl.exe'
& $compiler /nologo /std:c++17 /EHsc /O2 /MT @includes (Join-Path $workspace 'native\gpu-audio.cpp') ('/Fo' + (Join-Path $build 'gpu-audio.obj')) ('/Fe' + (Join-Path $workspace 'extension\runtime\ka-gpu-audio.exe')) /link @libraries d3d11.lib dxgi.lib d3dcompiler.lib
if ($LASTEXITCODE -ne 0) { throw 'GPU ses motoru derlenemedi.' }
