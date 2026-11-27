// Headless check of the "Ses ayır" tab with Premiere and the service mocked.
const { chromium } = require('@playwright/test');
const path = require('path'), { pathToFileURL } = require('url'), assert = require('assert/strict');
const ext = path.join(__dirname, '..', 'extension');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 700, height: 950 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    window.__calls = [];
    const snapshot = { sequenceID: 'A', sequenceName: '228 - Huzur İçeriden Gelir', label: 'A1 kanalı', startFrame: 0, endFrame: 500, fps: 25, duration: 20, mode: 'track', appVersion: '26.5.3', audioTracks: [{ index: 0, name: 'Audio 1' }, { index: 1, name: 'Müzik' }], recommendedTrack: 0, key: 'k' };
    class Service {
      constructor() {} runtime() { return { ready: true }; } cancel() {} persistTranscript() {} restoreTranscript() { return null; }
      async separate(expected, indexes, model, outputs, options) { window.__calls.push({ expected: expected.sequenceID, indexes, model, outputs, options }); this.p && this.p('Ses ve müzik ayrılıyor'); return { model: 'UVR MDX-Net Voc_FT', duration: 20, seconds: 31.4, placed: [{ label: 'Ses', track: 'A3' }, { label: 'Müzik', track: 'A4' }], inBinOnly: 0, added: 1, muted: ['A1', 'A2'], note: '', bin: 'ECD Ses Ayırma' }; }
    }
    const modules = { path: { dirname: x => x.slice(0, Math.max(x.lastIndexOf('/'), x.lastIndexOf('\\'))), join: (...x) => x.join('/') }, fs: { existsSync: p => /premiere\.jsx$/.test(p), readdirSync: () => [] }, url: {} };
    window.cep_node = { require: n => modules[n] || (n.endsWith('service.js') ? Service : (() => { throw new Error('no ' + n); })()) };
    window.__adobe_cep__ = { evalScript(script, cb) {
      if (script.includes('$.evalFile')) return cb(JSON.stringify({ ok: true, result: { connected: true, version: document.querySelector('#page-about p').textContent.match(/\d+\.\d+\.\d+/)[0], appVersion: '26.5.3' } }));
      const req = JSON.parse(script.slice('$._KA.dispatch('.length, -1));
      const result = req.command === 'snapshot' ? snapshot : req.command === 'filledTracks' ? { tracks: [{ type: 'audio', index: 0, label: 'A1', name: 'Audio 1', clips: 3, start: 0, end: 20 }] } : req.command === 'position' ? { same: true, seconds: 0, activeID: 'A', activeName: snapshot.sequenceName } : true;
      cb(JSON.stringify({ ok: true, result }));
    } };
  });
  await page.goto(pathToFileURL(path.join(ext, 'index.html')).href);
  await page.click('[data-page=separate]');
  const r = {};
  r.title = await page.textContent('#tracks-title');
  r.contextVisible = await page.isVisible('#context');
  r.defaults = await page.evaluate(() => ({ model: document.getElementById('sep-model').value, voice: document.getElementById('sep-voice').checked, music: document.getElementById('sep-music').checked, mute: document.getElementById('sep-mute').checked, add: document.getElementById('sep-addtracks').checked }));
  await page.click('#range-track'); await page.waitForTimeout(400);
  await page.locator('#tracks input[value="1"]').check();
  await page.selectOption('#sep-model', 'spleeter'); await page.dispatchEvent('#sep-model', 'change');
  await page.click('#separate'); await page.waitForTimeout(500);
  r.call = await page.evaluate(() => window.__calls[0]);
  r.result = await page.textContent('#sep-result');
  r.status = await page.textContent('#status');
  await page.screenshot({ path: (process.argv[2] || path.join(__dirname, '..', '.work', 'ui-sep.png')) });
  await page.reload(); await page.click('[data-page=separate]');
  r.rememberedModel = await page.inputValue('#sep-model');
  await page.click('[data-page=captions]'); r.captionsTitle = await page.textContent('#tracks-title');
  await browser.close();
  console.log(JSON.stringify(r, null, 1));
  assert.equal(r.title, 'Ayrılacak ses izleri'); assert.equal(r.contextVisible, true);
  assert.deepEqual(r.defaults, { model: 'vocft', voice: true, music: true, mute: true, add: true });
  assert.deepEqual(r.call, { expected: 'A', indexes: [0, 1], model: 'spleeter', outputs: { voice: true, music: true }, options: { muteSources: true, addTracks: true } });
  assert.match(r.result, /A3/); assert.match(r.result, /1 yeni ses kanalı/); assert.match(r.result, /A1, A2/);
  assert.match(r.status, /Ayırma tamamlandı/);
  assert.equal(r.rememberedModel, 'spleeter'); assert.equal(r.captionsTitle, 'Konuşma ses izleri');
  assert.deepEqual(errors, []);
  console.log('ALL SEPARATION UI CHECKS PASSED');
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
