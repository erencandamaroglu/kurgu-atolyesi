'use strict';
// Developer packaging step; the installed panel never downloads runtime files.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { execFileSync } = require('child_process');
async function main() {
  const root = path.resolve(__dirname, '..');
  const zip = path.join(root, '.work', 'whisper-cuda-1.8.2.zip');
  const expected = '7def83d3a7c656f0a6d280dae1ca229719cfe665c2565e88aeff81a16c935d2c';
  fs.mkdirSync(path.dirname(zip), { recursive: true });
  const hash = async file => { const h = crypto.createHash('sha256'); for await (const c of fs.createReadStream(file)) h.update(c); return h.digest('hex'); };
  if (!fs.existsSync(zip) || await hash(zip) !== expected) {
    console.log('Resmi Whisper CUDA paketi indiriliyor...');
    const response = await fetch('https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.2/whisper-cublas-11.8.0-bin-x64.zip');
    if (!response.ok) throw new Error('GPU paketi indirilemedi: ' + response.status);
    await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(zip));
  }
  if (await hash(zip) !== expected) throw new Error('GPU paketinin SHA256 değeri eşleşmiyor.');
  const extracted = path.join(root, '.work', 'whisper-cuda-runtime-1.8.2');
  execFileSync('powershell.exe', ['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'extract-runtime.ps1'),'-Archive',zip,'-Destination',extracted,'-RuntimeOnly'], { windowsHide: true, stdio: 'inherit' });
  const dest = path.join(root, 'extension', 'runtime', 'whisper-cuda');
  fs.mkdirSync(dest, { recursive: true });
  function findCli(folder) {
    for (const entry of fs.readdirSync(folder,{withFileTypes:true})) {
      if (entry.isFile() && entry.name === 'whisper-cli.exe') return folder;
      if (entry.isDirectory()) { const result=findCli(path.join(folder,entry.name)); if(result)return result; }
    }
    return null;
  }
  const binaries = findCli(extracted);
  if (!binaries) throw new Error('Whisper CLI arşivde bulunamadı.');
  const files = fs.readdirSync(binaries).filter(name => /\.dll$/i.test(name) || name === 'whisper-cli.exe');
  for (const file of files) fs.copyFileSync(path.join(binaries,file), path.join(dest,file));
  for (const old of fs.readdirSync(dest)) if (/\.(dll|exe)$/i.test(old) && !files.includes(old)) fs.unlinkSync(path.join(dest,old));
  const oldRelease = path.resolve(dest, 'Release');
  const approved = path.resolve(root, 'extension','runtime') + path.sep;
  if (fs.existsSync(oldRelease)) {
    if (!oldRelease.startsWith(approved) || fs.realpathSync(oldRelease) !== oldRelease) throw new Error('Beklenmeyen arşiv klasörü; temizleme durduruldu.');
    fs.rmSync(oldRelease, {recursive:true});
  }
  // The upstream GPU archive does not contain cuBLAS. Bundle the official
  // redistributable DLLs rather than requiring a CUDA Toolkit installation.
  const cublasZip = path.join(root,'.work','libcublas-11.11.3.6.zip');
  const cublasHash = '67b0934a6359e4ee26fff823c356021589d392c4fd49ca12624f570edc08e2b9';
  if (!fs.existsSync(cublasZip) || await hash(cublasZip) !== cublasHash) {
    console.log('Resmi NVIDIA cuBLAS çalışma zamanı indiriliyor...');
    const response = await fetch('https://developer.download.nvidia.com/compute/cuda/redist/libcublas/windows-x86_64/libcublas-windows-x86_64-11.11.3.6-archive.zip');
    if (!response.ok) throw new Error('cuBLAS indirilemedi: '+response.status);
    await pipeline(Readable.fromWeb(response.body),fs.createWriteStream(cublasZip));
  }
  if (await hash(cublasZip) !== cublasHash) throw new Error('cuBLAS SHA256 eşleşmiyor.');
  execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'extract-cublas.ps1'),'-Archive',cublasZip,'-Destination',dest],{windowsHide:true,stdio:'inherit'});
  const bundledFiles=fs.readdirSync(dest).filter(name=>/\.(dll|exe|txt)$/i.test(name));
  const metadataFile = path.join(root,'extension','runtime','assets.json');
  const metadata = JSON.parse(fs.readFileSync(metadataFile,'utf8'));
  metadata.assets = metadata.assets.filter(a => !a.name.startsWith('whisper-cuda/') && a.name !== 'ka-gpu-audio.exe');
  for (const file of bundledFiles) metadata.assets.push({name:'whisper-cuda/'+file,sha256:await hash(path.join(dest,file)),source:/^cublas/i.test(file)?'NVIDIA cuBLAS 11.11.3.6 official redistributable':'ggml-org/whisper.cpp v1.8.2 official CUDA 11.8 release'});
  const helper = path.join(root,'extension','runtime','ka-gpu-audio.exe');
  if (fs.existsSync(helper)) metadata.assets.push({name:'ka-gpu-audio.exe',sha256:await hash(helper),source:'native/gpu-audio.cpp'});
  fs.writeFileSync(metadataFile,JSON.stringify(metadata,null,2));
  console.log('Whisper CUDA kaynak arşivi doğrulandı ve açıldı.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
