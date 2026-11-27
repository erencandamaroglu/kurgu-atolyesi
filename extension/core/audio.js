'use strict';

// PCM16 is exported by Premiere itself; the original media is never transcoded.
function wavInfo(buffer) {
  if (buffer.length < 44 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Premiere geçerli bir WAV dosyası üretmedi.');
  }
  let format, data;
  for (let p = 12; p + 8 <= buffer.length;) {
    const kind = buffer.toString('ascii', p, p + 4);
    const size = buffer.readUInt32LE(p + 4);
    if (p + 8 + size > buffer.length) throw new Error('WAV dosyası eksik veya bozuk.');
    if (kind === 'fmt ' && size >= 16) {
      format = { encoding: buffer.readUInt16LE(p + 8), channels: buffer.readUInt16LE(p + 10), sampleRate: buffer.readUInt32LE(p + 12), bits: buffer.readUInt16LE(p + 22) };
    }
    if (kind === 'data') data = { offset: p + 8, bytes: size };
    p += 8 + size + (size % 2);
  }
  if (!format || !data || format.encoding !== 1 || format.bits !== 16 || format.channels < 1 || !format.sampleRate) {
    throw new Error('Analiz için PCM 16-bit WAV gerekli.');
  }
  return Object.assign(format, data);
}

function energy(buffer, windowMs) {
  const info = wavInfo(buffer);
  const samples = Math.floor(info.bytes / (2 * info.channels));
  const step = Math.max(1, Math.round(info.sampleRate * (windowMs || 20) / 1000));
  const levels = [];
  for (let begin = 0; begin < samples; begin += step) {
    const count = Math.min(step, samples - begin);
    let maxRms = 0;
    for (let ch = 0; ch < info.channels; ch++) {
      let sum = 0;
      for (let i = begin; i < begin + count; i++) {
        const value = buffer.readInt16LE(info.offset + (i * info.channels + ch) * 2) / 32768;
        sum += value * value;
      }
      maxRms = Math.max(maxRms, Math.sqrt(sum / count));
    }
    levels.push(20 * Math.log10(Math.max(0.000001, maxRms)));
  }
  return { levels, stepSeconds: step / info.sampleRate, duration: samples / info.sampleRate };
}

function combine(streams) {
  if (!streams.length) throw new Error('En az bir konuşma ses izi seç.');
  const first = streams[0];
  if (streams.some(s => Math.abs(s.stepSeconds - first.stepSeconds) > 1e-8 || Math.abs(s.duration - first.duration) > 0.12)) {
    throw new Error('Ses izlerinin süreleri eşleşmiyor; analizi yeniden başlat.');
  }
  const n = Math.max.apply(null, streams.map(s => s.levels.length));
  const levels = Array.from({ length: n }, (_, i) => Math.max.apply(null, streams.map(s => s.levels[i] === undefined ? -120 : s.levels[i])));
  return { levels, stepSeconds: first.stepSeconds, duration: Math.min.apply(null, streams.map(s => s.duration)) };
}

function detectSilence(stream, settings, range) {
  const fps = range.fps;
  if (!Number.isFinite(fps) || fps <= 0) throw new Error('Sekansın kare hızı okunamadı.');
  const numbers = ['minimumMs', 'beforeMs', 'afterMs', 'thresholdDb'];
  numbers.forEach(k => { if (!Number.isFinite(Number(settings[k]))) throw new Error('Sessizlik ayarları geçersiz.'); });
  if (settings.minimumMs < 100 || settings.beforeMs < 0 || settings.afterMs < 0 || settings.thresholdDb > 0 || settings.thresholdDb < -100) throw new Error('Sessizlik ayarları izin verilen aralıkta değil.');
  let threshold = Number(settings.thresholdDb);
  if (settings.automatic) {
    const sorted = stream.levels.slice().sort((a, b) => a - b);
    const noise = sorted[Math.floor(sorted.length * 0.15)] === undefined ? -120 : sorted[Math.floor(sorted.length * 0.15)];
    threshold = Math.min(-30, Math.max(-58, noise + 12));
  }
  const active = stream.levels.filter(level => level >= threshold).length;
  if (!active) return { cuts: [], threshold, warning: 'Bu eşikte konuşma bulunamadı. Tamamını silmek yerine kesimler durduruldu; eşiği düşürüp tekrar dene.' };
  const runs = [];
  let begin = null;
  for (let i = 0; i <= stream.levels.length; i++) {
    if (i < stream.levels.length && stream.levels[i] < threshold) {
      if (begin === null) begin = i;
    } else if (begin !== null) {
      runs.push([begin * stream.stepSeconds, Math.min(stream.duration, i * stream.stepSeconds)]);
      begin = null;
    }
  }
  const cuts = [];
  runs.forEach(pair => {
    if (pair[1] - pair[0] + 1e-9 < settings.minimumMs / 1000) return;
    const start = pair[0] + (pair[0] > 0 ? settings.afterMs / 1000 : 0);
    const end = pair[1] - (pair[1] < stream.duration ? settings.beforeMs / 1000 : 0);
    // Round inward so a frame-aligned cut cannot eat into the speech padding.
    const startFrame = Math.max(range.startFrame, range.startFrame + Math.ceil(start * fps - 1e-7));
    const endFrame = Math.min(range.endFrame, range.startFrame + Math.floor(end * fps + 1e-7));
    if (endFrame - startFrame >= Math.max(1, Math.ceil(0.08 * fps))) cuts.push({ id: 'cut-' + cuts.length, startFrame, endFrame, enabled: true });
  });
  return { cuts, threshold, warning: '' };
}

function keptRanges(start, end, cuts) {
  if (!(Number.isInteger(start) && Number.isInteger(end) && start < end)) throw new Error('İşlem aralığı geçersiz.');
  let cursor = start;
  const kept = [];
  cuts.filter(c => c.enabled !== false).slice().sort((a, b) => a.startFrame - b.startFrame).forEach(c => {
    if (!Number.isInteger(c.startFrame) || !Number.isInteger(c.endFrame) || c.startFrame < cursor || c.endFrame > end || c.startFrame >= c.endFrame) throw new Error('Kesim aralıkları geçersiz veya çakışıyor.');
    if (c.startFrame > cursor) kept.push({ start: cursor, end: c.startFrame });
    cursor = c.endFrame;
  });
  if (cursor < end) kept.push({ start: cursor, end });
  if (!kept.length) throw new Error('Seçili aralığın tamamı silinemez.');
  return kept;
}

module.exports = { wavInfo, energy, combine, detectSilence, keptRanges };
