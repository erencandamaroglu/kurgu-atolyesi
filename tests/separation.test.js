'use strict';
// Voice / music separation: service flow (engine mocked) and Premiere placement (host mocked).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('node:vm');
const Service = require('../extension/service');
const wav = require('../extension/core/wav');

const expected = { sequenceID: 'seq1', sequenceName: 'Müzikli video', startFrame: 50, endFrame: 100, fps: 25, duration: 2, appVersion: '26.5.3', key: 'k' };
const tone = (rate, seconds, f) => Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => 0.3 * Math.sin(2 * Math.PI * f * i / rate));

function service() {
  const calls = [];
  const s = new Service(path.resolve(__dirname, '../extension'), async (command, args) => {
    calls.push({ command, args });
    if (command === 'exportMix') fs.writeFileSync(args.outputPath, wav.writeWav16(48000, [tone(48000, 2, 440), tone(48000, 2, 660)]));
    if (command === 'placeStems') return { placed: args.files.map((f, i) => ({ label: f.label, track: 'A' + (5 + i) })), inBinOnly: 0, added: 0, muted: ['A1'], note: '', bin: args.binName };
    return true;
  }, () => {});
  s.cache = fs.mkdtempSync(path.join(os.tmpdir(), 'ka-sep-test-')); s.legacyCache = null;
  s.findStereoPreset = () => 'C:/preset.epr';
  s.runProcess = async (exe, args) => {
    calls.push({ command: 'engine', exe, args });
    const get = name => args.find(a => a.startsWith('--' + name + '=')).split('=').slice(1).join('=');
    const input = wav.readWav(fs.readFileSync(get('input-wav')));
    calls.push({ command: 'engine-input', sampleRate: input.sampleRate, channels: input.channels.length, seconds: input.channels[0].length / input.sampleRate });
    fs.writeFileSync(get('output-vocals-wav'), wav.writeWav16(44100, [tone(44100, 2, 440), tone(44100, 2, 440)]));
    fs.writeFileSync(get('output-accompaniment-wav'), wav.writeWav16(44100, [tone(44100, 2, 660), tone(44100, 2, 660)]));
    return { stdout: '', stderr: '' };
  };
  return { s, calls, cleanup: () => fs.rmSync(s.cache, { recursive: true, force: true }) };
}

test('the three bundled models are present and ready', () => {
  const rt = new Service(path.resolve(__dirname, '../extension'), async () => true, () => {}).separationRuntime();
  assert.deepEqual(rt.ready, { vocft: true, insthq4: true, spleeter: true });
});

test('separation exports the chosen tracks, feeds the engine 44.1 kHz stereo and places both stems', async () => {
  const f = service();
  try {
    const result = await f.s.separate(expected, [0, 2], 'vocft', { voice: true, music: true }, { muteSources: true, addTracks: true });
    const exp = f.calls.find(c => c.command === 'exportMix'); assert.deepEqual(exp.args.trackIndexes, [0, 2]);
    const engine = f.calls.find(c => c.command === 'engine');
    assert.match(engine.exe, /sherpa-onnx-offline-source-separation\.exe$/);
    assert.ok(engine.args.some(a => /^--uvr-model=.*UVR-MDX-NET-Voc_FT\.onnx$/.test(a)));
    const input = f.calls.find(c => c.command === 'engine-input');
    assert.deepEqual([input.sampleRate, input.channels], [44100, 2]); assert.ok(Math.abs(input.seconds - 2) < 0.01);
    const place = f.calls.find(c => c.command === 'placeStems');
    assert.deepEqual(place.args.files.map(x => x.label), ['Müzikli video · Ses (Voc_FT)', 'Müzikli video · Müzik (Voc_FT)']);
    assert.deepEqual([place.args.muteSources, place.args.addTracks, place.args.sourceIndexes], [true, true, [0, 2]]);
    assert.deepEqual(result.placed.map(p => p.track), ['A5', 'A6']);
  } finally { f.cleanup(); }
});

test('spleeter gets its two model files; a single chosen output is the only one placed', async () => {
  const f = service();
  try {
    await f.s.separate(expected, [1], 'spleeter', { voice: false, music: true }, {});
    const engine = f.calls.find(c => c.command === 'engine');
    assert.ok(engine.args.some(a => /^--spleeter-vocals=.*spleeter-vocals\.onnx$/.test(a)) && engine.args.some(a => /^--spleeter-accompaniment=.*spleeter-accompaniment\.onnx$/.test(a)));
    assert.deepEqual(f.calls.find(c => c.command === 'placeStems').args.files.map(x => x.label), ['Müzikli video · Müzik (Spleeter 2 parça)']);
  } finally { f.cleanup(); }
});

test('nothing runs without an output, a track or a known model', async () => {
  const f = service();
  try {
    await assert.rejects(() => f.s.separate(expected, [0], 'vocft', { voice: false, music: false }, {}), /En az bir çıktı/);
    await assert.rejects(() => f.s.separate(expected, [], 'vocft', { voice: true, music: true }, {}), /ses izi seç/);
    await assert.rejects(() => f.s.separate(expected, [0], 'nope', { voice: true, music: true }, {}), /model/);
    assert.equal(f.calls.length, 0);
  } finally { f.cleanup(); }
});

// ---------------- host ----------------
const code = fs.readFileSync(path.join(__dirname, '..', 'extension/host/premiere.jsx'), 'utf8');
const T = 254016000000;
function host(opts) {
  function Time(s) { this.seconds = s; }
  Object.defineProperty(Time.prototype, 'ticks', { get() { return String(Math.round(this.seconds * T)); } });
  const clip = (s, e) => ({ start: new Time(s), end: new Time(e) });
  const placed = [];
  const track = (name, clips, locked) => { clips.numItems = clips.length; let muted = false; return { name, clips, isLocked: () => !!locked, isMuted: () => muted, setMute(v) { muted = !!v; }, overwriteClip(item, at) { placed.push({ track: name, item: item.name, at }); clips.push(clip(at, at + 2)); clips.numItems = clips.length; return true; } }; };
  const audio = [track('Mikrofon', [clip(0, 10)]), track('Müzik', [clip(0, 10)]), track('Boş', []), track('Kilitli', [], true), track('Sonda', [clip(8, 10)])];
  audio.numTracks = audio.length;
  const video = [track('V1', [clip(0, 10)])]; video.numTracks = 1;
  const seq = { sequenceID: 'seq1', name: 'Müzikli video', timebase: String(T / 25), audioTracks: audio, videoTracks: video };
  const sequences = [seq]; sequences.numSequences = 1;
  const children = []; children.numItems = 0;
  const qeSeq = { name: 'Müzikli video', addTracks(nv, vi, na) { if (opts.addTracksBreaks) { const extra = track('V2', []); video.push(extra); video.numTracks = video.length; return true; } for (let i = 0; i < na; i++) audio.push(track('Yeni ' + (i + 1), [])); audio.numTracks = audio.length; return true; } };
  let undone = 0;
  function File(p) { this.fsName = p; this.exists = true; this.parent = { exists: true }; }
  const context = vm.createContext({ $: {}, File, qe: { project: { getActiveSequence: () => qeSeq, undo() { undone++; video.pop(); video.numTracks = video.length; return true; } } }, app: { version: '26.5.3', enableQE() {}, project: { activeSequence: seq, sequences, openSequence() {}, rootItem: { createBin: name => ({ name, children }) }, importFiles(paths) { paths.forEach(p => { children.push({ name: path.basename(p), getMediaPath: () => p }); }); children.numItems = children.length; return true; } } } });
  vm.runInContext(code, context);
  const call = args => JSON.parse(context.$._KA.dispatch({ command: 'placeStems', args }));
  return { call, placed, audio, video, undone: () => undone };
}
const files = [{ path: 'C:/jobs/ses.wav', label: 'Ses' }, { path: 'C:/jobs/muzik.wav', label: 'Müzik' }];
const exp = { sequenceID: 'seq1', startFrame: 25, endFrame: 175, fps: 25 }; // 1 s .. 7 s

test('stems go on audio tracks that are empty over the range; busy and locked tracks are skipped', () => {
  const h = host({});
  const r = h.call({ expected: exp, files, binName: 'Atölye Ses Ayırma', addTracks: true, muteSources: true, sourceIndexes: [0] });
  assert.equal(r.ok, true, r.error);
  // A3 is empty; A5 only has a clip at 8–10 s, outside 1–7 s, so it counts as free
  assert.deepEqual(r.result.placed, [{ label: 'Ses', track: 'A3' }, { label: 'Müzik', track: 'A5' }]);
  assert.deepEqual(h.placed.map(p => p.at), [1, 1]);
  assert.equal(r.result.added, 0); assert.deepEqual(r.result.muted, ['A1']); assert.equal(h.audio[0].isMuted(), true);
});

test('missing tracks are added; a track call that does something unexpected is undone and files stay in the bin', () => {
  const h = host({});
  h.audio[4].clips.push({ start: { ticks: String(2 * T) }, end: { ticks: String(3 * T) } }); h.audio[4].clips.numItems = 2; // A5 now busy
  const r = h.call({ expected: exp, files, binName: 'Atölye Ses Ayırma', addTracks: true, muteSources: false, sourceIndexes: [0] });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.result.added, 1); assert.deepEqual(r.result.placed.map(p => p.track), ['A3', 'A6']);
  const bad = host({ addTracksBreaks: true });
  bad.audio[4].clips.push({ start: { ticks: String(2 * T) }, end: { ticks: String(3 * T) } }); bad.audio[4].clips.numItems = 2;
  const r2 = bad.call({ expected: exp, files, binName: 'Atölye Ses Ayırma', addTracks: true, muteSources: true, sourceIndexes: [0] });
  assert.equal(r2.ok, true, r2.error);
  assert.equal(bad.undone(), 1); assert.equal(bad.video.length, 1, 'stray video track removed');
  assert.deepEqual(r2.result.placed.map(p => p.track), ['A3']); assert.equal(r2.result.inBinOnly, 1); assert.match(r2.result.note, /eklenemedi/);
});
