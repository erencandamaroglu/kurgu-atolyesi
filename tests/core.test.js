'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { energy, combine, detectSilence, keptRanges } = require('../extension/core/audio');
const { parseTranscript, formatCaptions, toSrt, splitCaption } = require('../extension/core/captions');
const { cutTimeline, parseXml } = require('../extension/core/timeline');

function wav(intervals, sampleRate = 16000, stereo = false) {
  const channels = stereo ? 2 : 1, length = Math.round(intervals.reduce((sum, s) => sum + s[0], 0) * sampleRate);
  const b = Buffer.alloc(44 + length * channels * 2);
  b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(channels, 22); b.writeUInt32LE(sampleRate, 24); b.writeUInt32LE(sampleRate * channels * 2, 28); b.writeUInt16LE(channels * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(length * channels * 2, 40);
  let cursor = 0;
  intervals.forEach(([seconds, amplitude]) => { const n = Math.round(seconds * sampleRate); for (let i = 0; i < n; i++) { const v = Math.round(amplitude * 20000 * Math.sin(2 * Math.PI * 220 * i / sampleRate)); for (let c = 0; c < channels; c++) b.writeInt16LE(c ? -v : v, 44 + ((cursor + i) * channels + c) * 2); } cursor += n; });
  return b;
}
const settings = { minimumMs: 600, beforeMs: 120, afterMs: 180, automatic: false, thresholdDb: -40 };

test('speech edges survive inward frame rounding at 29.97 fps and non-zero range offset', () => {
  const fps = 30000 / 1001, startFrame = 150;
  const stream = energy(wav([[1, 1], [1, 0], [1, 1]]));
  const result = detectSilence(stream, settings, { fps, startFrame, endFrame: startFrame + 90 });
  assert.equal(result.cuts.length, 1);
  const cut = result.cuts[0];
  assert.ok((cut.startFrame - startFrame) / fps >= 1.18 - 1e-6);
  assert.ok((cut.endFrame - startFrame) / fps <= 1.88 + 1e-6);
});
test('entirely silent recording is never offered as an all-destructive cut', () => {
  const result = detectSilence(energy(wav([[3, 0]])), settings, { fps: 25, startFrame: 0, endFrame: 75 });
  assert.equal(result.cuts.length, 0); assert.match(result.warning, /konuşma bulunamadı/);
});
test('speech on either track protects an interval even when the other microphone is silent', () => {
  const mixed = combine([energy(wav([[1, 1], [1, 0], [1, 1]])), energy(wav([[1, 0], [1, 1], [1, 0]]))]);
  assert.equal(detectSilence(mixed, settings, { fps: 25, startFrame: 0, endFrame: 75 }).cuts.length, 0);
});
test('opposite-phase stereo cannot cancel into silence', () => { assert.ok(energy(wav([[1, 1]], 16000, true)).levels.every(level => level > -20)); });
test('cut plan rejects overlap and retains the uncut pieces in sequence frame coordinates', () => {
  assert.deepEqual(keptRanges(100, 200, [{ startFrame: 120, endFrame: 150 }]), [{ start: 100, end: 120 }, { start: 150, end: 200 }]);
  assert.throws(() => keptRanges(100, 200, [{ startFrame: 120, endFrame: 160 }, { startFrame: 150, endFrame: 180 }]));
  assert.throws(() => keptRanges(100, 200, [{ startFrame: 100, endFrame: 200 }]));
});
test('malformed/truncated WAV is rejected before sample access', () => { const broken = wav([[1, 1]]).subarray(0, 100); assert.throws(() => energy(broken), /eksik|bozuk/); });

const xml = '<?xml version="1.0"?><!DOCTYPE xmeml><xmeml version="5"><sequence id="old"><name>Kaynak</name><duration>100</duration><rate><timebase>25</timebase><ntsc>FALSE</ntsc></rate><media><video><track><clipitem id="v"><name>Klip</name><rate><timebase>25</timebase><ntsc>FALSE</ntsc></rate><start>0</start><end>100</end><in>50</in><out>150</out><file id="f"><name>Video</name><pathurl>file://localhost/C:/Video%20%C4%B1.mp4</pathurl><rate><timebase>25</timebase><ntsc>FALSE</ntsc></rate></file><link><linkclipref>a</linkclipref></link></clipitem></track></video><audio><track><clipitem id="a"><rate><timebase>25</timebase><ntsc>FALSE</ntsc></rate><start>0</start><end>100</end><in>50</in><out>150</out><file id="f"/></clipitem></track></audio></media></sequence></xmeml>';
test('timeline crop keeps video/audio synchronous and preserves source in-point and references', () => {
  const result = cutTimeline(xml, { fps: 25, startFrame: 10, endFrame: 90 }, [{ startFrame: 30, endFrame: 50 }], 'KA Test');
  assert.equal(result.frames, 60); assert.equal(result.clips, 4);
  const doc = parseXml(result.xml), clips = Array.from(doc.getElementsByTagName('clipitem'));
  const tag = (n, t) => n.getElementsByTagName(t)[0].textContent;
  assert.deepEqual(clips.map(n => [tag(n, 'start'), tag(n, 'end'), tag(n, 'in'), tag(n, 'out')]), [['0', '20', '60', '80'], ['20', '60', '100', '140'], ['0', '20', '60', '80'], ['20', '60', '100', '140']]);
  assert.ok(clips.every(n => n.getElementsByTagName('pathurl').length === 1));
  assert.ok(clips.every(n => n.getElementsByTagName('link').length === 2));
  assert.equal(doc.getElementsByTagName('sequence')[0].getElementsByTagName('name')[0].textContent, 'KA Test');
});
test('mixed source and sequence frame rates use separate source coordinates', () => {
  const input = xml.replace('<name>Klip</name><rate><timebase>25', '<name>Klip</name><rate><timebase>50').replace('<out>150</out>', '<out>250</out>');
  const result = cutTimeline(input, { fps: 25, startFrame: 10, endFrame: 90 }, [], 'Mixed');
  const clip = parseXml(result.xml).getElementsByTagName('clipitem')[0];
  assert.equal(clip.getElementsByTagName('in')[0].textContent, '70');
  assert.equal(clip.getElementsByTagName('out')[0].textContent, '230');
});
test('unsafe timelines and external entities are rejected instead of partially imported', () => {
  const range = { fps: 25, startFrame: 0, endFrame: 100 };
  assert.throws(() => cutTimeline(xml.replace('<name>Klip</name>', '<name>Klip</name><filter><effect><keyframe/></effect></filter>'), range, [], 'x'), /Anahtar/);
  assert.throws(() => cutTimeline(xml.replace('<track>', '<track><transitionitem/>'), range, [], 'x'), /Geçiş/);
  assert.throws(() => parseXml('<!DOCTYPE xmeml SYSTEM "file:///secret"><xmeml/>'), /Dış kaynak/);
});
test('JSONL timestamps are milliseconds and get timeline range offset exactly once', () => {
  const result = parseTranscript('{"start":500,"end":1200,"text":"İyi günler"}\n{"start":1000,"end":2500,"text":"Türkiye"}\n', 10, 2);
  assert.deepEqual(result.map(c => [c.start, c.end, c.text]), [[10.5, 11, 'İyi günler'], [11, 12, 'Türkiye']]);
  assert.match(toSrt(result), /00:00:10,500 --> 00:00:11,000/);
});
test('formatting bounds cues to two lines and retains Turkish characters and total times', () => {
  const input = [{ id: 'c', start: 1, end: 9, text: 'İstanbul güzel bir şehir. İnsanların ışığı ve özgürlüğü bizim için çok önemli.', hidden: false }];
  const result = formatCaptions(input, 18);
  assert.ok(result.every(c => c.text.split('\n').length <= 2)); assert.equal(result[0].start, 1); assert.equal(result.at(-1).end, 9);
  assert.equal(result.map(c => c.text.replace(/\n/g, ' ')).join(' '), input[0].text);
});
test('hidden captions never change the remaining SRT timing; invalid overlap is blocked', () => {
  const cues = [{ start: 3, end: 4, text: 'gizli', hidden: true }, { start: 5, end: 6, text: 'Görünür', hidden: false }];
  assert.match(toSrt(cues), /00:00:05,000/); assert.doesNotMatch(toSrt(cues), /gizli/);
  assert.throws(() => toSrt([{ start: 1, end: 3, text: 'a' }, { start: 2, end: 4, text: 'b' }]), /çakışıyor/);
});
test('splitting text does not drop characters or create overlapping cues', () => {
  const result = splitCaption({ id: 'x', start: 2, end: 6, text: 'Mutluluk nedir?', hidden: false }, 8);
  assert.equal(result[0].text, 'Mutluluk'); assert.equal(result[1].text, 'nedir?'); assert.equal(result[0].end, result[1].start);
});
module.exports = { wav };
