'use strict';
// English interface: complete and composed messages are translated; user content and Turkish mode are untouched.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('node:vm');
const os = require('os');
const code = fs.readFileSync(path.join(__dirname, '..', 'extension', 'i18n.js'), 'utf8');

function load(lang) {
  const store = { 'ka-lang': lang };
  const window = {};
  const context = vm.createContext({
    window, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    document: { documentElement: {}, title: 'Kurgu Atölyesi', body: { nodeType: 9 }, getElementById: () => null },
    MutationObserver: class { observe() {} }, NodeFilter: {}, Event: class {}, location: {}
  });
  vm.runInContext(code, context);
  return window.KAi18n;
}

test('Turkish mode leaves every text as it is', () => {
  const i = load('tr');
  assert.equal(i.lang(), 'tr');
  assert.equal(i.t('Seçimi analiz et'), 'Seçimi analiz et');
});

test('English mode translates labels, errors from Premiere and composed status lines', () => {
  const t = load('en').t;
  assert.equal(t('Seçimi analiz et'), 'Analyse selection');
  assert.equal(t('  Kanal '), '  Track ');
  assert.equal(t('Timeline’da I ve O tuşlarıyla başlangıç ve bitiş noktası belirle.'), 'Set start and end points on the timeline with the I and O keys.');
  assert.equal(t('12 kesim önerisi hazır · GPU · eşik -42 dB.'), '12 cuts proposed · GPU · threshold -42 dB.');
  assert.equal(t('3 kesim uygulandı · 3,8 sn kısaldı. Geri almak için Premiere’da Ctrl+Z.'), '3 cuts applied · 3.8 s shorter. Undo in Premiere with Ctrl+Z.');
  assert.equal(t('UVR MDX-Net Voc_FT · 30,0 sn ses 41,2 sn içinde ayrıldı.'), 'UVR MDX-Net Voc_FT · 30.0 s of audio separated in 41.2 s.');
  assert.equal(t('43 grafik V3 kanalına eklendi. Geri almak için Premiere’da Ctrl+Z.'), '43 graphics added to track V3. Undo in Premiere with Ctrl+Z.');
  assert.equal(t('Mikrofon · 4 klip · 0:00–0:30'), 'Mikrofon · 4 clips · 0:00–0:30');
  assert.equal(t('Müzik · 1 klip · 0:00–0:30'), 'Müzik · 1 clip · 0:00–0:30'); // track names stay as they are
  assert.equal(t('A2 · Müzik'), 'A2 · Müzik');
  assert.equal(t('Röportaj · Bölüm 3 · 1 dk 5 sn · 25 fps'), 'Röportaj · Bölüm 3 · 1 min 5 s · 25 fps');
  assert.equal(t('Röportaj · Timeline’da I ve O tuşlarıyla başlangıç ve bitiş noktası belirle.'), 'Röportaj · Set start and end points on the timeline with the I and O keys.');
  assert.equal(t('İşlem iptal edildi. Geri almak için Premiere’da Ctrl+Z.'), 'Operation cancelled. Undo in Premiere with Ctrl+Z.');
});

test('names created in Premiere follow the interface language', () => {
  const Service = require('../extension/service');
  const s = new Service(path.resolve(__dirname, '../extension'), async () => true, () => {});
  s.cache = fs.mkdtempSync(path.join(os.tmpdir(), 'ka-i18n-test-')); s.legacyCache = null;
  try {
    assert.equal(s.named('Atölye Ses Ayırma', 'Atölye Voice Separation'), 'Atölye Ses Ayırma');
    s.lang = 'en';
    assert.equal(s.named('Atölye Ses Ayırma', 'Atölye Voice Separation'), 'Atölye Voice Separation');
  } finally { fs.rmSync(s.cache, { recursive: true, force: true }); }
});
