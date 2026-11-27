'use strict';
// Build-time only. The installed panel never downloads executables or models.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const root = path.join(__dirname, '..', 'extension', 'runtime');
const assets = [
  { name: 'auto-editor.exe', url: 'https://github.com/WyattBlue/auto-editor/releases/download/31.8.0/auto-editor-windows-x86_64.exe', sha256: 'ff86b58c84f8ceccd5b4069543405e545851923c056363171fe955e72a785ce4' },
  { name: 'ggml-small-q5_1.bin', url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin', sha256: 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb' }
];
async function digest(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
async function main() {
  fs.mkdirSync(root, { recursive: true });
  for (const asset of assets) {
    const file = path.join(root, asset.name);
    if (fs.existsSync(file) && await digest(file) === asset.sha256) { console.log(asset.name + ' doğrulandı.'); continue; }
    console.log(asset.name + ' indiriliyor...');
    const response = await fetch(asset.url);
    if (!response.ok) throw new Error('İndirme başarısız: ' + response.status);
    const temporary = file + '.download';
    await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(temporary));
    if (await digest(temporary) !== asset.sha256) { fs.unlinkSync(temporary); throw new Error(asset.name + ': SHA256 eşleşmiyor.'); }
    fs.renameSync(temporary, file);
    console.log(asset.name + ' hazır; SHA256 doğrulandı.');
  }
  // Keep the GPU and separation entries other scripts recorded; only refresh these two.
  const file = path.join(root, 'assets.json');
  let others = [];
  try { others = JSON.parse(fs.readFileSync(file, 'utf8')).assets.filter(a => !assets.some(x => x.name === a.name)); } catch (_) {}
  fs.writeFileSync(file, JSON.stringify({ engineVersion: '31.8.0', assets: assets.concat(others) }, null, 2));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
