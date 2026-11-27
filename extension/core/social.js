'use strict';
// Word-by-word ("social media") captions: splits the caption words into short on-screen groups and
// gives every word a frame-exact time slot, so the spoken word can be highlighted as it is said.
const { wordsOf, LEADS, bare } = require('./captions');

const PAUSE_BREAK = 0.4;   // a pause longer than this starts a new group
const LINGER = 0.3;        // a group stays this long after its last word…
const BRIDGE = 0.6;        // …or until the next group when that comes within this time

// Spoken times of every word of a caption. Uses engine word times while the text keeps the same word
// count as transcribed; otherwise the caption time is shared out by word length.
function timedWords(caption) {
  const texts = wordsOf(caption.text.replace(/\n/g, ' '));
  if (!texts.length) return [];
  if (Array.isArray(caption.words) && caption.words.length === texts.length) {
    return texts.map((text, i) => ({ text, start: caption.words[i].start, end: caption.words[i].end }));
  }
  const total = texts.reduce((n, w) => n + w.length + 1, 0), span = caption.end - caption.start;
  let at = caption.start;
  return texts.map(text => { const d = span * (text.length + 1) / total, w = { text, start: at, end: at + d }; at += d; return w; });
}

// How a word is shown: optional upper case (Turkish rules: i → İ) and without the punctuation around it.
function displayWord(text, options) {
  let t = String(text);
  if (options.stripPunctuation) t = t.replace(/^[\s"“”‘’'«»(\[{¿¡-]+|[\s"“”‘’'«»)\]}.,;:!?…-]+$/gu, '');
  if (options.upper) t = t.toLocaleUpperCase('tr-TR');
  return t;
}

// options: maxWords, fits(texts) → bool (does the group fit the frame), upper, stripPunctuation
function socialGroups(captions, options) {
  const maxWords = Math.max(1, Math.min(8, Number(options.maxWords) || 3));
  const fits = options.fits || (texts => texts.join(' ').length <= 24);
  const groups = [];
  for (const caption of captions) {
    if (caption.hidden) continue;
    let current = [];
    const flush = () => { if (current.length) groups.push(current); current = []; };
    const words = timedWords(caption).map(w => Object.assign(w, { show: displayWord(w.text, options) })).filter(w => w.show);
    words.forEach((word, i) => {
      const prev = current[current.length - 1];
      if (prev) {
        const sentence = /[.!?…]["”’»)]*$/.test(prev.text), clause = /[,;:]["”’»)]*$/.test(prev.text);
        if (current.length >= maxWords || sentence || clause || word.start - prev.end > PAUSE_BREAK || !fits(current.map(w => w.show).concat(word.show))) {
          // A group should not end on a word that leads into the next one ("ve", "bir", "çok"…).
          if (current.length > 1 && !sentence && !clause && LEADS.has(bare(prev.text))) { current.pop(); flush(); current.push(prev); }
          else flush();
        }
      }
      current.push(word);
      if (i === words.length - 1) flush();
    });
  }
  return groups;
}

// Frame-exact plan. Each state shows one group with one active word.
// range: { startFrame, endFrame, fps }
function socialPlan(captions, options, range) {
  const fps = Number(range.fps);
  if (!(fps > 0)) throw new Error('Sekans kare hızı bilinmiyor.');
  const lo = Math.round(range.startFrame), hi = Math.round(range.endFrame);
  const frame = s => Math.min(hi, Math.max(lo, Math.round(s * fps)));
  const groups = socialGroups(captions, options), states = [];
  let floor = lo;
  groups.forEach((group, g) => {
    const next = groups[g + 1];
    const last = group[group.length - 1];
    let endTime = last.end + LINGER;
    if (next && next[0].start - last.end <= BRIDGE) endTime = next[0].start;
    if (next) endTime = Math.min(endTime, next[0].start);
    let groupEnd = frame(endTime);
    const starts = [];
    group.forEach((word, k) => { starts.push(Math.max(frame(word.start), k ? starts[k - 1] + 1 : floor)); });
    groupEnd = Math.max(groupEnd, starts[starts.length - 1] + 1);
    if (starts[0] >= hi) return;
    group.forEach((word, k) => {
      const start = starts[k], end = Math.min(k + 1 < group.length ? starts[k + 1] : groupEnd, hi);
      if (end > start) states.push({ group: g, active: k, words: group.map(w => w.show), startFrame: start, endFrame: end });
    });
    floor = Math.min(groupEnd, hi);
  });
  return { groups: groups.length, states };
}

// Short groups as plain caption cues (for a Premiere caption track the user can restyle).
function socialCues(captions, options, range) {
  const plan = socialPlan(captions, options, range), cues = [];
  plan.states.forEach(s => {
    const last = cues[cues.length - 1];
    if (last && last.group === s.group) last.endFrame = s.endFrame;
    else cues.push({ group: s.group, text: s.words.join(' '), startFrame: s.startFrame, endFrame: s.endFrame });
  });
  return cues.map((c, i) => ({ id: 'social-' + i, start: c.startFrame / range.fps, end: c.endFrame / range.fps, text: c.text, hidden: false }));
}

module.exports = { timedWords, displayWord, socialGroups, socialPlan, socialCues };
