'use strict';

function parseTranscript(text, offsetSeconds, durationSeconds) {
  const captions = [];
  String(text).split(/\r?\n/).filter(line => line.trim()).forEach((line, i) => {
    let entry;
    try { entry = JSON.parse(line); } catch (_) { throw new Error('Altyazı motoru bozuk bir sonuç döndürdü (satır ' + (i + 1) + ').'); }
    const start = Number(entry.start) / 1000;
    const end = Number(entry.end) / 1000;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) throw new Error('Altyazı motoru geçersiz zaman döndürdü.');
    const clean = String(entry.text || '').trim();
    if (!clean || start >= durationSeconds) return;
    const caption = { id: 'caption-' + i, start: start + offsetSeconds, end: Math.min(end, durationSeconds) + offsetSeconds, text: clean, hidden: false };
    const words = cleanWords(entry.words, offsetSeconds, durationSeconds, caption);
    if (words && words.length === wordsOf(clean).length) caption.words = words;
    captions.push(caption);
  });
  captions.sort((a, b) => a.start - b.start);
  // Whisper cues can overlap slightly; keep each cue inside the next boundary.
  for (let i = 0; i < captions.length - 1; i++) captions[i].end = Math.min(captions[i].end, captions[i + 1].start);
  return captions.filter(c => c.end - c.start >= 0.01);
}

function wordsOf(text) { return String(text).trim().split(/\s+/).filter(Boolean); }

// Engine word times are kept only when usable: inside the cue and non-decreasing.
function cleanWords(list, offsetSeconds, durationSeconds, caption) {
  if (!Array.isArray(list) || !list.length) return null;
  const words = [];
  let last = caption.start;
  for (const w of list) {
    const text = String(w.text || '').trim();
    let start = Number(w.start) / 1000 + offsetSeconds, end = Number(w.end) / 1000 + offsetSeconds;
    if (!text || !Number.isFinite(start) || !Number.isFinite(end)) return null;
    start = Math.min(Math.max(start, last, caption.start), caption.end);
    end = Math.min(Math.max(end, start), caption.end, durationSeconds + offsetSeconds);
    words.push({ text, start, end });
    last = start;
  }
  return words;
}

// Time at a caret position. Uses the spoken word times while the text keeps the same word count as
// when it was transcribed (spelling fixes keep them); otherwise falls back to the text-length estimate.
function timeAt(caption, left) {
  const leftWords = wordsOf(left), allWords = wordsOf(caption.text);
  const usable = Array.isArray(caption.words) && caption.words.length === allWords.length;
  if (!usable) return { time: caption.start + (caption.end - caption.start) * left.trim().length / Math.max(1, caption.text.replace(/\s+/g, ' ').trim().length), index: -1, exact: false };
  const k = leftWords.length;
  const insideWord = k > 0 && /\S$/.test(left) && leftWords[k - 1] !== allWords[k - 1];
  if (insideWord) {
    const w = caption.words[k - 1], part = leftWords[k - 1].length / Math.max(1, allWords[k - 1].length);
    return { time: w.start + (w.end - w.start) * part, index: -1, exact: false };
  }
  const raw = k < caption.words.length ? caption.words[k].start : caption.end;
  return { time: Math.min(Math.max(raw, caption.start), caption.end), index: k, exact: true };
}

function wrap(text, maxChars) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let line = '';
  words.forEach(word => {
    if (line && line.length + 1 + word.length > maxChars) { lines.push(line); line = word; }
    else line += (line ? ' ' : '') + word;
  });
  if (line) lines.push(line);
  return lines.join('\n');
}

// --- Meaning-aware layout ("Otomatik"): blocks of one or two lines that end where the speech and the
// sentence naturally pause, never leaving a Turkish function word cut off from the word it belongs to.
const AUTO_LINE = 40, AUTO_MAX_SECONDS = 6.5;
// A line should not END with these (they lead into the next word).
const LEADS = new Set(['ve', 'veya', 'ya', 'yahut', 'ile', 'ama', 'fakat', 'ancak', 'lakin', 'çünkü', 'eğer', 'hem', 'ne', 'bir', 'bu', 'şu', 'o', 'her', 'hiç', 'çok', 'en', 'daha', 'pek', 'bazı', 'tüm', 'bütün', 'birçok', 'hiçbir', 'şöyle', 'böyle', 'öyle', 'sanki', 'yani', 'mesela', 'hatta', 'ki', 'diye', 'gayet', 'artık', 'bile', 'dahi', 'aynı', 'başka', 'diğer', 'öteki', 'öbür', 'kendi', 'ilk', 'son', 'tek', 'bazen', 'hep', 'hiçbir', 'asla', 'sadece', 'yalnızca', 'hâlâ', 'hala', 'zaten', 'biraz', 'gerçekten', 'kesinlikle', 'tam', 'iki', 'üç', 'dört', 'beş', 'on', 'yüz', 'bin', 'the', 'a', 'an', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'with', 'for']);
// A line should not START with these (they lean on the previous word).
const LEANS = new Set(['de', 'da', 'mi', 'mı', 'mu', 'mü', 'misin', 'mısın', 'musun', 'müsün', 'miyim', 'mıyım', 'muyum', 'müyüm', 'miyiz', 'mıyız', 'muyuz', 'müyüz', 'misiniz', 'mısınız', 'musunuz', 'müsünüz', 'midir', 'mıdır', 'mudur', 'müdür', 'gibi', 'kadar', 'için', 'değil', 'değilim', 'değiliz', 'diye', 'bile', 'dahi', 'olarak', 'ki']);

const CLAUSE_END = /(?:[ys]?[ae]|[ıiuü]?)(?:sa|se)$|ken$|[ıiuü]nca$|[ıiuü]nce$|d[ıiuü]k[çc][ae]$|t[ıiuü]k[çc][ae]$|[ae]r[ae]k$|[ıiuü]p$|m[ae]d[ae]n$|[dt][ıiuü][ğg][ıiuü]nd[ae]$/;

function bare(word) { return String(word).toLocaleLowerCase('tr-TR').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); }

// Cost of ending a line/block after words[i] (lower is better). gap = silence before words[i + 1] in seconds.
function breakCost(words, i, gaps) {
  if (i >= words.length - 1) return 0;
  const word = words[i], next = words[i + 1];
  let cost = 3;
  if (/[.!?…]["'”’)]*$/.test(word)) cost -= 4;
  else if (/[,;:]["'”’)]*$/.test(word)) cost -= 2.2;
  else if (/[-–—]$/.test(word)) cost -= 1;
  const gap = gaps ? gaps[i] : 0;
  if (gap > 0) cost -= Math.min(3, gap * 5);
  const punctuated = /[.,;:!?…]["'”’)]*$/.test(word);
  if (!punctuated && (LEADS.has(bare(word)) || /^\d+$/.test(bare(word)))) cost += 5;
  // Turkish clause endings (converbs / conditionals): a natural place to break.
  if (!punctuated && bare(word).length > 4 && CLAUSE_END.test(bare(word))) cost -= 1.3;
  if (LEANS.has(bare(next))) cost += 5;
  if (/^[a-zçğıöşü]/.test(next) && !punctuated && gap < 0.25) cost += 0.6; // mid-phrase
  return cost;
}

function lineLength(words, a, b) { let n = 0; for (let i = a; i < b; i++) n += words[i].length + (i > a ? 1 : 0); return n; }

// Best way to show words[a..b) as one line or two balanced lines within maxChars; null if impossible.
function shapeBlock(words, a, b, maxChars, gaps) {
  const total = lineLength(words, a, b);
  if (total <= maxChars) return { split: -1, cost: 0, total };
  let best = null;
  for (let k = a + 1; k < b; k++) {
    const l1 = lineLength(words, a, k), l2 = lineLength(words, k, b);
    if (l1 > maxChars || l2 > maxChars) continue;
    const cost = 1.2 + breakCost(words, k - 1, gaps) * 0.6 + Math.abs(l1 - l2) / maxChars * 2;
    if (!best || cost < best.cost) best = { split: k, cost, total };
  }
  return best;
}

// Dynamic programming over one transcript segment: cheapest sequence of blocks.
function layoutSemantic(words, times, maxChars) {
  const n = words.length, gaps = times ? words.map((_, i) => i < n - 1 ? Math.max(0, times[i + 1].start - times[i].end) : 0) : null;
  const best = new Array(n + 1).fill(Infinity), from = new Array(n + 1).fill(-1), shapes = new Array(n + 1);
  best[0] = 0;
  for (let b = 1; b <= n; b++) {
    for (let a = b - 1; a >= 0; a--) {
      if (lineLength(words, a, b) > maxChars * 2 + 1) break;
      const shape = shapeBlock(words, a, b, maxChars, gaps);
      if (!shape) continue;
      let cost = best[a] + 2 + shape.cost + breakCost(words, b - 1, gaps);
      if (times) {
        const seconds = times[b - 1].end - times[a].start;
        if (seconds > AUTO_MAX_SECONDS && b - a > 1) continue;
        if (seconds < 0.8 && b < n) cost += 1.5;
      }
      if (shape.total < 10 && b < n && b - a < 3) cost += 1.5;
      if (cost < best[b]) { best[b] = cost; from[b] = a; shapes[b] = shape; }
    }
    if (best[b] === Infinity) { best[b] = best[b - 1] + 10; from[b] = b - 1; shapes[b] = { split: -1 }; } // a single word longer than two lines
  }
  const blocks = [];
  for (let b = n; b > 0; b = from[b]) blocks.unshift({ a: from[b], b, split: shapes[b].split });
  return blocks;
}

// Old behaviour for a fixed length: fill up to two lines greedily.
function layoutGreedy(words, maxChars) {
  const blocks = [];
  let a = 0;
  for (let i = 1; i <= words.length; i++) {
    if (i === words.length || wrap(words.slice(a, i + 1).join(' '), maxChars).split('\n').length > 2) { blocks.push({ a, b: i, split: null }); a = i; }
  }
  return blocks.filter(x => x.b > x.a);
}

function formatCaptions(captions, maxChars) {
  const auto = maxChars === 'auto';
  if (!auto && (!Number.isInteger(maxChars) || maxChars < 12 || maxChars > 80)) throw new Error('Satır uzunluğu 12–80 karakter olmalı.');
  const limit = auto ? AUTO_LINE : maxChars, output = [];
  captions.forEach(c => {
    const words = wordsOf(c.text);
    if (!words.length) return;
    const timed = Array.isArray(c.words) && c.words.length === words.length;
    const blocks = auto ? layoutSemantic(words, timed ? c.words : null, limit) : layoutGreedy(words, limit);
    const total = words.join(' ').length;
    let cursor = c.start;
    blocks.forEach((block, i) => {
      const text = block.split === null ? wrap(words.slice(block.a, block.b).join(' '), limit)
        : block.split > 0 ? words.slice(block.a, block.split).join(' ') + '\n' + words.slice(block.split, block.b).join(' ')
        : words.slice(block.a, block.b).join(' ');
      let end;
      if (i === blocks.length - 1) end = c.end;
      else if (timed) end = c.words[block.b].start;
      else end = c.start + (c.end - c.start) * words.slice(0, block.b).join(' ').length / total;
      const piece = Object.assign({}, c, { id: c.id + '-' + i, start: cursor, end, text });
      if (timed) piece.words = c.words.slice(block.a, block.b); else delete piece.words;
      output.push(piece);
      cursor = end;
    });
  });
  return output;
}

function srtTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) throw new Error('Altyazı zamanı geçersiz.');
  const t = Math.round(seconds * 1000);
  const pad = (v, n) => String(v).padStart(n, '0');
  return pad(Math.floor(t / 3600000), 2) + ':' + pad(Math.floor(t / 60000) % 60, 2) + ':' + pad(Math.floor(t / 1000) % 60, 2) + ',' + pad(t % 1000, 3);
}

function toSrt(captions) {
  let lastEnd = -1;
  return captions.filter(c => !c.hidden && c.text.trim()).map((c, i) => {
    if (!Number.isFinite(c.start) || !Number.isFinite(c.end) || c.start < 0 || c.end <= c.start || c.start < lastEnd - 0.001) throw new Error('Altyazı zamanları çakışıyor veya geçersiz.');
    lastEnd = c.end;
    const startMs = Math.round(c.start * 1000), endMs = Math.round(c.end * 1000);
    if (endMs <= startMs) throw new Error('Altyazı süresi bir milisaniyeden kısa.');
    return (i + 1) + '\n' + srtTime(c.start) + ' --> ' + srtTime(c.end) + '\n' + c.text.trim().replace(/-->/g, '→') + '\n';
  }).join('\n');
}

function splitCaption(caption, position) {
  const rawLeft = caption.text.slice(0, position), left = rawLeft.trim(), right = caption.text.slice(position).trim();
  if (!left || !right) throw new Error('Bölmek için metnin ortasına imleci yerleştir.');
  const at = timeAt(caption, rawLeft), time = at.time;
  if (time - caption.start < 0.04 || caption.end - time < 0.04) throw new Error('Bu altyazı bölmek için çok kısa.');
  const a = Object.assign({}, caption, { id: caption.id + 'a', text: left, end: time }), b = Object.assign({}, caption, { id: caption.id + 'b', text: right, start: time });
  if (at.exact) { a.words = caption.words.slice(0, at.index); b.words = caption.words.slice(at.index); } else { delete a.words; delete b.words; }
  return [a, b];
}

function mergeCaptions(first, second) {
  const merged = Object.assign({}, first, { text: first.text + ' ' + second.text, end: second.end });
  const ok = c => Array.isArray(c.words) && c.words.length === wordsOf(c.text).length;
  if (ok(first) && ok(second)) merged.words = first.words.concat(second.words); else delete merged.words;
  return merged;
}

module.exports = { parseTranscript, formatCaptions, layoutSemantic, breakCost, toSrt, srtTime, splitCaption, mergeCaptions, timeAt, wordsOf, LEADS, bare };
