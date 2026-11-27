'use strict';
// Makes the README screenshots: the real panel in Chrome with Premiere and the local engines replaced by sample data.
// node scripts/screenshots.js   (set CHROME_PATH if Chrome is elsewhere)
const { chromium } = require('@playwright/test');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const ext = path.join(__dirname, '..', 'extension');
// LANG=en (or the argument "en") takes the English interface into docs/screenshots/en
const lang = (process.argv[2] || '').toLowerCase() === 'en' ? 'en' : 'tr';
const out = path.join(__dirname, '..', 'docs', 'screenshots', ...(lang === 'en' ? ['en'] : []));
const leftovers = new Set();
const sources = { captions: fs.readFileSync(path.join(ext, 'core/captions.js'), 'utf8'), social: fs.readFileSync(path.join(ext, 'core/social.js'), 'utf8') };

function mock(src) {
  const load = (code, req) => { const module = { exports: {} }; new Function('module', 'exports', 'require', code)(module, module.exports, req); return module.exports; };
  const captionsMod = load(src.captions, () => { throw new Error('x'); });
  const socialMod = load(src.social, n => { if (n === './captions') return captionsMod; throw new Error(n); });
  // Speech-like levels: words, short gaps, a few long pauses.
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const levels = Array.from({ length: 3000 }, (_, i) => { const t = i / 100; const pause = (t > 4.1 && t < 5.3) || (t > 11.6 && t < 13.1) || (t > 21.2 && t < 22.4); return pause ? -62 - rnd() * 6 : (Math.sin(t * 9) > -0.6 ? -14 - rnd() * 14 : -40 - rnd() * 10); });
  const snapshot = { sequenceID: 'A', sequenceName: 'Röportaj · Bölüm 3', label: 'A1 kanalı · Mikrofon', startFrame: 0, endFrame: 750, fps: 25, duration: 30, mode: 'track', track: { type: 'audio', index: 0 }, appVersion: '26.5.3', audioTracks: [{ index: 0, name: 'Mikrofon' }, { index: 1, name: 'Müzik' }], recommendedTrack: 0, key: 'k' };
  const lines = [
    [0.4, 4.0, 'Bugün sizlere yerel çalışan bir kurgu panelinden bahsedeceğim.'],
    [5.3, 8.4, 'Sessizlikleri tek tuşla siliyor ve kesimleri sekansta yapıyor.'],
    [8.6, 11.5, 'Altyazıyı da kelime kelime zamanlıyor.'],
    [13.1, 16.8, 'Hepsi bilgisayarın içinde, internete hiçbir şey gitmiyor.'],
    [17.0, 21.1, 'Müzikli kayıtlarda sesi ve müziği ayırmak da mümkün.'],
    [22.4, 26.5, 'Sosyal medya için vurgulu altyazı da üretebiliyor.']
  ];
  const captions = lines.map(([s, e, text], i) => { const ws = text.split(' '), step = (e - s) / ws.length; return { id: 'c' + i, start: s, end: e, text, hidden: i === 6, words: ws.map((w, k) => ({ text: w, start: s + k * step, end: s + (k + 1) * step })) }; });
  const work = { directory: 'C:/jobs/1-aaaaaaaa', expected: snapshot, applied: false, paths: [], captions };
  window.__shot = { snapshot };
  class Service {
    constructor(root, host, progress) { this.p = progress; } runtime() { return { ready: true, gpuAnalysisReady: true, gpuCaptionsReady: true }; } cancel() {} check() {} persistTranscript() {}
    restoreTranscript() { return window.__noWork ? null : work; }
    async devices() { return { available: true, nvidia: true, adapter: 'NVIDIA GeForce RTX' }; }
    async analyze(expected) { return { expected, threshold: -42, warning: '', paths: ['C:/jobs/a.wav'], stream: { levels: levels.filter((_, i) => i % 3 === 0), duration: 30 }, cuts: [[103, 132], [290, 327], [530, 560], [662, 690]].map(([a, b], i) => ({ id: 'k' + i, startFrame: a, endFrame: b, enabled: i !== 3 })) }; }
    socialPlan(job, o) { const e = job.expected; return socialMod.socialPlan(job.captions, o, { startFrame: e.startFrame, endFrame: e.endFrame, fps: e.fps }); }
    async separate() { await new Promise(r => setTimeout(r, 50)); return { model: 'UVR MDX-Net Voc_FT', duration: 30, seconds: 41.2, placed: (localStorage.getItem('ka-lang') === 'en' ? ['Voice', 'Music'] : ['Ses', 'Müzik']).map((w, i) => ({ label: snapshot.sequenceName + ' · ' + w + ' (Voc_FT)', track: 'A' + (3 + i) })), inBinOnly: 0, added: 0, muted: ['A1', 'A2'], note: '', bin: localStorage.getItem('ka-lang') === 'en' ? 'Atölye Voice Separation' : 'Atölye Ses Ayırma' }; }
  }
  const audioMod = { energy: () => ({ levels, stepSeconds: 0.01, duration: 30 }) };
  const modules = { path: { dirname: x => x.slice(0, Math.max(x.lastIndexOf('/'), x.lastIndexOf('\\'))), join: (...x) => x.join('/') }, fs: { existsSync: () => true, readdirSync: () => ['audio-1.wav'], readFileSync: () => new Uint8Array(4) }, url: { pathToFileURL: () => ({ href: 'about:blank' }) } };
  window.cep_node = { require: n => modules[n] || (n.endsWith('service.js') ? Service : n.endsWith('captions.js') ? captionsMod : n.endsWith('audio.js') ? audioMod : (() => { throw new Error('no ' + n); })()) };
  window.__adobe_cep__ = { evalScript(script, cb) {
    if (script.includes('$.evalFile')) return cb(JSON.stringify({ ok: true, result: { connected: true, version: document.querySelector('#page-about p').textContent.match(/\d+\.\d+\.\d+/)[0], appVersion: '26.5.3' } }));
    const req = JSON.parse(script.slice('$._KA.dispatch('.length, -1));
    const result = req.command === 'snapshot' ? snapshot : req.command === 'filledTracks' ? { tracks: [{ type: 'video', index: 0, label: 'V1', name: 'Kamera', clips: 4, start: 0, end: 30 }, { type: 'audio', index: 0, label: 'A1', name: 'Mikrofon', clips: 4, start: 0, end: 30 }, { type: 'audio', index: 1, label: 'A2', name: 'Müzik', clips: 1, start: 0, end: 30 }] } : req.command === 'position' ? { same: true, seconds: 9.4, activeID: 'A', activeName: snapshot.sequenceName } : req.command === 'frameInfo' ? { width: 1080, height: 1920, fps: 25, name: snapshot.sequenceName } : true;
    cb(JSON.stringify({ ok: true, result }));
  } };
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  // English run: list visible interface texts that still look Turkish (sample captions and names excluded).
  async function leftover(page) {
    if (lang !== 'en') return;
    (await page.evaluate(() => {
      const found = [], turkish = /[çğışÇĞİŞ]|(ve|bir|için|ile|yok|seç|sekans|kanal|altyazı|ses)/i;
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n; while ((n = w.nextNode())) { const el = n.parentElement; if (!el || el.closest('script,textarea,#captions,#editor-title,.track-chip span,#tracks,#selection-info span') || !el.getClientRects().length) continue; const v = n.nodeValue.trim(); if (v && turkish.test(v)) found.push(v); }
      document.querySelectorAll('[title],[placeholder],[aria-label]').forEach(e => ['title', 'placeholder', 'aria-label'].forEach(a => { const v = e.getAttribute(a); if (v && turkish.test(v) && !e.closest('#captions')) found.push('@' + v); }));
      return found;
    })).forEach(x => leftovers.add(x));
  }
  async function open(noWork) {
    const page = await browser.newPage({ viewport: { width: 470, height: 860 }, deviceScaleFactor: 2 });
    await page.addInitScript(mock, sources);
    if (noWork) await page.addInitScript(() => { window.__noWork = true; });
    await page.addInitScript(() => { try { localStorage.setItem('ka-range-mode', 'track'); localStorage.setItem('ka-processor', 'gpu'); localStorage.setItem('ka-migrated', '1'); } catch (_) {} });
    await page.addInitScript(l => { try { localStorage.setItem('ka-lang', l); } catch (_) {} }, lang);
    await page.goto(pathToFileURL(path.join(ext, 'index.html')).href);
    return page;
  }
  // 1. silence removal
  let page = await open(true);
  await page.click('#refresh'); await page.waitForTimeout(500);
  await page.click('#analyze'); await page.waitForTimeout(600);
  // grow the window to the content height so the fixed tab bar and status line stay in place
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: 470, height: Math.min(1500, height) }); await page.waitForTimeout(300);
  await leftover(page); await page.screenshot({ path: path.join(out, 'sessizlik.png') });
  await page.close();
  // 2. caption editor with waveform
  page = await open(false);
  await page.click('[data-page=captions]'); await page.waitForTimeout(1500);
  await leftover(page); await page.screenshot({ path: path.join(out, 'altyazi.png') });
  // 3. word-by-word social captions
  await page.click('#social-open'); await page.waitForTimeout(400);
  await page.selectOption('#social-mode', 'box'); await page.waitForTimeout(150); // preview lights the 2nd word right after a change
  await leftover(page); await page.screenshot({ path: path.join(out, 'sosyal.png') });
  await page.close();
  // 4. voice / music separation
  page = await open(true);
  await page.click('[data-page=separate]'); await page.waitForTimeout(300);
  await page.click('#refresh'); await page.waitForTimeout(500);
  await page.locator('#tracks input[value="1"]').check();
  await page.click('#separate'); await page.waitForTimeout(600);
  await leftover(page); await page.screenshot({ path: path.join(out, 'ses-ayir.png') });
  await browser.close();
  console.log('Screenshots: ' + out);
  if (leftovers.size) console.log('Untranslated:\n' + [...leftovers].join('\n'));
})().catch(e => { console.error(e); process.exit(1); });
