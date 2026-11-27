'use strict';
// WAV read/write and high-quality sample-rate conversion for the voice/music separation step.

function chunks(buffer) {
  if (buffer.length < 12 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') throw new Error('Geçerli bir WAV dosyası değil.');
  const out = {};
  for (let at = 12; at + 8 <= buffer.length;) {
    const id = buffer.toString('ascii', at, at + 4); let size = buffer.readUInt32LE(at + 4);
    if (at + 8 + size > buffer.length) size = buffer.length - at - 8; // tolerate a truncated last chunk
    out[id] = { offset: at + 8, size };
    at += 8 + size + (size & 1);
  }
  if (!out['fmt '] || !out.data) throw new Error('WAV dosyasında biçim veya veri bölümü yok.');
  return out;
}

// Returns { sampleRate, channels: [Float32Array, ...] } for 16/24/32-bit PCM and 32-bit float WAV.
function readWav(buffer) {
  const c = chunks(buffer), f = c['fmt '].offset;
  let format = buffer.readUInt16LE(f);
  const count = buffer.readUInt16LE(f + 2), sampleRate = buffer.readUInt32LE(f + 4), bits = buffer.readUInt16LE(f + 14);
  if (format === 0xfffe && c['fmt '].size >= 26) format = buffer.readUInt16LE(f + 24); // WAVE_FORMAT_EXTENSIBLE sub-format
  if (!count || !sampleRate) throw new Error('WAV kanal sayısı veya örnekleme hızı geçersiz.');
  const bytes = bits / 8, frames = Math.floor(c.data.size / (bytes * count));
  const channels = Array.from({ length: count }, () => new Float32Array(frames));
  let p = c.data.offset;
  for (let i = 0; i < frames; i++) {
    for (let ch = 0; ch < count; ch++, p += bytes) {
      let v;
      if (format === 3 && bits === 32) v = buffer.readFloatLE(p);
      else if (format === 1 && bits === 16) v = buffer.readInt16LE(p) / 32768;
      else if (format === 1 && bits === 24) v = buffer.readIntLE(p, 3) / 8388608;
      else if (format === 1 && bits === 32) v = buffer.readInt32LE(p) / 2147483648;
      else throw new Error('Desteklenmeyen WAV biçimi (' + format + ', ' + bits + ' bit).');
      channels[ch][i] = v;
    }
  }
  return { sampleRate, channels };
}

function writeWav16(sampleRate, channels) {
  const count = channels.length, frames = channels[0].length, data = frames * count * 2;
  const b = Buffer.alloc(44 + data);
  b.write('RIFF', 0); b.writeUInt32LE(36 + data, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(count, 22); b.writeUInt32LE(sampleRate, 24); b.writeUInt32LE(sampleRate * count * 2, 28);
  b.writeUInt16LE(count * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(data, 40);
  let p = 44;
  for (let i = 0; i < frames; i++) for (let ch = 0; ch < count; ch++, p += 2) {
    const v = Math.max(-1, Math.min(1, channels[ch][i]));
    b.writeInt16LE(Math.round(v < 0 ? v * 32768 : v * 32767), p);
  }
  return b;
}

function gcd(a, b) { while (b) [a, b] = [b, a % b]; return a; }
function bessel0(x) { let sum = 1, term = 1; for (let k = 1; k < 30; k++) { term *= (x / (2 * k)) * (x / (2 * k)); sum += term; } return sum; }

// Polyphase windowed-sinc resampler (Kaiser, beta 8.6): band-limited, no audible aliasing for 48k -> 44.1k.
function resample(input, from, to, taps) {
  if (from === to) return Float32Array.from(input);
  const g = gcd(from, to), up = to / g, down = from / g, half = (taps || 32);
  const cutoff = Math.min(1, to / from) * 0.94, beta = 8.6, norm = bessel0(beta);
  // filter for each of the `up` phases
  const phases = Array.from({ length: up }, (_, ph) => {
    const h = new Float32Array(2 * half); let sum = 0;
    for (let k = 0; k < 2 * half; k++) {
      const x = k - half + 1 - ph / up; // distance from the output instant, in input samples
      const s = x === 0 ? cutoff : Math.sin(Math.PI * cutoff * x) / (Math.PI * x);
      const w = Math.abs(x) >= half ? 0 : bessel0(beta * Math.sqrt(1 - (x / half) * (x / half))) / norm;
      h[k] = s * w; sum += h[k];
    }
    for (let k = 0; k < h.length; k++) h[k] /= sum;
    return h;
  });
  const n = Math.floor(input.length * up / down), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const pos = i * down, base = Math.floor(pos / up), ph = pos % up, h = phases[ph];
    let acc = 0;
    for (let k = 0; k < h.length; k++) { const j = base - half + 1 + k; if (j >= 0 && j < input.length) acc += input[j] * h[k]; }
    out[i] = acc;
  }
  return out;
}

// Stereo 44.1 kHz copy of any WAV (mono is duplicated), the format the separation models were trained on.
function toStereo44k(buffer) {
  const wav = readWav(buffer);
  let channels = wav.channels.length >= 2 ? wav.channels.slice(0, 2) : [wav.channels[0], wav.channels[0]];
  channels = channels.map(ch => resample(ch, wav.sampleRate, 44100));
  return { buffer: writeWav16(44100, channels), duration: channels[0].length / 44100 };
}

module.exports = { readWav, writeWav16, resample, toStereo44k };
