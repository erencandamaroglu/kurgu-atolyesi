'use strict';
// Word-by-word social captions: grouping, frame-exact timing, Premiere placement (host mocked).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('node:vm');
const social = require('../extension/core/social');
const Service = require('../extension/service');

const w = (text, start, end) => ({ text, start, end });
const cap = (text, start, end, words, extra) => Object.assign({ id: 'c' + start, text, start, end, hidden: false }, words ? { words } : {}, extra || {});
const range = { startFrame: 0, endFrame: 250, fps: 25 };

test('groups respect the word limit, sentence ends, pauses and never cross captions; hidden lines are skipped', () => {
  const captions = [
    cap('Bugün çok güzel bir gün. Hadi başlayalım', 0, 4, [w('Bugün', 0, 0.4), w('çok', 0.4, 0.6), w('güzel', 0.6, 1), w('bir', 1, 1.2), w('gün.', 1.2, 1.6), w('Hadi', 2.5, 2.8), w('başlayalım', 2.8, 3.5)]),
    cap('gizli satır', 4, 5, null, { hidden: true }),
    cap('son söz', 5, 6)
  ];
  const groups = social.socialGroups(captions, { maxWords: 3, upper: true, stripPunctuation: true });
  // "bir" leads into "gün": it moves to the next group instead of ending one
  assert.deepEqual(groups.map(g => g.map(x => x.show)), [['BUGÜN', 'ÇOK', 'GÜZEL'], ['BİR', 'GÜN'], ['HADİ', 'BAŞLAYALIM'], ['SON', 'SÖZ']]);
});

test('Turkish upper case and punctuation removal keep apostrophes inside words', () => {
  assert.equal(social.displayWord('“istanbul’un,', { upper: true, stripPunctuation: true }), 'İSTANBUL’UN');
  assert.equal(social.displayWord('ılık?', { upper: true, stripPunctuation: false }), 'ILIK?');
  assert.equal(social.displayWord('...', { stripPunctuation: true }), '');
});

test('each word gets a frame slot; slots never overlap and the group lingers or bridges to the next', () => {
  const captions = [cap('kedi köpek kuş fare', 1, 3, [w('kedi', 1, 1.3), w('köpek', 1.3, 1.62), w('kuş', 1.62, 2), w('fare', 2.2, 2.6)])];
  const plan = social.socialPlan(captions, { maxWords: 3 }, range);
  assert.deepEqual(plan.states.map(s => [s.active, s.startFrame, s.endFrame, s.words.join(' ')]), [
    [0, 25, 33, 'kedi köpek kuş'], [1, 33, 41, 'kedi köpek kuş'], [2, 41, 55, 'kedi köpek kuş'], // bridged to the next group at 2.2 s
    [0, 55, 73, 'fare'] // last word ends 2.6 s + 0.3 s linger = frame 72.5 → 73
  ]);
  for (let i = 1; i < plan.states.length; i++) assert.ok(plan.states[i].startFrame >= plan.states[i - 1].endFrame);
});

test('very short words still get at least one frame and nothing leaves the range', () => {
  const captions = [cap('a b c', 9.9, 10.5, [w('a', 9.9, 9.91), w('b', 9.91, 9.92), w('c', 9.92, 10.5)])];
  const plan = social.socialPlan(captions, { maxWords: 3 }, range);
  assert.deepEqual(plan.states.map(s => [s.startFrame, s.endFrame]), [[248, 249], [249, 250]]); // range ends at frame 250
});

test('captions without engine word times share their time by word length', () => {
  const words = social.timedWords(cap('aa bbbb', 0, 1));
  assert.equal(words[0].start, 0); assert.ok(Math.abs(words[0].end - 3 / 8) < 1e-9); assert.equal(words[1].end, 1);
});

test('the fit check splits groups that would not fit the frame', () => {
  const captions = [cap('kısa uzunkelimeburada son', 0, 2)];
  const groups = social.socialGroups(captions, { maxWords: 5, fits: texts => texts.join(' ').length <= 12 });
  assert.deepEqual(groups.map(g => g.map(x => x.show).join(' ')), ['kısa', 'uzunkelimeburada', 'son']);
});

test('caption-track mode merges the word states of a group into one cue', () => {
  const captions = [cap('kedi köpek kuş fare', 1, 3, [w('kedi', 1, 1.3), w('köpek', 1.3, 1.62), w('kuş', 1.62, 2), w('fare', 2.2, 2.6)])];
  const cues = social.socialCues(captions, { maxWords: 3, upper: true }, range);
  assert.deepEqual(cues.map(c => [c.text, c.start, c.end]), [['KEDİ KÖPEK KUŞ', 1, 2.2], ['FARE', 2.2, 2.92]]);
});

test('service writes graphics into the job folder and places them in chunks on one track', async () => {
  const calls = [];
  const s = new Service(path.resolve(__dirname, '../extension'), async (command, args) => {
    calls.push({ command, args });
    if (command === 'placeOverlays') return { trackIndex: 3, track: 'V4', placed: args.files.length, added: args.trackIndex < 0 ? 1 : 0, fixed: 0 };
    if (command === 'checkOverlays') return { found: args.slots.length, wrong: 0, total: args.slots.length };
    return true;
  }, () => {});
  s.cache = fs.mkdtempSync(path.join(os.tmpdir(), 'ka-social-test-')); s.legacyCache = null;
  try {
    const job = { directory: path.join(s.cache, '1-abcdef01'), expected: { sequenceID: 'seq', sequenceName: 'Reels', startFrame: 0, endFrame: 250, fps: 25 } };
    fs.mkdirSync(job.directory);
    const dir = s.socialFolder(job);
    const file = s.writeGraphic(dir, 0, ['MERHABA', 'A/B?'], new Uint8Array([137, 80, 78, 71]));
    assert.equal(path.basename(file), '00001 MERHABA AB.png'); assert.equal(fs.readFileSync(file).length, 4);
    assert.throws(() => s.writeGraphic(os.tmpdir(), 0, ['x'], new Uint8Array(1)), /Geçersiz/);
    const files = Array.from({ length: 130 }, (_, i) => ({ path: file, startFrame: i, endFrame: i + 1 }));
    const r = await s.placeSocial(job, files, { addTrack: true });
    const places = calls.filter(c => c.command === 'placeOverlays');
    assert.deepEqual(places.map(c => [c.args.files.length, c.args.trackIndex]), [[60, -1], [60, 3], [10, 3]]);
    assert.deepEqual([places[0].args.rangeStartFrame, places[0].args.rangeEndFrame], [0, 130]);
    assert.deepEqual(r, { count: 130, track: 'V4', added: 1, fixed: 0, wrong: 0, bin: 'Atölye Sosyal Altyazı · Reels' });
  } finally { fs.rmSync(s.cache, { recursive: true, force: true }); }
});

// ---------------- host ----------------
const code = fs.readFileSync(path.join(__dirname, '..', 'extension/host/premiere.jsx'), 'utf8');
const T = 254016000000, TB = T / 25;
function host(opts) {
  function Time() { this.ticks = '0'; }
  Object.defineProperty(Time.prototype, 'seconds', { get() { return Number(this.ticks) / T; }, set(v) { this.ticks = String(Math.round(v * T)); } });
  const time = ticks => { const t = new Time(); t.ticks = String(ticks); return t; };
  const mkClip = (s, e) => ({ start: time(s), end: time(e) });
  const track = (name, clips, locked) => {
    const tr = { name, clips, isLocked: () => !!locked };
    clips.numItems = clips.length;
    tr.overwriteClip = (item, seconds) => {
      const start = Math.round(seconds * T), end = start + (opts.ignoreOut ? 5 * T : Math.round(item.out * T));
      // overwrite trims clips it covers (enough for the test: drop clips that start inside, trim the one before)
      for (let i = clips.length - 1; i >= 0; i--) { const c = clips[i]; if (Number(c.start.ticks) >= start && Number(c.start.ticks) < end) clips.splice(i, 1); else if (Number(c.start.ticks) < start && Number(c.end.ticks) > start) { if ('_end' in c) c._end = time(start); else c.end = time(start); } }
      const clip = mkClip(start, end); clip.name = item.name;
      if (opts.endReadOnly) { clip._end = time(end); Object.defineProperty(clip, 'end', { get() { return this._end; }, set() { throw new Error('read only'); } }); }
      clips.push(clip); clips.sort((a, b) => Number(a.start.ticks) - Number(b.start.ticks)); clips.numItems = clips.length;
      return true;
    };
    return tr;
  };
  const video = [track('V1', [mkClip(0, 10 * T)]), track('V2', opts.v2busy ? [mkClip(2 * T, 3 * T)] : []), track('V3', [])];
  video.numTracks = video.length;
  const audio = [track('A1', [])]; audio.numTracks = 1;
  const seq = { sequenceID: 'seq1', name: 'Reels', timebase: String(TB), frameSizeHorizontal: 1080, frameSizeVertical: 1920, videoTracks: video, audioTracks: audio };
  const sequences = [seq]; sequences.numSequences = 1;
  const rootChildren = []; rootChildren.numItems = 0;
  function File(p) { this.fsName = p; this.exists = true; this.parent = { exists: true }; }
  const qeSeq = { addTracks(nv) { for (let i = 0; i < nv; i++) video.push(track('Yeni', [])); video.numTracks = video.length; return true; } };
  const context = vm.createContext({ $: {}, File, Time, ProjectItemType: { BIN: 2 }, qe: { project: { getActiveSequence: () => qeSeq, undo() {} } }, app: { version: '26.5.3', enableQE() {}, project: { activeSequence: seq, sequences, openSequence() {}, rootItem: { children: rootChildren, createBin(name) { const children = []; children.numItems = 0; const bin = { name, type: 2, children }; rootChildren.push(bin); rootChildren.numItems = rootChildren.length; return bin; } }, importFiles(paths, ui, bin) { paths.forEach(p => { const item = { name: path.basename(p), out: 5, getMediaPath: () => p, setInPoint() {}, setOutPoint(sec) { this.out = sec; } }; bin.children.push(item); }); bin.children.numItems = bin.children.length; return true; } } } });
  vm.runInContext(code, context);
  const call = (command, args) => JSON.parse(context.$._KA.dispatch({ command, args }));
  return { call, video, rootChildren };
}
const exp = { sequenceID: 'seq1', startFrame: 0, endFrame: 250, fps: 25 };
const slots = [[25, 33], [33, 41], [41, 55], [80, 90]];
const pngs = slots.map((s, i) => ({ path: 'C:/jobs/sosyal/' + i + '.png', startFrame: s[0], endFrame: s[1] }));

test('frame size of the caption sequence is reported', () => {
  const r = host({}).call('frameInfo', { sequenceID: 'seq1' });
  assert.deepEqual(r.result, { width: 1080, height: 1920, fps: 25, name: 'Reels' });
});

test('graphics go on the lowest track with only empty tracks above, each still trimmed to its slot', () => {
  const h = host({});
  const r = h.call('placeOverlays', { expected: exp, files: pngs, binName: 'Atölye Sosyal Altyazı · Reels', trackIndex: -1, addTrack: true, rangeStartFrame: 25, rangeEndFrame: 90 });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual([r.result.track, r.result.added, r.result.placed], ['V2', 0, 4]);
  const check = h.call('checkOverlays', { expected: exp, trackIndex: r.result.trackIndex, slots });
  assert.deepEqual(check.result, { found: 4, wrong: 0, total: 4 });
  // a second chunk reuses the bin
  h.call('placeOverlays', { expected: exp, files: [{ path: 'C:/jobs/sosyal/9.png', startFrame: 100, endFrame: 110 }], binName: 'Atölye Sosyal Altyazı · Reels', trackIndex: 1, addTrack: true, rangeStartFrame: 0, rangeEndFrame: 0 });
  assert.equal(h.rootChildren.length, 1); assert.equal(h.rootChildren[0].children.length, 5);
});

test('a still that ignores its out point is trimmed by setting the clip end', () => {
  const h = host({ ignoreOut: true });
  const r = h.call('placeOverlays', { expected: exp, files: pngs, binName: 'b', trackIndex: -1, addTrack: true, rangeStartFrame: 25, rangeEndFrame: 90 });
  assert.equal(r.ok, true, r.error); assert.ok(r.result.fixed >= 1);
  assert.deepEqual(h.call('checkOverlays', { expected: exp, trackIndex: r.result.trackIndex, slots }).result.wrong, 0);
  // when the end cannot be set either, the check reports it instead of hiding it
  const bad = host({ ignoreOut: true, endReadOnly: true });
  const r2 = bad.call('placeOverlays', { expected: exp, files: pngs, binName: 'b', trackIndex: -1, addTrack: true, rangeStartFrame: 25, rangeEndFrame: 90 });
  assert.ok(bad.call('checkOverlays', { expected: exp, trackIndex: r2.result.trackIndex, slots }).result.wrong >= 1);
});

test('a busy upper track means a new video track on top, or a clear error without the option', () => {
  const h = host({ v2busy: true });
  h.video[2].clips.push({ start: { ticks: String(1 * T) }, end: { ticks: String(2 * T) } }); h.video[2].clips.numItems = 1; // V3 busy too
  const r = h.call('placeOverlays', { expected: exp, files: pngs, binName: 'b', trackIndex: -1, addTrack: true, rangeStartFrame: 25, rangeEndFrame: 90 });
  assert.equal(r.ok, true, r.error); assert.deepEqual([r.result.track, r.result.added], ['V4', 1]);
  const h2 = host({}); h2.video[2].clips.push({ start: { ticks: String(1 * T) }, end: { ticks: String(2 * T) } }); h2.video[2].clips.numItems = 1;
  const r2 = h2.call('placeOverlays', { expected: exp, files: pngs, binName: 'b', trackIndex: -1, addTrack: false, rangeStartFrame: 25, rangeEndFrame: 90 });
  assert.equal(r2.ok, false); assert.match(r2.error, /En üst video kanalı/);
});
