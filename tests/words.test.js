'use strict';
// Word-level timing: splitting, merging and line formatting must follow the spoken word times.
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTranscript, formatCaptions, splitCaption, mergeCaptions } = require('../extension/core/captions');

// Real token times from a Turkish recording (ms), as grouped by the service.
const line = JSON.stringify({ start: 0, end: 6000, text: 'Nazlanacak hiç kimsen olmayınca anlatamadıklarını yüreğine hapsedersin', words: [
  { text: 'Nazlanacak', start: 0, end: 980 }, { text: 'hiç', start: 980, end: 1260 }, { text: 'kimsen', start: 1370, end: 1970 },
  { text: 'olmayınca', start: 1970, end: 3000 }, { text: 'anlatamadıklarını', start: 3330, end: 4500 }, { text: 'yüreğine', start: 4600, end: 5100 },
  { text: 'hapsedersin', start: 5150, end: 5900 }] });

test('transcript keeps word times shifted to the sequence position', () => {
  const [cue] = parseTranscript(line, 10, 30);
  assert.equal(cue.words.length, 7);
  assert.equal(cue.words[4].text, 'anlatamadıklarını');
  assert.equal(cue.words[4].start, 13.33);
});

test('split at a word boundary uses that word start, not the text length', () => {
  const [cue] = parseTranscript(line, 0, 30);
  const position = cue.text.indexOf('anlatamadıklarını');
  const [a, b] = splitCaption(cue, position);
  assert.equal(a.text, 'Nazlanacak hiç kimsen olmayınca');
  assert.equal(a.end, 3.33); assert.equal(b.start, 3.33);
  assert.equal(a.words.length, 4); assert.equal(b.words.length, 3);
  // Splitting the second part again still uses real times.
  const [, c] = splitCaption(b, b.text.indexOf('hapsedersin'));
  assert.equal(c.start, 5.15);
});

test('caret right after a word (before the space) splits at the next word', () => {
  const [cue] = parseTranscript(line, 0, 30);
  const [a, b] = splitCaption(cue, cue.text.indexOf(' anlatamadıklarını'));
  assert.equal(a.end, 3.33); assert.equal(b.text.startsWith('anlatamadıklarını'), true);
});

test('merge joins word lists so a later split is still exact', () => {
  const [cue] = parseTranscript(line, 0, 30);
  const [a, b] = splitCaption(cue, cue.text.indexOf('anlatamadıklarını'));
  const merged = mergeCaptions(a, b);
  assert.equal(merged.text, cue.text); assert.equal(merged.end, cue.end); assert.equal(merged.words.length, 7);
  const [, again] = splitCaption(merged, merged.text.indexOf('yüreğine'));
  assert.equal(again.start, 4.6);
});

test('a spelling fix keeps word times; adding or removing words falls back to the estimate', () => {
  const [cue] = parseTranscript(line, 0, 30);
  const fixed = Object.assign({}, cue, { text: cue.text.replace('kimsen', 'kimsen,') });
  assert.equal(splitCaption(fixed, fixed.text.indexOf('anlatamadıklarını'))[1].start, 3.33);
  const changed = Object.assign({}, cue, { text: 'Nazlanacak kimsen olmayınca anlatamadıklarını yüreğine hapsedersin' });
  const [a, b] = splitCaption(changed, changed.text.indexOf('anlatamadıklarını'));
  assert.equal(a.words, undefined); assert.equal(b.words, undefined);
  assert.notEqual(b.start, 3.33);
});

test('line-length formatting breaks blocks at spoken word times', () => {
  const cues = formatCaptions(parseTranscript(line, 0, 30), 18);
  assert.ok(cues.length > 1);
  for (let i = 1; i < cues.length; i++) {
    assert.equal(cues[i].start, cues[i].words[0].start, 'block ' + i + ' starts on its first word');
    assert.equal(cues[i - 1].end, cues[i].start);
  }
  assert.equal(cues[0].start, 0); assert.equal(cues[cues.length - 1].end, 6);
});

test('transcripts without word times behave as before', () => {
  const [cue] = parseTranscript(JSON.stringify({ start: 0, end: 4000, text: 'Mutluluk nedir biliyor musunuz?' }), 0, 10);
  assert.equal(cue.words, undefined);
  const [a, b] = splitCaption(cue, cue.text.indexOf('biliyor'));
  assert.ok(a.end > 0 && a.end < 4 && b.start === a.end);
});
