'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('fs');
const code = fs.readFileSync(require('path').join(__dirname, '..', 'extension/host/premiere.jsx'), 'utf8');
const T = 254016000000;

function fixture() {
  function Time() { this._seconds = 0; }
  Object.defineProperty(Time.prototype, 'seconds', { get() { return this._seconds; }, set(v) { this._seconds = v; } });
  Object.defineProperty(Time.prototype, 'ticks', { get() { return String(Math.round(this._seconds * T)); } });
  function time(s) { const t = new Time(); t.seconds = s; return t; }
  const clip = { mediaType: 'Video', nodeId: 'clip1', name: 'Türkçe video', start: time(10), end: time(15), inPoint: time(20), outPoint: time(25), projectItem: { getMediaPath: () => 'C:/video.mp4' }, getSpeed: () => 1, isSpeedReversed: () => false };
  const audioClip = Object.assign({}, clip, { mediaType: 'Audio', nodeId: 'audio1' });
  function tracks(items) { items.numTracks = items.length; return items; }
  function track(name, clipItems, muted) { clipItems.numItems = clipItems.length; return { name, clips: clipItems, isLocked: () => false, isMuted: () => muted, setMute(v) { muted = !!v; } }; }
  let ip = 11, op = 14;
  const seq = {
    sequenceID: 'sequence1', name: 'Deneme', timebase: String(T / 25), end: String(T * 20),
    videoTracks: tracks([track('V1', [clip], false)]), audioTracks: tracks([track('Mikrofon', [audioClip], true), track('Müzik', [audioClip], false)]),
    getSelection: () => [clip, audioClip], getInPointAsTime: () => time(ip), getOutPointAsTime: () => time(op),
    setInPoint(v) { ip = v; }, setOutPoint(v) { op = v; }, exportAsMediaDirect() { throw new Error('Export failed'); }
  };
  function File(path) { this.fsName = path; this.exists = /\.epr$/.test(path); this.parent = { exists: true }; this.length = 0; }
  const context = vm.createContext({ $: {}, app: { version: '26.5.3', encoder: { ENCODE_IN_TO_OUT: 1 }, project: { activeSequence: seq, path: '' } }, Time, File });
  vm.runInContext(code, context);
  function request(command, args) { return JSON.parse(context.$._KA.dispatch({ command, args })); }
  return { request, seq, clip, time };
}

test('selection scopes the timeline instance, not the entire source or the whole sequence', () => {
  const f = fixture(), result = f.request('snapshot', { mode: 'selection' });
  assert.equal(result.ok, true); assert.equal(result.result.startFrame, 250); assert.equal(result.result.endFrame, 375); assert.equal(result.result.duration, 5);
});
test('In/Out scopes the marked area and does not use the selected clip bounds', () => {
  const f = fixture(), result = f.request('snapshot', { mode: 'inout' });
  assert.equal(result.ok, true); assert.equal(result.result.startFrame, 275); assert.equal(result.result.endFrame, 350);
});
test('empty or multiple clip selection cannot accidentally fall back to whole timeline', () => {
  const f = fixture(); f.seq.getSelection = () => [];
  assert.equal(f.request('snapshot', { mode: 'selection' }).ok, false);
  f.seq.getSelection = () => [f.clip, f.clip];
  assert.equal(f.request('snapshot', { mode: 'selection' }).ok, false);
});
test('changed clip trim invalidates an earlier analysis before applying anything', () => {
  const f = fixture(), expected = f.request('snapshot', { mode: 'selection' }).result;
  f.clip.inPoint = f.time(21);
  const result = f.request('validate', { expected });
  assert.equal(result.ok, false); assert.match(result.error, /değişti/);
});
test('failed native audio export restores In/Out and every track mute state', () => {
  const f = fixture(), expected = f.request('snapshot', { mode: 'selection' }).result;
  const result = f.request('exportAudio', { expected, trackIndex: 0, outputPath: 'C:/cache/audio.wav', presetPath: 'C:/host/preset.epr' });
  assert.equal(result.ok, false);
  assert.equal(f.seq.getInPointAsTime().seconds, 11); assert.equal(f.seq.getOutPointAsTime().seconds, 14);
  assert.equal(f.seq.audioTracks[0].isMuted(), true); assert.equal(f.seq.audioTracks[1].isMuted(), false);
});
test('host error transport preserves quotes, newlines and Turkish characters', () => {
  const f = fixture(); f.seq.getSelection = () => { throw new Error('İşlem "başarısız"\nTekrar dene.'); };
  const result = f.request('snapshot', { mode: 'selection' });
  assert.equal(result.error, 'İşlem "başarısız"\nTekrar dene.');
});
test('host health does not require a selected clip and reports the bridge version', () => {
  const f=fixture(); f.seq.getSelection=()=>[];
  const result=f.request('health',{});
  assert.equal(result.ok,true);assert.equal(result.result.connected,true);assert.equal(result.result.version,'1.1.0');
});
test('selection probe updates when the timeline selection changes without reading all source metadata', () => {
  const f=fixture();const before=f.request('probe',{mode:'selection'}).result.token;
  f.clip.end=f.time(16);
  assert.notEqual(f.request('probe',{mode:'selection'}).result.token,before);
});
test('native media types are case insensitive so a valid selection cannot leave both workflows unavailable', () => {
  const f=fixture();f.clip.mediaType='video';
  assert.equal(f.request('snapshot',{mode:'selection'}).result.label,'Türkçe video');
});
