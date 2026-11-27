// Headless check of the social caption panel with Premiere and the service mocked (real core/social.js inside).
const { chromium } = require('@playwright/test');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url'), assert = require('assert/strict');
const ext = path.join(__dirname, '..', 'extension');
const out = (process.argv[2] || path.join(__dirname, '..', '.work', 'ui-social.png'));
const sources = { captions: fs.readFileSync(path.join(ext, 'core/captions.js'), 'utf8'), social: fs.readFileSync(path.join(ext, 'core/social.js'), 'utf8') };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 520, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(src => {
    const load = (code, req) => { const module = { exports: {} }; new Function('module', 'exports', 'require', code)(module, module.exports, req); return module.exports; };
    const captionsMod = load(src.captions, () => { throw new Error('x'); });
    const socialMod = load(src.social, n => { if (n === './captions') return captionsMod; throw new Error(n); });
    window.__calls = []; window.__pngs = [];
    const snapshot = { sequenceID: 'A', sequenceName: 'Reels 01', label: 'A1 kanalı', startFrame: 0, endFrame: 250, fps: 25, duration: 10, mode: 'track', appVersion: '26.5.3', audioTracks: [{ index: 0, name: 'Audio 1' }], recommendedTrack: 0, key: 'k' };
    const w = (text, start, end) => ({ text, start, end });
    const work = { directory: 'C:/jobs/1-aaaaaaaa', expected: snapshot, applied: false, paths: [], captions: [
      { id: 'a', start: 0.5, end: 3.2, text: 'Mutluluk aslında küçük şeylerde saklı.', hidden: false, words: [w('Mutluluk', 0.5, 1), w('aslında', 1, 1.5), w('küçük', 1.6, 2), w('şeylerde', 2, 2.6), w('saklı.', 2.6, 3.2)] },
      { id: 'b', start: 3.6, end: 6, text: 'Bunu fark etmek için durmak gerekiyor', hidden: false } ] };
    class Service {
      constructor() {} runtime() { return { ready: true }; } cancel() {} check() {} persistTranscript() {}
      restoreTranscript() { return work; }
      socialPlan(job, o) { const e = job.expected; return socialMod.socialPlan(job.captions, o, { startFrame: e.startFrame, endFrame: e.endFrame, fps: e.fps }); }
      socialFolder() { return 'C:/jobs/1-aaaaaaaa/sosyal-1'; }
      writeGraphic(dir, i, words, bytes) { window.__pngs.push({ i, words: words.join(' '), size: bytes.length, sig: Array.from(bytes.slice(1, 4)).map(c => String.fromCharCode(c)).join('') }); return dir + '/' + i + '.png'; }
      async placeSocial(job, files, o) { window.__calls.push({ files: files.length, first: files[0], o }); return { count: files.length, track: 'V3', added: 0, fixed: 0, wrong: 0 }; }
      async applySocialCaptions(job, o) { const e = job.expected; const cues = socialMod.socialCues(job.captions, o, { startFrame: e.startFrame, endFrame: e.endFrame, fps: e.fps }); window.__cues = cues; return { count: cues.length }; }
    }
    const modules = { path: { dirname: x => x.slice(0, Math.max(x.lastIndexOf('/'), x.lastIndexOf('\\'))), join: (...x) => x.join('/') }, fs: { existsSync: p => /premiere\.jsx$/.test(p), readdirSync: () => [] }, url: {} };
    window.cep_node = { require: n => modules[n] || (n.endsWith('service.js') ? Service : n.endsWith('captions.js') ? captionsMod : (() => { throw new Error('no ' + n); })()) };
    window.__adobe_cep__ = { evalScript(script, cb) {
      if (script.includes('$.evalFile')) return cb(JSON.stringify({ ok: true, result: { connected: true, version: document.querySelector('#page-about p').textContent.match(/\d+\.\d+\.\d+/)[0], appVersion: '26.5.3' } }));
      const req = JSON.parse(script.slice('$._KA.dispatch('.length, -1));
      const result = req.command === 'snapshot' ? snapshot : req.command === 'filledTracks' ? { tracks: [{ type: 'audio', index: 0, label: 'A1', name: 'Audio 1', clips: 1, start: 0, end: 10 }] } : req.command === 'position' ? { same: true, seconds: 1.2, activeID: 'A', activeName: 'Reels 01' } : req.command === 'frameInfo' ? { width: 1080, height: 1920, fps: 25, name: 'Reels 01' } : true;
      cb(JSON.stringify({ ok: true, result }));
    } };
  }, sources);
  await page.goto(pathToFileURL(path.join(ext, 'index.html')).href);
  await page.click('[data-page=captions]'); await page.waitForTimeout(400);
  if (await page.isVisible('#range-track')) { await page.click('#range-track'); await page.waitForTimeout(400); }
  await page.waitForTimeout(600);
  if (await page.isVisible('#restore-work')) await page.click('#restore-work');
  await page.waitForTimeout(300);
  const r = {};
  r.editing = await page.evaluate(() => document.body.classList.contains('editing'));
  await page.click('#social-open'); await page.waitForTimeout(700);
  r.panelVisible = await page.isVisible('#social-panel');
  r.summary = await page.textContent('#social-summary');
  r.canvas = await page.evaluate(() => { const c = document.getElementById('social-canvas'); return [c.style.width, c.style.height]; });
  await page.screenshot({ path: out.replace('.png', '-color.png') });
  await page.selectOption('#social-mode', 'box'); await page.selectOption('#social-words', '2'); await page.waitForTimeout(700);
  r.summary2 = await page.textContent('#social-summary');
  await page.screenshot({ path: out.replace('.png', '-box.png') });
  await page.click('#social-graphics'); await page.waitForTimeout(2500);
  r.pngs = await page.evaluate(() => window.__pngs.map(p => [p.words, p.sig, p.size > 1000]));
  r.place = await page.evaluate(() => window.__calls[0]);
  r.status = await page.textContent('#status');
  await page.click('#social-track'); await page.waitForTimeout(500);
  r.cues = await page.evaluate(() => window.__cues.map(c => c.text + ' ' + c.start.toFixed(2) + '-' + c.end.toFixed(2)));
  r.status2 = await page.textContent('#status');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  r.closed = !(await page.isVisible('#social-panel'));
  await page.reload(); await page.click('[data-page=captions]'); r.remembered = await page.inputValue('#social-mode');
  await browser.close();
  console.log(JSON.stringify(r, null, 1));
  assert.equal(r.panelVisible, true); assert.match(r.summary, /1080×1920/);
  assert.ok(r.pngs.length > 5 && r.pngs.every(p => p[1] === 'PNG' && p[2]));
  assert.equal(r.place.files, r.pngs.length); assert.equal(r.place.o.addTrack, true);
  assert.match(r.status, /grafik V3 kanalına eklendi/); assert.equal(r.closed, true); assert.equal(r.remembered, 'box');
  assert.deepEqual(errors, []);
  console.log('ALL SOCIAL UI CHECKS PASSED');
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
