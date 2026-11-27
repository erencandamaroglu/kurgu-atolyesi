'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const audio = require('./core/audio');
const captions = require('./core/captions');
const timeline = require('./core/timeline');
const wav = require('./core/wav');
const social = require('./core/social');

// Groups whisper.cpp tokens into words (a token with a leading space starts a new word); times in ms.
function tokenWords(tokens) {
  if (!Array.isArray(tokens)) return null;
  const words = [];
  for (const token of tokens) {
    const text = String(token.text || '');
    if (!text.trim() || /^\[_.*\]$/.test(text.trim()) || !token.offsets) continue;
    const from = Number(token.offsets.from), to = Number(token.offsets.to);
    if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
    if (/^\s/.test(text) || !words.length) words.push({ text: text.trim(), start: from, end: to });
    else { const w = words[words.length - 1]; w.text += text; w.end = Math.max(w.end, to); }
  }
  return words.length ? words : null;
}

class Service {
  constructor(root, host, progress) {
    this.root = root; this.host = host; this.progress = progress;
    this.lang = 'tr'; // names created in Premiere (folders, clips) follow the interface language
    this.child = null; this.cancelled = false;
    this.cache = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'Kurgu Atolyesi', 'jobs');
    fs.mkdirSync(this.cache, { recursive: true });
    // Work made before the rename stays where it is (Premiere projects link to those files) and can still be reopened.
    this.legacyCache = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'ECD Kurgu', 'jobs');
  }
  named(turkish, english) { return this.lang === 'en' ? english : turkish; }
  ownsDirectory(directory) {
    const resolved = path.resolve(directory);
    return [this.cache, this.legacyCache].filter(Boolean).some(root => resolved.startsWith(path.resolve(root) + path.sep));
  }
  runtime() {
    const engine = path.join(this.root, 'runtime', 'auto-editor.exe');
    const model = path.join(this.root, 'runtime', 'ggml-small-q5_1.bin');
    const gpuAudio = path.join(this.root, 'runtime', 'ka-gpu-audio.exe');
    const gpuWhisper = path.join(this.root, 'runtime', 'whisper-cuda', 'whisper-cli.exe');
    return { engine, model, gpuAudio, gpuWhisper, gpuAnalysisReady: fs.existsSync(gpuAudio), gpuCaptionsReady: fs.existsSync(gpuWhisper), ready: fs.existsSync(engine) && fs.existsSync(model), engineVersion: '31.8.0', modelName: 'Whisper small Q5_1 · çok dilli' };
  }
  async devices() {
    const runtime = this.runtime();
    if (!runtime.gpuAnalysisReady) return { available: false, nvidia: false, reason: 'GPU ses motoru bu pakette yok.' };
    try {
      const result = await this.runProcess(runtime.gpuAudio, ['--info']);
      return JSON.parse(result.stdout);
    } catch (error) { return { available: false, nvidia: false, reason: error.message }; }
  }
  findPreset(expected) {
    const adobe = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Adobe');
    if (!fs.existsSync(adobe)) throw new Error('Adobe kurulum klasörü bulunamadı.');
    const preferredYear = 2000 + Number(String(expected && expected.appVersion || '').split('.')[0]);
    const folders = fs.readdirSync(adobe).filter(name => /^Adobe Premiere Pro/.test(name)).sort((a, b) => {
      const am = a.includes(String(preferredYear)), bm = b.includes(String(preferredYear));
      return am === bm ? b.localeCompare(a) : am ? -1 : 1;
    });
    for (const folder of folders) {
      for (const preset of ['WAV_Mono_16bit_16kHz.epr', 'Wave48mono16.epr']) {
        const file = path.join(adobe, folder, 'Settings', 'EncoderPresets', preset);
        if (fs.existsSync(file)) return file;
      }
    }
    throw new Error('Premiere’ın WAV preset’i bulunamadı; kurulumunu kontrol et.');
  }
  cancel() { this.cancelled = true; if (this.child) this.child.kill(); }
  check() { if (this.cancelled) throw new Error('İşlem iptal edildi.'); }
  job() {
    this.cancelled = false;
    const directory = path.join(this.cache, Date.now() + '-' + crypto.randomBytes(4).toString('hex'));
    fs.mkdirSync(directory);
    return directory;
  }
  async exportTracks(expected, indexes, directory) {
    if (!indexes.length) throw new Error('Bir konuşma ses izi seç.');
    const presetPath = this.findPreset(expected), paths = [];
    for (let i = 0; i < indexes.length; i++) {
      this.check();
      this.progress('Ses hazırlanıyor · A' + (indexes[i] + 1) + ' (' + (i + 1) + '/' + indexes.length + ')');
      const outputPath = path.join(directory, 'audio-' + indexes[i] + '.wav');
      await this.host('exportAudio', { expected, trackIndex: indexes[i], outputPath, presetPath });
      this.check();
      const info = audio.wavInfo(fs.readFileSync(outputPath));
      const duration = info.bytes / (info.sampleRate * info.channels * 2);
      if (Math.abs(duration - expected.duration) > Math.max(0.15, 2 / expected.fps)) throw new Error('Dışa aktarılan ses seçili aralıkla eşleşmiyor; timeline değiştirilmedi.');
      paths.push(outputPath);
    }
    return paths;
  }
  async analyze(expected, indexes, settings, device) {
    const directory = this.job();
    device = device || 'cpu';
    if (!['cpu', 'gpu'].includes(device)) throw new Error('İşlem aygıtı geçersiz.');
    if (device === 'gpu' && !this.runtime().gpuAnalysisReady) throw new Error('GPU ses motoru eksik. Tam güncelleme paketini kur veya CPU seç.');
    const paths = await this.exportTracks(expected, indexes, directory);
    this.progress('Sessizlikler hesaplanıyor · ' + device.toUpperCase());
    const streams = [];
    for (const file of paths) {
      this.check();
      if (device === 'gpu') {
        const result = await this.runProcess(this.runtime().gpuAudio, [file]);
        const stream = JSON.parse(result.stdout);
        if (stream.device !== 'gpu' || !Array.isArray(stream.levels)) throw new Error('GPU analizi doğrulanamadı. CPU seçerek tekrar deneyebilirsin.');
        streams.push(stream);
      } else streams.push(audio.energy(fs.readFileSync(file)));
    }
    const stream = audio.combine(streams);
    const result = audio.detectSilence(stream, settings, expected);
    await this.host('validate', { expected });
    this.check();
    const job = { directory, paths, stream, expected, settings, device, cuts: result.cuts, threshold: result.threshold, warning: result.warning };
    fs.writeFileSync(path.join(directory, 'analysis.json'), JSON.stringify({ expected, settings, cuts: result.cuts, threshold: result.threshold }, null, 2));
    return job;
  }
  async applyCutsInPlace(job) {
    this.check();
    const cuts = job.cuts.filter(c => c.enabled).map(c => ({ startFrame: c.startFrame, endFrame: c.endFrame })).sort((a, b) => a.startFrame - b.startFrame);
    if (!cuts.length) throw new Error('Uygulanacak bir kesim seçilmedi.');
    this.progress('Kesimler sekansa uygulanıyor…');
    return this.host('cutInPlace', { expected: job.expected, cuts });
  }
  async applyCuts(job) {
    this.check();
    if (!job.cuts.some(c => c.enabled)) throw new Error('Uygulanacak bir kesim seçilmedi.');
    await this.host('validate', { expected: job.expected });
    const sourceXml = path.join(job.directory, 'source.xml');
    this.progress('Premiere sekansı hazırlanıyor...');
    await this.host('exportXml', { expected: job.expected, outputPath: sourceXml });
    const name = 'Atölye - ' + job.expected.sequenceName + ' - ' + new Date().toISOString().replace(/[:.]/g, '-');
    const transformed = timeline.cutTimeline(fs.readFileSync(sourceXml, 'utf8'), job.expected, job.cuts, name);
    const targetXml = path.join(job.directory, 'cut.xml');
    fs.writeFileSync(targetXml, transformed.xml, 'utf8');
    this.check();
    const result = await this.host('importTimeline', { expected: job.expected, path: targetXml, name });
    return Object.assign(result, { frames: transformed.frames });
  }
  // ---- Voice / music separation (sherpa-onnx, CPU) ----
  separationRuntime() {
    const dir = path.join(this.root, 'runtime', 'separation'), models = path.join(dir, 'models');
    const exe = path.join(dir, 'sherpa-onnx-offline-source-separation.exe');
    const list = {
      vocft: { label: 'UVR MDX-Net Voc_FT', files: ['UVR-MDX-NET-Voc_FT.onnx'], args: m => ['--uvr-model=' + path.join(m, 'UVR-MDX-NET-Voc_FT.onnx')] },
      insthq4: { label: 'UVR MDX-Net Inst_HQ_4', files: ['UVR-MDX-NET-Inst_HQ_4.onnx'], args: m => ['--uvr-model=' + path.join(m, 'UVR-MDX-NET-Inst_HQ_4.onnx')] },
      spleeter: { label: 'Spleeter 2 parça', files: ['spleeter-vocals.onnx', 'spleeter-accompaniment.onnx'], args: m => ['--spleeter-vocals=' + path.join(m, 'spleeter-vocals.onnx'), '--spleeter-accompaniment=' + path.join(m, 'spleeter-accompaniment.onnx')] }
    };
    const ready = {};
    Object.keys(list).forEach(id => { ready[id] = fs.existsSync(exe) && list[id].files.every(f => fs.existsSync(path.join(models, f))); });
    return { exe, models, list, ready };
  }
  // Stereo 48 kHz WAV preset shipped with Premiere Pro / Media Encoder.
  findStereoPreset(expected) {
    const adobe = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Adobe');
    if (!fs.existsSync(adobe)) throw new Error('Adobe kurulum klasörü bulunamadı.');
    const year = String(2000 + Number(String(expected && expected.appVersion || '').split('.')[0]));
    const folders = fs.readdirSync(adobe).filter(name => /^Adobe (Premiere Pro|Media Encoder)/.test(name)).sort((a, b) => {
      const score = n => (n.includes(year) ? 0 : 2) + (/Premiere/.test(n) ? 0 : 1);
      return score(a) - score(b) || b.localeCompare(a);
    });
    for (const folder of folders) {
      const system = path.join(adobe, folder, 'MediaIO', 'systempresets');
      if (fs.existsSync(system)) {
        for (const sub of fs.readdirSync(system)) {
          const file = path.join(system, sub, 'Waveform Audio 48kHz 16-bit.epr');
          if (fs.existsSync(file)) return file;
        }
      }
    }
    // Fallback: Premiere's own mono 48 kHz preset (the mix is then duplicated to stereo).
    for (const folder of folders) {
      const file = path.join(adobe, folder, 'Settings', 'EncoderPresets', 'Wave48mono16.epr');
      if (fs.existsSync(file)) return file;
    }
    throw new Error('Premiere’ın WAV dışa aktarma preset’i bulunamadı; kurulumunu kontrol et.');
  }
  async separate(expected, indexes, modelId, outputs, options) {
    const rt = this.separationRuntime(), model = rt.list[modelId];
    if (!model) throw new Error('Ayırma modeli seçilmedi.');
    if (!rt.ready[modelId]) throw new Error(model.label + ' modeli veya ayırma motoru eksik. Tam paketi kur.');
    if (!outputs.voice && !outputs.music) throw new Error('En az bir çıktı seç: Ses veya Müzik.');
    if (!indexes.length) throw new Error('Ayrılacak en az bir ses izi seç.');
    const directory = this.job();
    this.progress('Ses hazırlanıyor · ' + indexes.map(i => 'A' + (i + 1)).join(' + '));
    const mixPath = path.join(directory, 'mix-48k.wav');
    await this.host('exportMix', { expected, trackIndexes: indexes, outputPath: mixPath, presetPath: this.findStereoPreset(expected) });
    this.check();
    this.progress('Ses 44,1 kHz stereoya çevriliyor…');
    await new Promise(resolve => setTimeout(resolve, 30));
    const converted = wav.toStereo44k(fs.readFileSync(mixPath));
    if (Math.abs(converted.duration - expected.duration) > Math.max(0.2, 2 / expected.fps)) throw new Error('Dışa aktarılan ses seçili aralıkla eşleşmiyor; işlem durduruldu.');
    const input = path.join(directory, 'mix-44k.wav');
    fs.writeFileSync(input, converted.buffer);
    this.check();
    const voicePath = path.join(directory, 'ses.wav'), musicPath = path.join(directory, 'muzik.wav');
    const threads = Math.max(1, Math.min(16, (os.cpus() || []).length - 1));
    const started = Date.now();
    const timer = setInterval(() => { const s = Math.round((Date.now() - started) / 1000); this.progress('Ses ve müzik ayrılıyor · ' + model.label + ' · ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')); }, 1000);
    try {
      await this.runProcess(rt.exe, model.args(rt.models).concat(['--num-threads=' + threads, '--input-wav=' + input, '--output-vocals-wav=' + voicePath, '--output-accompaniment-wav=' + musicPath]));
    } finally { clearInterval(timer); }
    this.check();
    if (!fs.existsSync(voicePath) || !fs.existsSync(musicPath)) throw new Error('Ayırma motoru çıktı üretmedi.');
    const seconds = (Date.now() - started) / 1000;
    const files = [];
    const tag = model.label.replace(/^UVR MDX-Net /, '');
    if (outputs.voice) files.push({ path: voicePath, label: expected.sequenceName + this.named(' · Ses (', ' · Voice (') + tag + ')' });
    if (outputs.music) files.push({ path: musicPath, label: expected.sequenceName + this.named(' · Müzik (', ' · Music (') + tag + ')' });
    this.progress('Premiere’a ekleniyor…');
    const placed = await this.host('placeStems', { expected, files, binName: this.named('Atölye Ses Ayırma', 'Atölye Voice Separation'), addTracks: !!options.addTracks, muteSources: !!options.muteSources, sourceIndexes: indexes });
    return Object.assign({ seconds, duration: expected.duration, model: model.label, directory }, placed);
  }
  runEngine(args) {
    const runtime = this.runtime();
    if (!runtime.ready) return Promise.reject(new Error('Yerel altyazı motoru/modeli eksik. Tam kurulum paketini kullan.'));
    return this.runProcess(runtime.engine, args);
  }
  runProcess(executable, args) {
    return new Promise((resolve, reject) => {
      let stdout = '', stderr = '', overflow = false;
      const child = spawn(executable, args, { shell: false, windowsHide: true, cwd: path.dirname(executable) });
      this.child = child;
      const cap = 16 * 1024 * 1024;
      child.stdout.on('data', data => { stdout += data.toString('utf8'); if (stdout.length > cap) { overflow = true; child.kill(); } });
      child.stderr.on('data', data => { stderr = (stderr + data.toString('utf8')).slice(-cap); });
      child.on('error', error => { if (this.child === child) this.child = null; reject(new Error('Yerel motor başlatılamadı: ' + error.message)); });
      child.on('close', code => {
        if (this.child === child) this.child = null;
        if (this.cancelled) return reject(new Error('İşlem iptal edildi.'));
        if (overflow || code !== 0 || /transcription failed|skipping|could not load|no whisper support/i.test(stderr)) return reject(new Error('Yerel işlem motoru tamamlanamadı. ' + (stderr.slice(-1200) || 'Kod: ' + code + '. Motor ve sürücü dosyalarını kontrol et veya CPU seç.')));
        resolve({ stdout, stderr });
      });
    });
  }
  async transcribe(expected, indexes, language, maxChars, device) {
    if (indexes.length !== 1) throw new Error('İlk sürümde altyazı için tek konuşma izi seç. Birleştirilmiş mikrofon izini kullanabilirsin.');
    const directory = this.job();
    device = device || 'cpu';
    if (!['cpu', 'gpu'].includes(device)) throw new Error('İşlem aygıtı geçersiz.');
    if (device === 'gpu') {
      if (!this.runtime().gpuCaptionsReady) throw new Error('GPU altyazı motoru eksik. Tam güncellemeyi kur veya CPU seç.');
      const hardware = await this.devices();
      if (!hardware.nvidia) throw new Error('GPU altyazı bu sürümde NVIDIA CUDA gerektirir. Bu bilgisayarda CPU seçeneğini kullanabilirsin.');
    }
    const paths = await this.exportTracks(expected, indexes, directory);
    const output = path.join(directory, 'transcript.jsonl');
    this.progress('Altyazı hazırlanıyor · ' + device.toUpperCase() + ' üzerinde.');
    const runtime = this.runtime();
    const threads = Math.max(1, Math.min(6, (os.cpus() || []).length - 1));
    let coverageWarning = '';
    if (device === 'gpu') {
      const prefix = path.join(directory, 'gpu-transcript');
      // Whisper can declare the text finished while speech continues (seen on real Turkish audio:
      // 12 s of speech, output stopped at 5.3 s). Resume from the last timestamp until the audio is covered.
      const totalMs = Math.round(expected.duration * 1000), segments = [];
      // Whisper invents text over silence ("Altyazı M.K.", "[MÜZİK ÇALIYOR]"); only spans that contain sound are kept.
      let levels = null;
      try { levels = audio.energy(fs.readFileSync(paths[0])); } catch (_) { /* level check is an extra filter; never block captions on it */ }
      const audible = (fromMs, toMs) => { if (!levels) return true; const a = Math.max(0, Math.floor(fromMs / 1000 / levels.stepSeconds)), b = Math.min(levels.levels.length, Math.ceil(toMs / 1000 / levels.stepSeconds)); for (let i = a; i < b; i++) if (levels.levels[i] > -50) return true; return false; };
      const invented = text => /^\s*[\[(♪*].*[\])♪*]\s*$/.test(text) || /altyaz[ıi]\s*m\.?\s*k\.?/i.test(text);
      let offsetMs = 0;
      for (let pass = 0; pass < 200; pass++) {
        this.check();
        if (!audible(offsetMs, totalMs)) { offsetMs = totalMs; break; }
        const args = ['-m', runtime.model, '-f', paths[0], '-l', language, '-ojf', '-of', prefix, '-t', String(threads)];
        if (offsetMs > 0) args.push('-ot', String(offsetMs));
        const result = await this.runProcess(runtime.gpuWhisper, args);
        if (!/using CUDA|CUDA\d+ (?:compute|buffer)|using GPU|CUDA backend/i.test(result.stderr)) throw new Error('Altyazı GPU kullanımı doğrulanamadı; CPU’ya sessizce geçilmedi. CPU seçerek yeniden deneyebilirsin.');
        const gpuOutput = JSON.parse(fs.readFileSync(prefix + '.json', 'utf8'));
        if (!Array.isArray(gpuOutput.transcription)) throw new Error('GPU altyazı çıktısı geçersiz.');
        const fresh = gpuOutput.transcription.map(c => { const words = tokenWords(c.tokens); return Object.assign({ start: Number(c.offsets.from), end: Number(c.offsets.to), text: words ? words.map(w => w.text).join(' ') : c.text }, words ? { words } : {}); }).filter(c => c.end > offsetMs && String(c.text).trim());
        const reachedRaw = fresh.length ? Math.max(...fresh.map(c => c.end)) : offsetMs;
        segments.push(...fresh.filter(c => audible(c.start, c.end) && !invented(c.text)));
        const reached = reachedRaw;
        if (totalMs - reached < 1000) { offsetMs = totalMs; break; }
        if (reached <= offsetMs) break; // no progress: the rest is reported below, never silently dropped
        offsetMs = reached;
        this.progress('Altyazı hazırlanıyor · GPU · ' + Math.round(offsetMs / 1000) + ' / ' + Math.round(totalMs / 1000) + ' sn');
      }
      if (totalMs - offsetMs >= 2000) coverageWarning = 'Son ' + ((totalMs - offsetMs) / 1000).toFixed(1).replace('.', ',') + ' saniye yazıya dökülemedi; o bölümü dinleyip kontrol et.';
      fs.writeFileSync(output, segments.map(c => JSON.stringify(c)).join('\n'), 'utf8');
    } else {
      await this.runEngine(['whisper', paths[0], runtime.model, '--language', language, '--format', 'json', '--output', output, '--threads', String(threads), '--threshold', '0.003']);
    }
    this.check();
    if (!fs.existsSync(output)) throw new Error('Yerel motor altyazı dosyası üretmedi.');
    let cues = captions.parseTranscript(fs.readFileSync(output, 'utf8'), expected.startFrame / expected.fps, expected.duration);
    cues = captions.formatCaptions(cues, maxChars);
    if (!cues.length) throw new Error('Konuşma metni bulunamadı. Doğru ses izini seçtiğini kontrol et.');
    await this.host('validate', { expected });
    const job = { directory, paths, expected, device, captions: cues, applied: false, warning: coverageWarning };
    this.persistTranscript(job);
    return job;
  }
  persistTranscript(job) {
    if (!job || !job.directory || !this.ownsDirectory(job.directory)) return;
    fs.writeFileSync(path.join(job.directory, 'captions-edit.json'), JSON.stringify({ expected: job.expected, captions: job.captions, applied: !!job.applied }), 'utf8');
  }
  // Caption work belongs to its sequence: the newest saved work of that sequence is returned, even if
  // clips were edited since. An exact match of the same selection is preferred when there is one.
  restoreTranscript(expected) {
    if (!expected || !expected.sequenceID) return null;
    const directories = [];
    [this.cache, this.legacyCache].filter(root => root && fs.existsSync(root)).forEach(root => fs.readdirSync(root).filter(name => /^\d+-[a-f0-9]{8}$/.test(name)).forEach(name => directories.push(path.join(root, name))));
    directories.sort((a, b) => path.basename(b).localeCompare(path.basename(a))).splice(300);
    let fallback = null;
    for (const directory of directories) {
      const file = path.join(directory, 'captions-edit.json');
      if (!fs.existsSync(file)) continue;
      try {
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (!data.expected || String(data.expected.sequenceID) !== String(expected.sequenceID) || !Array.isArray(data.captions) || data.captions.length > 10000) continue;
        captions.toSrt(data.captions);
        const work = { directory, expected: data.expected, captions: data.captions, applied: !!data.applied, paths: [] };
        if (expected.key && data.expected.key === expected.key) return work;
        if (!fallback) fallback = work;
      } catch (_) { /* A malformed cache must never prevent fresh analysis. */ }
    }
    return fallback;
  }
  // ---- Word-by-word social media captions ----
  socialPlan(job, options) {
    const e = job.expected;
    return social.socialPlan(job.captions, options, { startFrame: e.startFrame, endFrame: e.endFrame, fps: e.fps });
  }
  socialFolder(job) {
    this.cancelled = false;
    if (!job || !job.directory || !this.ownsDirectory(job.directory)) throw new Error('Altyazı çalışma klasörü bulunamadı.');
    const directory = path.join(job.directory, 'sosyal-' + Date.now());
    fs.mkdirSync(directory, { recursive: true });
    return directory;
  }
  writeGraphic(directory, index, words, bytes) {
    if (!this.ownsDirectory(directory)) throw new Error('Geçersiz grafik klasörü.');
    const label = words.join(' ').replace(/[\/:*?"<>|\u0000-\u001f]/g, '').slice(0, 40).trim();
    const file = path.join(directory, String(index + 1).padStart(5, '0') + (label ? ' ' + label : '') + '.png');
    fs.writeFileSync(file, Buffer.from(bytes));
    return file;
  }
  // files: [{ path, startFrame, endFrame }] in time order
  async placeSocial(job, files, options) {
    if (!files.length) throw new Error('Gösterilecek altyazı yok.');
    const e = job.expected, chunk = 60, binName = this.named('Atölye Sosyal Altyazı · ', 'Atölye Social Captions · ') + e.sequenceName;
    let trackIndex = -1, track = '', added = 0, fixed = 0;
    for (let i = 0; i < files.length; i += chunk) {
      this.check();
      this.progress('Premiere’a yerleştiriliyor · ' + Math.min(files.length, i + chunk) + ' / ' + files.length);
      const r = await this.host('placeOverlays', { expected: e, files: files.slice(i, i + chunk), binName, trackIndex, addTrack: !!options.addTrack, rangeStartFrame: files[0].startFrame, rangeEndFrame: files[files.length - 1].endFrame });
      trackIndex = r.trackIndex; track = r.track; added += r.added; fixed += r.fixed;
    }
    const check = await this.host('checkOverlays', { expected: e, trackIndex, slots: files.map(f => [f.startFrame, f.endFrame]) });
    return { count: files.length, track, added, fixed, wrong: check.wrong + (check.total - check.found), bin: binName };
  }
  async applySocialCaptions(job, options) {
    const e = job.expected;
    const cues = social.socialCues(job.captions, options, { startFrame: e.startFrame, endFrame: e.endFrame, fps: e.fps });
    const srt = captions.toSrt(cues);
    if (!srt) throw new Error('Gösterilecek altyazı yok.');
    const file = path.join(job.directory, 'sosyal-' + Date.now() + '.srt');
    fs.writeFileSync(file, '\ufeff' + srt, 'utf8');
    await this.host('captions', { expected: e, path: file, name: e.sequenceName + this.named(' · Sosyal', ' · Social'), binPrefix: this.named('Atölye Altyazı - ', 'Atölye Captions - ') });
    return { count: cues.length };
  }
  async applyCaptions(job) {
    const srt = captions.toSrt(job.captions);
    if (!srt) throw new Error('Gösterilecek altyazı yok.');
    const file = path.join(job.directory, 'captions-' + Date.now() + '.srt');
    fs.writeFileSync(file, '\ufeff' + srt, 'utf8');
    const result = await this.host('captions', { expected: job.expected, path: file, name: job.expected.sequenceName, binPrefix: this.named('Atölye Altyazı - ', 'Atölye Captions - ') });
    job.applied = true;
    this.persistTranscript(job);
    return result;
  }
}

module.exports = Service;
