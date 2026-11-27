'use strict';
// "Kanal" target: process a whole track (first clip to last clip) without In/Out.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'extension/host/premiere.jsx'), 'utf8');
const T = 254016000000;

function fixture() {
  function Time(s) { this.seconds = s || 0; }
  Object.defineProperty(Time.prototype, 'ticks', { get() { return String(Math.round(this.seconds * T)); } });
  const clip = (id, s, e, media, extra) => Object.assign({ nodeId: id, name: id, start: new Time(s), end: new Time(e), inPoint: new Time(0), outPoint: new Time(e - s), projectItem: { getMediaPath: () => media }, getSpeed: () => 1, isSpeedReversed: () => false, disabled: false }, extra || {});
  const list = items => { items.numItems = items.length; return items; };
  const track = (name, clips) => ({ name, clips: list(clips), isLocked: () => false, isMuted: () => false });
  const tracks = items => { items.numTracks = items.length; return items; };
  const seq = {
    sequenceID: 'seq1', name: 'Kanal testi', timebase: String(T / 25), end: String(T * 40),
    videoTracks: tracks([track('Kamera', [clip('v1', 10, 15, 'C:/konusma.mp4'), clip('v2', 20, 30, 'C:/konusma.mp4')]), track('Boş', []), track('Grafik', [clip('g', 0, 2, 'C:/logo.png', { disabled: true })])]),
    audioTracks: tracks([track('Müzik', [clip('m', 0, 40, 'C:/muzik.mp3')]), track('Mikrofon', [clip('a1', 10, 15, 'C:/konusma.mp4'), clip('a2', 20, 30, 'C:/konusma.mp4')])]),
    getSelection: () => [], getInPointAsTime: () => new Time(-1), getOutPointAsTime: () => new Time(-1)
  };
  const context = vm.createContext({ $: {}, app: { version: '26.5.3', project: { activeSequence: seq, path: '' } }, Time, File: function () {} });
  vm.runInContext(code, context);
  return { seq, request: (command, args) => JSON.parse(context.$._KA.dispatch({ command, args })) };
}

test('only tracks with enabled clips are offered, with their span', () => {
  const r = fixture().request('filledTracks', {});
  assert.equal(r.ok, true);
  assert.deepEqual(r.result.tracks.map(t => t.label), ['V1', 'A1', 'A2']);
  const a2 = r.result.tracks.find(t => t.label === 'A2');
  assert.deepEqual([a2.name, a2.clips, a2.start, a2.end], ['Mikrofon', 2, 10, 30]);
});

test('an audio track runs from its first clip to its last clip and is the suggested speech track', () => {
  const r = fixture().request('snapshot', { mode: 'track', track: { type: 'audio', index: 1 } });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual([r.result.startFrame, r.result.endFrame, r.result.duration], [250, 750, 20]);
  assert.equal(r.result.recommendedTrack, 1);
  assert.match(r.result.label, /^A2 kanalı/);
  assert.deepEqual(r.result.track, { type: 'audio', index: 1 });
});

test('a video track suggests the audio track that carries the same recording, not the music', () => {
  const r = fixture().request('snapshot', { mode: 'track', track: { type: 'video', index: 0 } });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual([r.result.startFrame, r.result.endFrame], [250, 750]);
  assert.equal(r.result.recommendedTrack, 1);
});

test('empty, disabled-only or missing tracks give a clear message', () => {
  const f = fixture();
  assert.match(f.request('snapshot', { mode: 'track', track: { type: 'video', index: 1 } }).error, /V2 kanalında klip yok/);
  assert.match(f.request('snapshot', { mode: 'track', track: { type: 'video', index: 2 } }).error, /V3 kanalında klip yok/);
  assert.match(f.request('snapshot', { mode: 'track', track: { type: 'audio', index: 9 } }).error, /A10 kanalı bu sekansta yok/);
  assert.match(f.request('snapshot', { mode: 'track', track: null }).error, /kanalı seç/);
});

test('a track analysis is invalidated when that track changes', () => {
  const f = fixture();
  const expected = f.request('snapshot', { mode: 'track', track: { type: 'audio', index: 1 } }).result;
  assert.equal(f.request('validate', { expected }).ok, true);
  f.seq.audioTracks[1].clips[1].end = new (f.seq.audioTracks[1].clips[1].end.constructor)(33);
  assert.match(f.request('validate', { expected }).error, /değişti/);
});
