'use strict';
// Caption work belongs to its sequence; automatic line layout breaks where the meaning breaks.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('node:vm');
const Service = require('../extension/service');
const { parseTranscript, formatCaptions } = require('../extension/core/captions');

function cache() {
  const s = new Service(path.resolve(__dirname, '../extension'), async () => true, () => {});
  s.cache = fs.mkdtempSync(path.join(os.tmpdir(), 'ka-seq-test-')); s.legacyCache = null;
  const save = (name, sequenceID, key, text) => {
    const dir = path.join(s.cache, name); fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'captions-edit.json'), JSON.stringify({ expected: { sequenceID, sequenceName: sequenceID, key }, captions: [{ start: 0, end: 1, text, hidden: false }], applied: false }));
  };
  return { s, save, cleanup: () => fs.rmSync(s.cache, { recursive: true, force: true }) };
}

test('saved caption work is found by its own sequence, newest first, even after the timeline changed', () => {
  const f = cache();
  try {
    f.save('1000-aaaaaaaa', 'A', 'a-old', 'A eski');
    f.save('2000-bbbbbbbb', 'B', 'b-1', 'B metni');
    f.save('3000-cccccccc', 'A', 'a-new', 'A yeni');
    assert.equal(f.s.restoreTranscript({ sequenceID: 'A', key: 'timeline-edited-since' }).captions[0].text, 'A yeni');
    assert.equal(f.s.restoreTranscript({ sequenceID: 'A', key: 'a-old' }).captions[0].text, 'A eski', 'exact selection wins');
    assert.equal(f.s.restoreTranscript({ sequenceID: 'B' }).captions[0].text, 'B metni');
    assert.equal(f.s.restoreTranscript({ sequenceID: 'C' }), null);
    assert.equal(f.s.restoreTranscript({ sequenceID: 'A' }).expected.sequenceID, 'A', 'work keeps its own sequence');
  } finally { f.cleanup(); }
});

test('captions are added to their own sequence even when another sequence is open', () => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'extension/host/premiere.jsx'), 'utf8');
  const added = [];
  const make = (id, name) => ({ sequenceID: id, name, createCaptionTrack(item, at) { added.push(name); return true; } });
  const own = make('own', 'Kendi sekansı'), other = make('other', 'Açık olan');
  const sequences = [other, own]; sequences.numSequences = 2;
  const children = [{ getMediaPath: () => 'C:/jobs/x.srt' }]; children.numItems = 1;
  function File(p) { this.fsName = p; this.exists = true; this.parent = { exists: true }; }
  const context = vm.createContext({ $: {}, File, app: { version: '26.5.3', project: { activeSequence: other, sequences, rootItem: { createBin: () => ({ children }) }, importFiles: () => true } } });
  vm.runInContext(code, context);
  const result = JSON.parse(context.$._KA.dispatch({ command: 'captions', args: { expected: { sequenceID: 'own', sequenceName: 'Kendi sekansı' }, path: 'C:/jobs/x.srt', name: 'Kendi sekansı' } }));
  assert.equal(result.ok, true); assert.deepEqual(added, ['Kendi sekansı']);
  const missing = JSON.parse(context.$._KA.dispatch({ command: 'captions', args: { expected: { sequenceID: 'deleted', sequenceName: 'Silinen' }, path: 'C:/jobs/x.srt', name: 'Silinen' } }));
  assert.equal(missing.ok, false); assert.match(missing.error, /Silinen/);
  const pos = JSON.parse(context.$._KA.dispatch({ command: 'position', args: { sequenceID: 'own' } }));
  assert.deepEqual([pos.result.same, pos.result.activeID, pos.result.activeName], [false, 'other', 'Açık olan']);
});

const lineOf = text => JSON.stringify({ start: 0, end: 20000, text });
const lines = cues => cues.flatMap(c => c.text.split('\n'));
const LEADS = ['bir', 've', 'bu', 'aynı', 'çok', 'bazen', 'her', 'en'];
const LEANS = ['de', 'da', 'gibi', 'için', 'mi', 'mı', 'kadar'];

test('automatic layout never ends a line on a leading word or starts one on a leaning word', () => {
  const texts = [
    'Bazı insanlar arada yaşar hayatı, akıllarıyla kalpleri arasında bir yerde.',
    'Tam tersi içinde aynı şeyi söyleyebiliriz.',
    'vazgeçti denilmesin diye savaşmayı ve kırmamak içinse bazen kırılmayı seçerler.',
    'Sen de bir zamanlar onun gibi çok güzel bir çocuktun ve herkes seni severdi değil mi?'
  ];
  for (const text of texts) {
    const cues = formatCaptions(parseTranscript(lineOf(text), 0, 60), 'auto');
    for (const line of lines(cues)) {
      const words = line.split(' '), last = words[words.length - 1].toLocaleLowerCase('tr-TR'), first = words[0].toLocaleLowerCase('tr-TR');
      assert.ok(line.length <= 40, 'line too long: ' + line);
      if (line !== lines(cues).slice(-1)[0]) assert.ok(!LEADS.includes(last), 'line ends with "' + last + '": ' + line);
      assert.ok(!LEANS.includes(first), 'line starts with "' + first + '": ' + line);
    }
    assert.equal(cues.map(c => c.text.replace(/\n/g, ' ')).join(' '), text, 'no words lost or reordered');
  }
});

test('automatic layout breaks at sentence ends and pauses, and keeps times contiguous', () => {
  const words = [['Mutluluk', 0, 0.5], ['nedir', 0.5, 0.9], ['biliyor', 0.9, 1.3], ['musunuz?', 1.3, 1.9], ['Bilmez', 2.6, 3.0], ['miyiz', 3.0, 3.4], ['canım', 3.4, 3.8], ['mutlu', 3.8, 4.2], ['günlerimiz', 4.2, 4.9], ['oldu', 4.9, 5.2]]
    .map(([text, s, e]) => ({ text, start: s * 1000, end: e * 1000 }));
  const cues = formatCaptions(parseTranscript(JSON.stringify({ start: 0, end: 5200, text: words.map(w => w.text).join(' '), words }), 0, 60), 'auto');
  assert.ok(cues[0].text.replace(/\n/g, ' ').endsWith('musunuz?'), 'first block ends at the question mark: ' + cues[0].text);
  assert.equal(cues[1].start, 2.6, 'next block starts on the spoken word after the pause');
  for (let i = 1; i < cues.length; i++) assert.equal(cues[i - 1].end, cues[i].start);
});

test('fixed length still fills up to two lines of the chosen width', () => {
  const text = 'Bazı insanlar arada yaşar hayatı, akıllarıyla kalpleri arasında bir yerde.';
  const cues = formatCaptions(parseTranscript(lineOf(text), 0, 60), 40);
  assert.equal(cues.length, 1); assert.ok(lines(cues).every(l => l.length <= 40));
  assert.throws(() => formatCaptions([], 5), /12–80/);
});
