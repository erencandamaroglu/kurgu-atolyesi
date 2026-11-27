'use strict';
(function () {
  const $ = id => document.getElementById(id);
  const state = { mode: 'selection', trackRef: null, filled: null, snapshot: null, silence: null, transcript: null, busy: false, log: [], history: [] };
  let service, path, fs, url, root, moduleRequire, savedWork, persistTimer, bridgeReady = false, hardware;
  function persist() {
    if (!service || !state.transcript) return;
    try { service.persistTranscript(state.transcript); } catch (error) { status('Metin kaydedilemedi: ' + error.message, true); }
  }
  function log(message) { state.log.push(new Date().toLocaleTimeString('tr-TR') + '  ' + message); if (state.log.length > 100) state.log.shift(); $('log-view').textContent = state.log.join('\n'); }
  function status(message, error) { $('status').textContent = message; document.querySelector('footer').classList.toggle('error', !!error); log(message); }
  async function ensureService() {
    if (service) return;
    if (!window.__adobe_cep__) throw new Error('Kurgu Atölyesi yalnızca Premiere Pro içindeki Extensions menüsünden açılır.');
    status('Yerel modüller hazırlanıyor…');
    // Let the browser present the UI before entering the separate Node context.
    await new Promise(resolve => setTimeout(resolve, 50));
    moduleRequire = window.cep_node && window.cep_node.require;
    if (typeof moduleRequire !== 'function') throw new Error('Yerel Node bağlantısı bulunamadı. Açılış kontrolü ile Node panelini dene.');
    path = moduleRequire('path'); fs = moduleRequire('fs'); url = moduleRequire('url');
    root = path.dirname(decodeURIComponent(new URL(window.location.href).pathname).replace(/^\/([A-Za-z]:)/, '$1'));
    status('Yerel işlem servisi hazırlanıyor…');
    await new Promise(resolve => setTimeout(resolve, 50));
    const Service = moduleRequire(path.join(root, 'service.js'));
    service = new Service(root, host, message => status(message));
    if (window.KAi18n) service.lang = window.KAi18n.lang();
    const runtime = service.runtime();
    $('runtime-status').textContent = runtime.ready ? 'Motor ve model kurulu' : 'Eksik · tam paketi yeniden kur';
  }
  function evaluate(script, timeout) {
    return new Promise((resolve, reject) => {
      if (!window.__adobe_cep__) return reject(new Error('Bu panel yalnızca Adobe Premiere Pro içinde çalışır.'));
      let done = false;
      const timer = timeout ? setTimeout(() => { done = true; reject(new Error('Premiere bağlantısı zamanında yanıt vermedi. Seçimi oku ile yeniden bağlanabilirsin.')); }, timeout) : null;
      window.__adobe_cep__.evalScript(script, raw => {
        if (done) return; done = true; if (timer) clearTimeout(timer);
        try {
          const response = JSON.parse(raw);
          if (!response.ok) reject(new Error(response.error || 'Premiere işlemi tamamlayamadı.'));
          else resolve(response.result);
        } catch (error) { reject(new Error('Premiere köprüsü yüklenemedi: ' + String(raw).slice(0, 220))); }
      });
    });
  }
  function host(command, args) {
    const payload = JSON.stringify({ command, args }).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    return evaluate('$._KA.dispatch(' + payload + ')', ['probe','snapshot','health','seek','position','filledTracks'].includes(command) ? 12000 : 0);
  }
  async function connect() {
    await ensureService();
    const file = path.join(root, 'host', 'premiere.jsx');
    if (!fs.existsSync(file)) throw new Error('Premiere köprü dosyası eksik. Güncellemeyi tam olarak kur.');
    // Explicitly load the installed host file; ScriptPath can retain an older engine.
    const script = 'try { $.evalFile(new File(' + JSON.stringify(file) + ')); $._KA.dispatch({command:"health",args:{}}); } catch(e) { "KA_BOOT_ERROR: " + e.toString(); }';
    const health = await evaluate(script, 12000);
    if (!health.connected || health.version !== '1.1.0') throw new Error('Premiere köprüsünün sürümü eşleşmiyor; paneli kapatıp yeniden aç.');
    bridgeReady = true; $('premiere-version').textContent = health.appVersion; trackPlayhead(true);
    log('Premiere bağlantısı hazır · ' + health.appVersion + ' · köprü ' + health.version);
  }
  function busy(value) {
    state.busy = value;
    document.querySelector('footer').classList.toggle('busy', value);
    $('cancel').classList.toggle('hidden', !value);
    const nodes = document.querySelectorAll('main input, main select, main textarea, main button, nav button');
    nodes.forEach(node => { if (value) { node.dataset.wasDisabled = node.disabled ? '1' : '0'; node.disabled = true; } else node.disabled = node.dataset.wasDisabled === '1'; });
    if (!value) {
      $('analyze').disabled = false;
      $('transcribe').disabled = service ? !service.runtime().ready : false;
      $('apply-cuts').disabled = $('apply-new').disabled = !state.snapshot || !state.silence || !state.silence.cuts.some(c => c.enabled);
      $('caption-undo').disabled = !state.history.length;
    }
  }
  async function task(action) {
    if (state.busy) return;
    busy(true);
    try { await ensureService(); await action(); } catch (error) { status(error.message || String(error), true); }
    finally { busy(false); }
  }
  function indexes() { return Array.from($('tracks').querySelectorAll('input:checked')).map(input => Number(input.value)); }
  function duration(seconds) { return seconds >= 60 ? Math.floor(seconds / 60) + ' dk ' + Math.round(seconds % 60) + ' sn' : seconds.toFixed(1).replace('.', ',') + ' sn'; }
  function time(seconds) { const ms = Math.max(0, Math.round(seconds * 1000)); return String(Math.floor(ms / 60000)).padStart(2, '0') + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0') + '.' + String(ms % 1000).padStart(3, '0'); }
  function node(tag, text, className) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (className) e.className = className; return e; }
  function clearResults() {
    if (persistTimer) { clearTimeout(persistTimer); persistTimer = null; }
    persist();
    state.silence = null; state.transcript = null; state.history = []; currentCue = -1; $('captions').replaceChildren(); if (timeline) timeline.load(null, 0, 1); showSettings = false; document.body.classList.remove('editing'); showSocial(false);
    $('silence-result').classList.add('hidden'); $('caption-result').classList.add('hidden');
    $('audio-preview').pause(); $('audio-preview').removeAttribute('src');
  }
  function invalidateAnalysis() {
    if (state.busy) return;
    if (state.silence) { state.silence = null; $('silence-result').classList.add('hidden'); $('audio-preview').pause(); status('Analiz ayarları değişti. Sessizlikleri tekrar analiz et.'); }
  }
  function resetSelection() { state.snapshot = null; clearResults(); savedWork = null; $('saved-work').classList.add('hidden'); $('tracks-area').classList.add('hidden'); $('selection-info').textContent = 'Seçim okunuyor…'; }
  const MODES = ['selection', 'inout', 'track'];
  function showMode() {
    MODES.forEach(m => $('range-' + m).classList.toggle('selected', state.mode === m));
    $('track-picker-area').classList.toggle('hidden', state.mode !== 'track');
    try { localStorage.setItem('ka-range-mode', state.mode); } catch (_) {}
  }
  function trackKey(ref) { return ref ? ref.type + ':' + ref.index : ''; }
  function minutes(seconds) { const s = Math.max(0, Math.round(seconds)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  // Lists the tracks that hold clips and keeps the user's choice (by label, e.g. A1) across sequences.
  async function loadTracks() {
    const info = await host('filledTracks', {});
    state.filled = info.tracks;
    if (!info.tracks.length) { $('track-picker').replaceChildren(node('span', 'Bu sekansta klip bulunan kanal yok.', 'hint')); state.trackRef = null; throw new Error('Bu sekansta klip bulunan kanal yok.'); }
    let wanted = state.trackRef;
    if (!wanted) { try { const saved = (localStorage.getItem('ka-track') || '').split(':'); if (saved.length === 2) wanted = { type: saved[0], index: Number(saved[1]) }; } catch (_) {} }
    const match = wanted && info.tracks.find(tr => tr.type === wanted.type && tr.index === wanted.index);
    const pick = match || info.tracks.find(tr => tr.type === 'audio') || info.tracks[0];
    state.trackRef = { type: pick.type, index: pick.index };
    $('track-picker').replaceChildren(...['video', 'audio'].map(type => {
      const group = node('div', undefined, 'track-group');
      info.tracks.filter(tr => tr.type === type).forEach(tr => {
        const chip = node('button', undefined, 'track-chip' + (trackKey(tr) === trackKey(state.trackRef) ? ' selected' : ''));
        chip.append(node('strong', tr.label), node('span', tr.name + ' · ' + tr.clips + ' klip · ' + minutes(tr.start) + '–' + minutes(tr.end)));
        chip.title = tr.label + ' kanalındaki ilk klipten son klibe kadar işle';
        chip.addEventListener('click', () => {
          if (state.busy || trackKey(tr) === trackKey(state.trackRef)) return;
          state.trackRef = { type: tr.type, index: tr.index };
          try { localStorage.setItem('ka-track', trackKey(state.trackRef)); } catch (_) {}
          resetSelection(); task(async () => { try { await readSelection(true); } catch (error) { selectionError(error, false); } });
        });
        group.appendChild(chip);
      });
      return group;
    }).filter(g => g.children.length));
  }
  async function readSelection(keepResults, quiet) {
    if (!bridgeReady) await connect();
    if (state.mode === 'track') await loadTracks();
    const snapshot = await host('snapshot', { mode: state.mode, track: state.mode === 'track' ? state.trackRef : null });
    const same = state.snapshot && state.snapshot.key === snapshot.key;
    const previousIndexes = same ? indexes() : [];
    if (!same || !keepResults) clearResults();
    state.snapshot = snapshot; followedSequence = snapshot.sequenceID;
    $('selection-info').classList.remove('selection-error');
    $('selection-info').replaceChildren(node('strong', snapshot.label), node('span', snapshot.sequenceName + ' · ' + duration(snapshot.duration) + ' · ' + snapshot.fps.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + ' fps'));
    $('tracks').replaceChildren();
    snapshot.audioTracks.forEach(track => {
      const label = node('label', undefined, 'track'), input = node('input'); input.type = 'checkbox'; input.value = track.index; input.checked = same ? previousIndexes.includes(track.index) : track.index === snapshot.recommendedTrack;
      label.classList.toggle('is-checked', input.checked); input.addEventListener('change', () => label.classList.toggle('is-checked', input.checked)); label.append(input, document.createTextNode('A' + (track.index + 1) + ' · ' + track.name)); $('tracks').appendChild(label);
    });
    if (!snapshot.audioTracks.length) $('tracks').appendChild(node('span', 'Bu aralıkta ses klibi bulunamadı.', 'hint'));
    $('tracks-area').classList.remove('hidden'); $('premiere-version').textContent = snapshot.appVersion;
    savedWork = service.restoreTranscript(snapshot);
    $('saved-work').classList.toggle('hidden', !savedWork);
    if (!state.busy) { $('analyze').disabled = false; $('transcribe').disabled = !service.runtime().ready; }
    if (!quiet || !same) status('Seçim hazır · ' + duration(snapshot.duration) + '.');
    return snapshot;
  }
  function selectionError(error, quiet) {
    state.snapshot = null;
    $('selection-info').textContent = error.message;
    $('selection-info').classList.add('selection-error');
    $('tracks-area').classList.add('hidden');
    $('apply-cuts').disabled = $('apply-new').disabled = true;
    if (!quiet) status(error.message, true);
  }
  async function runTranscribe() { await ensureSelection(); persist(); state.transcript = null; state.history = []; $('caption-result').classList.add('hidden'); state.transcript = await service.transcribe(state.snapshot, indexes(), $('language').value, lineSetting(), processor()); $('saved-work').classList.add('hidden'); renderCaptions(); openEditor(); if (state.transcript.warning) status(state.transcript.captions.length + ' altyazı bloğu hazır. ' + state.transcript.warning, true); else status(state.transcript.captions.length + ' altyazı bloğu hazır · ' + processor().toUpperCase() + '. Metni kontrol edip sekansa ekle.'); }
  let regenerateArmed = null;
  // Two clicks: the first one asks, so edits are not thrown away by accident.
  function regenerate() {
    if (state.busy) return;
    const button = $('regenerate');
    if (!regenerateArmed) {
      button.textContent = 'Emin misin? Düzenlemeler gider · tekrar tıkla'; button.classList.add('danger');
      regenerateArmed = setTimeout(() => { regenerateArmed = null; button.textContent = '↻ Yeniden oluştur'; button.classList.remove('danger'); }, 4000);
      return;
    }
    clearTimeout(regenerateArmed); regenerateArmed = null; button.textContent = '↻ Yeniden oluştur'; button.classList.remove('danger');
    task(runTranscribe);
  }
  function processor() { return $('processor').value; }
  function lineSetting() { return $('line-mode').value === 'fixed' ? Number($('line-length').value) : 'auto'; }
  function updateLineMode() {
    $('line-length-field').classList.toggle('hidden', $('line-mode').value !== 'fixed');
    try { localStorage.setItem('ka-line-mode', $('line-mode').value); localStorage.setItem('ka-line-length', $('line-length').value); } catch (_) {}
  }
  async function ensureSelection() {
    try {
      const snapshot = await readSelection(true, true);
      if (!snapshot.audioTracks.length) throw new Error('Bu aralıkta ses yok. Konuşma sesi içeren bir klip veya In/Out alanı seç.');
      if (!indexes().length) throw new Error('İşlemek için en az bir konuşma ses izi seç.');
      return snapshot;
    } catch (error) { selectionError(error, false); throw error; }
  }
  function updateProcessor(invalidate) {
    const device = processor();
    try { localStorage.setItem('ka-processor', device); } catch (_) {}
    $('analysis-backend').textContent = device === 'gpu' ? 'GPU · Direct3D 11 ses analizi' : 'CPU · Yerel ses seviyesi';
    $('caption-backend').textContent = device === 'gpu' ? 'GPU · NVIDIA CUDA · Whisper' : 'CPU · Whisper small Q5_1';
    $('device-detail').textContent = device === 'gpu' ? (hardware && hardware.available ? hardware.adapter : 'GPU desteği kontrol edilecek') : 'Yerel işlemci kullanılacak';
    if (invalidate) invalidateAnalysis();
  }
  function settings() { return { minimumMs: Number($('minimum').value), beforeMs: Number($('before').value), afterMs: Number($('after').value), thresholdDb: Number($('threshold').value), automatic: $('auto-threshold').checked }; }
  async function seek(seconds, expected, preview) {
    try {
      await host('seek', { sequenceID: expected.sequenceID, seconds });
      if (preview && state.silence) { const player = $('audio-preview'); player.currentTime = Math.max(0, seconds - state.silence.expected.startFrame / expected.fps - 0.25); const promise = player.play(); if (promise) promise.catch(() => {}); }
    } catch (error) { status(error.message, true); }
  }
  function drawWave() {
    if (!state.silence) return;
    const job = state.silence, canvas = $('waveform'), ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#111616'; ctx.fillRect(0, 0, w, h);
    const levels = job.stream.levels;
    for (let x = 0; x < w; x += 2) {
      const start = Math.floor(x / w * levels.length), end = Math.max(start + 1, Math.floor((x + 2) / w * levels.length));
      let db = -120; for (let i = start; i < end && i < levels.length; i++) db = Math.max(db, levels[i]);
      const amplitude = Math.max(2, Math.pow(10, db / 35) * (h - 8));
      ctx.fillStyle = '#71866c'; ctx.fillRect(x, (h - amplitude) / 2, 1, amplitude);
    }
    const span = job.expected.endFrame - job.expected.startFrame;
    job.cuts.filter(c => c.enabled).forEach(c => { ctx.fillStyle = 'rgba(232,139,118,0.38)'; ctx.fillRect((c.startFrame - job.expected.startFrame) / span * w, 0, (c.endFrame - c.startFrame) / span * w, h); });
  }
  function renderCuts() {
    const job = state.silence; if (!job) return;
    $('silence-result').classList.remove('hidden'); $('cuts').replaceChildren();
    job.cuts.forEach(cut => {
      const row = node('div', undefined, 'cut-row'), label = node('label'), input = node('input'); input.type = 'checkbox'; input.checked = cut.enabled;
      row.classList.toggle('is-off', !cut.enabled); input.addEventListener('change', () => { cut.enabled = input.checked; row.classList.toggle('is-off', !cut.enabled); renderMetrics(); });
      label.append(input, node('span', time(cut.startFrame / job.expected.fps) + ' → ' + time(cut.endFrame / job.expected.fps)));
      const play = node('button', '▶ ' + duration((cut.endFrame - cut.startFrame) / job.expected.fps)); play.title = 'Premiere’da bu zamana git ve mikrofonu dinle';
      play.addEventListener('click', () => seek(cut.startFrame / job.expected.fps, job.expected, true)); row.append(label, play); $('cuts').appendChild(row);
    });
    if (!job.cuts.length) $('cuts').appendChild(node('p', 'Bu ayarlarla kesilecek bir sessizlik bulunmadı.', 'empty'));
    $('audio-preview').src = url.pathToFileURL(job.paths[0]).href;
    renderMetrics();
  }
  function renderMetrics() {
    const job = state.silence, enabled = job.cuts.filter(c => c.enabled), removed = enabled.reduce((s, c) => s + c.endFrame - c.startFrame, 0) / job.expected.fps;
    $('cut-count').textContent = enabled.length; $('removed-time').textContent = duration(removed); $('result-time').textContent = duration(job.expected.duration - removed); $('apply-cuts').disabled = $('apply-new').disabled = !enabled.length; $('apply-cuts').firstChild.textContent = enabled.length ? enabled.length + ' kesimi sekansa uygula ' : 'Kesimleri sekansa uygula '; drawWave();
  }
  function saveHistory() { state.history.push(JSON.stringify(state.transcript.captions)); if (state.history.length > 30) state.history.shift(); $('caption-undo').disabled = false; }
  const EYE_OPEN = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.9 17.9A10.9 10.9 0 0 1 12 19C5 19 1 12 1 12a20 20 0 0 1 5.1-5.9M9.9 5.2A10.4 10.4 0 0 1 12 5c7 0 11 7 11 7a20 20 0 0 1-2.2 3.2M14.1 14.1a3 3 0 1 1-4.2-4.2"/><path d="M1 1l22 22"/></svg>';
  let trackTimer = null, trackPending = false, currentCue = -1, timeline = null, showSettings = false, followedSequence = null;
  function workSequence() { return state.transcript ? state.transcript.expected.sequenceID : state.snapshot ? state.snapshot.sequenceID : null; }
  // Premiere switched to another sequence: show that sequence's own caption work (or an empty editor).
  async function followSequence(activeID, activeName) {
    if (state.busy || !activeID || activeID === followedSequence) return;
    followedSequence = activeID;
    if (activeID === workSequence()) return;
    persist();
    clearResults(); state.snapshot = null; savedWork = null; $('saved-work').classList.add('hidden');
    try { await readSelection(false, true); } catch (error) { selectionError(error, true); $('selection-info').textContent = activeName + ' · ' + error.message; }
    const work = service.restoreTranscript({ sequenceID: activeID, key: state.snapshot ? state.snapshot.key : null });
    if (work) { state.transcript = work; state.history = []; $('saved-work').classList.add('hidden'); renderCaptions(); openEditor(); status(activeName + ' · kayıtlı altyazı açıldı.'); }
    else { showSettings = false; updateEditor(); status(activeName + ' · bu sekans için altyazı yok. Seçimden altyazı oluştur.'); }
  }
  // Full-height caption editor: settings hide, the list scrolls in its own box, strip and buttons stay put.
  function updateEditor() {
    const onCaptions = !$('page-captions').classList.contains('hidden'), editing = onCaptions && !!state.transcript && !showSettings;
    document.body.classList.toggle('editing', editing);
    $('editor-toggle').textContent = editing ? '⚙ Ayarlar' : '▾ Düzenleyiciyi aç';
    $('editor-title').textContent = state.transcript ? state.transcript.expected.sequenceName : 'METNİ DÜZENLE';
    $('captions').querySelectorAll('textarea').forEach(autosize);
    if (timeline) timeline.draw();
  }
  function openEditor() { showSettings = false; updateEditor(); }
  function rowOf(index) { return $('captions').querySelector('.caption-row[data-index="' + index + '"]'); }
  function captionTimeline() {
    if (timeline || !window.KACaptionTimeline) return timeline;
    timeline = new window.KACaptionTimeline($('caption-timeline'), {
      job: () => state.transcript,
      seek: seconds => { if (state.transcript) seek(seconds, state.transcript.expected, false); },
      selectRow: index => { const row = rowOf(index); if (row) { row.scrollIntoView({ block: 'nearest' }); row.querySelector('textarea').focus(); } else timeline.select(index); },
      beforeChange: () => saveHistory(),
      cancelChange: () => { state.history.pop(); $('caption-undo').disabled = !state.history.length; },
      preview: edge => { if (edge.right >= 0) { const row = rowOf(edge.right); if (row) row.querySelector('.caption-time').textContent = clock(state.transcript.captions[edge.right].start); } },
      changed: seconds => { const keep = timeline.selected; renderCaptions(); timeline.select(keep); persist(); seek(seconds, state.transcript.expected, false); status('Altyazı zamanı güncellendi. Geri almak için ↶ Geri al.'); }
    });
    return timeline;
  }
  // Waveform of the transcribed track. Fresh jobs carry the WAV path; reopened work finds it in its job folder.
  function waveFor(job) {
    if (job.waveData !== undefined) return job.waveData;
    let file = job.paths && job.paths[0];
    try {
      if (!file && job.directory) { const name = fs.readdirSync(job.directory).find(n => /^audio-\d+\.wav$/.test(n)); if (name) file = path.join(job.directory, name); }
      if (!file || !fs.existsSync(file)) throw new Error('no audio');
      const data = moduleRequire(path.join(root, 'core', 'audio.js')).energy(fs.readFileSync(file), 10);
      job.waveData = { levels: data.levels, stepSeconds: data.stepSeconds, start: job.expected.startFrame / job.expected.fps, duration: data.duration };
    } catch (_) { job.waveData = null; }
    return job.waveData;
  }
  function drawTimeline() {
    const job = state.transcript, t = captionTimeline(); if (!job || !t) return;
    const start = job.expected.startFrame / job.expected.fps;
    t.load(waveFor(job), start, start + job.expected.duration);
  }
  function clock(seconds) { const s = Math.max(0, Math.floor(seconds)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function autosize(area) { area.style.height = 'auto'; area.style.height = area.scrollHeight + 'px'; }
  function captionModule() { return moduleRequire(path.join(root, 'core', 'captions.js')); }
  // focus: { index, position } puts the text cursor there after the list is rebuilt (split / merge).
  function renderCaptions(focus) {
    const job = state.transcript; if (!job) return;
    const keepScroll = $('captions').scrollTop;
    $('caption-result').classList.remove('hidden'); $('captions').replaceChildren();
    const search = $('caption-search').value.toLocaleLowerCase('tr-TR');
    let focusArea = null;
    job.captions.forEach((cue, index) => {
      if (search && !cue.text.toLocaleLowerCase('tr-TR').includes(search)) return;
      const row = node('div', undefined, 'caption-row' + (cue.hidden ? ' is-hidden' : '') + (index === currentCue ? ' is-current' : '')); row.dataset.index = index;
      const jump = node('button', clock(cue.start), 'caption-time'); jump.tabIndex = -1; jump.title = time(cue.start) + ' → ' + time(cue.end);
      const eye = node('button', undefined, 'caption-eye'); eye.tabIndex = -1;
      const paintEye = () => { eye.innerHTML = cue.hidden ? EYE_OFF : EYE_OPEN; eye.title = cue.hidden ? 'Gizli · göstermek için tıkla (Alt+H)' : 'Altyazıyı gizle (Alt+H)'; row.classList.toggle('is-hidden', cue.hidden); };
      const toggleHidden = () => { saveHistory(); cue.hidden = !cue.hidden; paintEye(); persist(); };
      paintEye(); eye.addEventListener('click', event => { event.stopPropagation(); toggleHidden(); });
      const area = node('textarea'); area.rows = 1; area.value = cue.text; area.spellcheck = false; area.setAttribute('aria-label', time(cue.start) + ' altyazı metni');
      let changed = false;
      const go = () => seek(cue.start, job.expected, false);
      row.goTo = go;
      row.addEventListener('click', event => { go(); if (event.target === row) area.focus(); });
      area.addEventListener('focus', () => { changed = false; if (timeline) timeline.select(index, true); });
      area.addEventListener('input', () => { if (!changed) { saveHistory(); changed = true; } cue.text = area.value; autosize(area); if (persistTimer) clearTimeout(persistTimer); persistTimer = setTimeout(persist, 300); });
      const split = () => { try { const position = area.selectionStart, parts = captionModule().splitCaption(cue, position); saveHistory(); job.captions.splice(index, 1, ...parts); renderCaptions({ index: index + 1, position: 0 }); } catch (error) { status(error.message, true); } };
      const merge = () => { if (!index) return; saveHistory(); const previous = job.captions[index - 1], position = previous.text.length + 1; job.captions.splice(index - 1, 2, captionModule().mergeCaptions(previous, cue)); renderCaptions({ index: index - 1, position }); };
      const step = delta => { const rows = Array.from($('captions').querySelectorAll('.caption-row')), target = rows[rows.indexOf(row) + delta]; if (target) { target.querySelector('textarea').focus(); target.goTo(); } };
      area.addEventListener('keydown', event => {
        if (event.isComposing) return;
        const caretStart = area.selectionStart === 0 && area.selectionEnd === 0, caretEnd = area.selectionStart === area.value.length && area.selectionEnd === area.value.length;
        if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.altKey) { event.preventDefault(); event.stopPropagation(); split(); }
        else if (event.key === 'Backspace' && caretStart && index > 0) { event.preventDefault(); merge(); }
        else if (event.altKey && (event.key === 'h' || event.key === 'H')) { event.preventDefault(); toggleHidden(); }
        else if (event.key === 'ArrowUp' && caretStart) { event.preventDefault(); step(-1); }
        else if (event.key === 'ArrowDown' && caretEnd) { event.preventDefault(); step(1); }
        else if (event.key === 'Escape') area.blur();
      });
      row.append(jump, eye, area); $('captions').appendChild(row); autosize(area);
      if (focus && focus.index === index) focusArea = () => { area.focus({ preventScroll: true }); area.setSelectionRange(focus.position, focus.position); row.scrollIntoView({ block: 'nearest' }); };
    });
    $('captions').scrollTop = keepScroll;
    if (focusArea) focusArea();
    $('repeat-caption').classList.toggle('hidden', !job.applied);
    $('caption-undo').disabled = !state.history.length;
    persist(); trackPlayhead(true); drawTimeline();
  }
  // Follows Premiere's playhead while the caption list is on screen, so the spoken line is highlighted.
  function markCurrent(seconds) {
    const job = state.transcript; if (!job) return;
    let found = -1;
    for (let i = 0; i < job.captions.length; i++) { if (seconds >= job.captions[i].start - 0.02 && seconds < job.captions[i].end) { found = i; break; } }
    if (timeline) { timeline.setPlayhead(seconds); timeline.setCurrent(found); }
    if (found === currentCue) return;
    currentCue = found;
    $('captions').querySelectorAll('.caption-row').forEach(row => { const on = Number(row.dataset.index) === found; row.classList.toggle('is-current', on); if (on && !(document.activeElement && document.activeElement.tagName === 'TEXTAREA')) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  }
  function trackPlayhead(enable) {
    if (!enable) { currentCue = -1; return; }
    if (trackTimer) return;
    trackTimer = setInterval(async () => {
      if (state.busy || trackPending || !bridgeReady || !service || document.hidden || $('page-captions').classList.contains('hidden')) return;
      trackPending = true;
      try {
        const position = await host('position', { sequenceID: workSequence() || '' });
        if (position.activeID && position.activeID !== followedSequence) await followSequence(position.activeID, position.activeName);
        else if (state.transcript) { if (position.same) markCurrent(position.seconds); else markCurrent(-1); }
      } catch (_) { /* a missed tick is harmless */ }
      finally { trackPending = false; }
    }, 250);
  }
  // ---- Word-by-word social media captions ----
  const SOCIAL_IDS = ['social-words', 'social-mode', 'social-font', 'social-color', 'social-highlight', 'social-size', 'social-position', 'social-upper', 'social-strip', 'social-outline', 'social-shadow', 'social-pop', 'social-addtrack'];
  let socialFrame = null, socialTimer = null, socialTick = 0, socialSummaryTimer = null;
  function socialStyle() {
    return { maxWords: Number($('social-words').value), mode: $('social-mode').value, font: $('social-font').value, color: $('social-color').value, highlight: $('social-highlight').value, size: Number($('social-size').value), position: Number($('social-position').value), upper: $('social-upper').checked, stripPunctuation: $('social-strip').checked, outline: $('social-outline').checked, shadow: $('social-shadow').checked, pop: $('social-pop').checked };
  }
  function socialOptions(frame, style) { return Object.assign({}, style, { fits: window.KASocial.fitter(frame.width, frame.height, style) }); }
  function socialOpen() { return !$('social-panel').classList.contains('hidden'); }
  function frameOf(job) { return socialFrame && socialFrame.sequenceID === job.expected.sequenceID ? socialFrame : { sequenceID: job.expected.sequenceID, width: 1080, height: 1920, guess: true }; }
  async function loadFrame(job) {
    const info = await host('frameInfo', { sequenceID: job.expected.sequenceID });
    socialFrame = { sequenceID: job.expected.sequenceID, width: info.width, height: info.height };
    return socialFrame;
  }
  // Sample for the preview: the group under the playhead (or the first one), its words lit one after another.
  function drawSocialPreview() {
    const job = state.transcript; if (!job || !socialOpen() || !window.KASocial) return;
    const frame = frameOf(job), style = socialStyle(), canvas = $('social-canvas');
    const box = canvas.parentElement.clientWidth || 300, maxH = Math.min(300, window.innerHeight * 0.36);
    let h = maxH, w = h * frame.width / frame.height; if (w > box) { w = box; h = w * frame.height / frame.width; }
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = Math.round(w) + 'px'; canvas.style.height = Math.round(h) + 'px';
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    let words = ['ÖRNEK', 'ALTYAZI', 'METNİ'].map(w => window.KAi18n ? window.KAi18n.t(w) : w);
    try {
      const plan = service.socialPlan(job, socialOptions(frame, style));
      if (plan.states.length) {
        const at = currentCue >= 0 && job.captions[currentCue] ? Math.round(job.captions[currentCue].start * job.expected.fps) : -1;
        const first = plan.states.find(s => s.endFrame > at) || plan.states[0];
        words = first.words;
      }
    } catch (_) {}
    const step = socialTick % (words.length + 1), active = step < words.length ? step : -1;
    window.KASocial.draw(canvas.getContext('2d'), canvas.width, canvas.height, words, style.mode === 'none' ? -1 : active, style);
  }
  function updateSocialSummary() {
    const job = state.transcript; if (!job || !socialOpen()) return;
    const pct = v => window.KAi18n && window.KAi18n.lang() === 'en' ? v + '%' : '%' + v;
    $('social-size-out').textContent = pct($('social-size').value); $('social-position-out').textContent = pct($('social-position').value);
    clearTimeout(socialSummaryTimer);
    socialSummaryTimer = setTimeout(() => {
      try {
        const frame = frameOf(job), plan = service.socialPlan(job, socialOptions(frame, socialStyle()));
        $('social-summary').textContent = plan.groups + ' ekran grubu · ' + plan.states.length + ' grafik · ' + frame.width + '×' + frame.height + (frame.guess ? ' (varsayılan; Premiere bağlanınca güncellenir)' : '');
      } catch (error) { $('social-summary').textContent = error.message; }
    }, 120);
    drawSocialPreview();
  }
  function showSocial(open) {
    $('social-panel').classList.toggle('hidden', !open);
    document.body.classList.toggle('social-open', open);
    clearInterval(socialTimer); socialTimer = null;
    if (!open) return;
    socialTick = 0; updateSocialSummary();
    socialTimer = setInterval(() => { socialTick++; drawSocialPreview(); }, 550);
    const job = state.transcript;
    if (job && bridgeReady && frameOf(job).guess) loadFrame(job).then(updateSocialSummary).catch(() => {});
  }
  async function socialGraphics() {
    const job = state.transcript; if (!job) throw new Error('Önce altyazı oluştur.');
    if (!bridgeReady) await connect();
    const frame = await loadFrame(job), style = socialStyle();
    const plan = service.socialPlan(job, socialOptions(frame, style));
    if (!plan.states.length) throw new Error('Gösterilecek altyazı yok. Gizli olmayan satır bulunmalı.');
    if (plan.states.length > 4000) throw new Error(plan.states.length + ' grafik çok fazla. Daha kısa bir bölüm için altyazı oluştur ya da “Altyazı kanalı olarak ekle”yi kullan.');
    const directory = service.socialFolder(job), canvas = document.createElement('canvas');
    canvas.width = frame.width; canvas.height = frame.height;
    const ctx = canvas.getContext('2d'), files = [];
    for (let i = 0; i < plan.states.length; i++) {
      const s = plan.states[i];
      window.KASocial.draw(ctx, frame.width, frame.height, s.words, style.mode === 'none' ? -1 : s.active, style);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Grafik çizilemedi.');
      files.push({ path: service.writeGraphic(directory, i, s.words, new Uint8Array(await blob.arrayBuffer())), startFrame: s.startFrame, endFrame: s.endFrame });
      if (i % 10 === 0) { service.check(); status('Grafikler çiziliyor · ' + (i + 1) + ' / ' + plan.states.length); }
    }
    const result = await service.placeSocial(job, files, { addTrack: $('social-addtrack').checked });
    const message = result.count + ' grafik ' + result.track + ' kanalına eklendi' + (result.added ? ' (yeni kanal)' : '') + '. Geri almak için Premiere’da Ctrl+Z.';
    if (result.wrong) { status(message + ' Ancak ' + result.wrong + ' grafiğin süresi beklenenden farklı; kanalı kontrol et.', true); return; }
    status(message);
  }
  function wireSocial() {
    $('social-open').addEventListener('click', () => showSocial(!socialOpen()));
    $('social-close').addEventListener('click', () => showSocial(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && socialOpen() && !state.busy) { e.preventDefault(); showSocial(false); } });
    SOCIAL_IDS.forEach(id => $(id).addEventListener($(id).type === 'range' || $(id).type === 'color' ? 'input' : 'change', () => {
      try { localStorage.setItem('ka-' + id, $(id).type === 'checkbox' ? String($(id).checked) : $(id).value); } catch (_) {}
      socialTick = 1; updateSocialSummary();
    }));
    window.addEventListener('resize', drawSocialPreview);
    $('social-graphics').addEventListener('click', () => task(socialGraphics));
    $('social-track').addEventListener('click', () => task(async () => {
      if (!bridgeReady) await connect();
      const frame = await loadFrame(state.transcript);
      const result = await service.applySocialCaptions(state.transcript, socialOptions(frame, socialStyle()));
      status(result.count + ' kısa altyazı yeni bir altyazı kanalına eklendi. Görünümü Premiere’ın Essential Graphics panelinden ayarlayabilirsin.');
    }));
    try { SOCIAL_IDS.forEach(id => { const v = localStorage.getItem('ka-' + id); if (v === null) return; if ($(id).type === 'checkbox') $(id).checked = v === 'true'; else if ($(id).tagName !== 'SELECT' || Array.from($(id).options).some(o => o.value === v)) $(id).value = v; }); } catch (_) {}
  }
  function wire() {
    document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => { document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b === button)); document.querySelectorAll('.page').forEach(p => p.classList.toggle('hidden', p.id !== 'page-' + button.dataset.page)); $('context').classList.toggle('hidden', button.dataset.page === 'about'); const sep = button.dataset.page === 'separate'; document.querySelector('.device-toolbar').classList.toggle('hidden', sep); $('tracks-title').textContent = sep ? 'Ayrılacak ses izleri' : 'Konuşma ses izleri'; $('tracks-note').textContent = sep ? 'Karışık ses hangi izdeyse onu seç' : 'Müzik izini seçme'; updateEditor(); if (button.dataset.page === 'captions' && !bridgeReady && window.__adobe_cep__) task(async () => { await connect(); }); }));
    MODES.forEach(mode => $('range-' + mode).addEventListener('click', () => { if (mode === state.mode || state.busy) return; state.mode = mode; showMode(); resetSelection(); task(async () => { try { await readSelection(true); } catch (error) { selectionError(error, false); } }); }));
    $('refresh').addEventListener('click', () => task(async () => { try { await readSelection(true); } catch (error) { selectionError(error, false); } }));
    $('processor').addEventListener('change', () => updateProcessor(true));
    $('line-mode').addEventListener('change', updateLineMode); $('line-length').addEventListener('change', updateLineMode);
    $('auto-threshold').addEventListener('change', () => { $('threshold-field').classList.toggle('hidden', $('auto-threshold').checked); invalidateAnalysis(); });
    ['minimum', 'before', 'after', 'threshold'].forEach(id => $(id).addEventListener('change', invalidateAnalysis));
    $('tracks').addEventListener('change', () => { if (state.silence || state.transcript) { clearResults(); status('Ses izi seçimi değişti. Yeni analiz oluştur.'); } });
    const presets = { natural: [600, 120, 180], fast: [350, 80, 120], podcast: [900, 150, 250] };
    document.querySelectorAll('.preset').forEach(button => button.addEventListener('click', () => { document.querySelectorAll('.preset').forEach(b => b.classList.toggle('selected', b === button)); const p = presets[button.dataset.preset]; $('minimum').value = p[0]; $('before').value = p[1]; $('after').value = p[2]; invalidateAnalysis(); }));
    $('analyze').addEventListener('click', () => task(async () => { await ensureSelection(); state.silence = null; $('silence-result').classList.add('hidden'); state.silence = await service.analyze(state.snapshot, indexes(), settings(), processor()); renderCuts(); $('silence-result').scrollIntoView({ behavior: 'smooth', block: 'start' }); status(state.silence.warning || state.silence.cuts.length + ' kesim önerisi hazır · ' + processor().toUpperCase() + ' · eşik ' + state.silence.threshold.toFixed(0) + ' dB.'); }));
    $('toggle-cuts').addEventListener('click', () => { const enable = !state.silence.cuts.every(c => c.enabled); state.silence.cuts.forEach(c => { c.enabled = enable; }); renderCuts(); });
    $('apply-cuts').addEventListener('click', () => task(async () => {
      const result = await service.applyCutsInPlace(state.silence);
      const fps = state.silence.expected.fps, summary = result.applied + ' kesim uygulandı · ' + duration(result.removedFrames / fps) + ' kısaldı' + '.';
      clearResults(); state.snapshot = null;
      if (state.mode !== 'track') { state.mode = 'inout'; showMode(); }
      try { await readSelection(false, true); } catch (error) { selectionError(error, true); }
      if (result.problem) status(result.problem + ' ' + summary + ' Geri almak için Premiere’da Ctrl+Z.', true); else status(summary + ' Geri almak için Premiere’da Ctrl+Z.');
    }));
    $('apply-new').addEventListener('click', () => task(async () => { await service.applyCuts(state.silence); state.mode = 'inout'; showMode(); await readSelection(false); status('Yeni sekans oluşturuldu. Özgün sekans değişmedi.'); }));
    $('transcribe').addEventListener('click', () => task(runTranscribe));
    $('regenerate').addEventListener('click', regenerate);
    $('restore-work').addEventListener('click', () => { if (!savedWork || !state.snapshot || String(savedWork.expected.sequenceID) !== String(state.snapshot.sequenceID)) return; state.transcript = savedWork; state.history = []; $('saved-work').classList.add('hidden'); renderCaptions(); openEditor(); status('Kaydedilmiş altyazı çalışması açıldı.'); });
    $('caption-search').addEventListener('input', () => renderCaptions());
    $('editor-toggle').addEventListener('click', () => { showSettings = !showSettings; updateEditor(); if (showSettings) window.scrollTo(0, 0); });
    $('shortcuts-toggle').addEventListener('click', () => $('shortcut-list').classList.toggle('hidden'));
    window.addEventListener('resize', () => $('captions').querySelectorAll('textarea').forEach(autosize));
    $('caption-undo').addEventListener('click', () => { if (!state.history.length) return; state.transcript.captions = JSON.parse(state.history.pop()); renderCaptions(); });
    $('apply-captions').addEventListener('click', () => task(async () => { if (state.transcript.applied && !$('allow-repeat').checked) throw new Error('Yeniden uygulamak için yeni katman oluşturma seçeneğini işaretle.'); await service.applyCaptions(state.transcript); $('allow-repeat').checked = false; renderCaptions(); status('Altyazılar Premiere sekansına eklendi.'); }));
    $('save-srt').addEventListener('click', () => task(async () => {
      const result = window.cep.fs.showSaveDialogEx(window.KAi18n.t('Altyazıyı kaydet'), '', ['srt'], window.KAi18n.lang() === 'en' ? 'captions.srt' : 'altyazi.srt');
      if (!result || result.err !== 0 || !result.data) return;
      const target = /\.srt$/i.test(result.data) ? result.data : result.data + '.srt';
      fs.writeFileSync(target, '\ufeff' + captionModule().toSrt(state.transcript.captions), 'utf8'); status('SRT dosyası kaydedildi.');
    }));
    $('separate').addEventListener('click', () => task(async () => {
      await ensureSelection();
      $('sep-result').classList.add('hidden');
      const outputs = { voice: $('sep-voice').checked, music: $('sep-music').checked };
      const result = await service.separate(state.snapshot, indexes(), $('sep-model').value, outputs, { muteSources: $('sep-mute').checked, addTracks: $('sep-addtracks').checked });
      const lines = [result.model + ' · ' + duration(result.duration) + ' ses ' + duration(result.seconds) + ' içinde ayrıldı.'];
      result.placed.forEach(p => lines.push(p.label + ' → ' + p.track));
      if (result.added) lines.push(result.added + ' yeni ses kanalı eklendi.');
      if (result.inBinOnly) lines.push(result.inBinOnly + ' dosya için boş kanal yok; Project panelinde “' + result.bin + '” klasöründe.');
      if (result.muted.length) lines.push('Sessize alınan kaynak izler: ' + result.muted.join(', ') + ' (M düğmesinden geri açabilirsin).');
      if (result.note) lines.push(result.note);
      $('sep-result').replaceChildren(...lines.map(l => node('div', l)));
      $('sep-result').classList.remove('hidden');
      status('Ayırma tamamlandı · ' + result.model + '. Geri almak için Premiere’da Ctrl+Z.');
      try { await readSelection(false, true); } catch (error) { selectionError(error, true); }
    }));
    ['sep-model', 'sep-voice', 'sep-music', 'sep-mute', 'sep-addtracks'].forEach(id => $(id).addEventListener('change', () => { try { localStorage.setItem('ka-' + id, $(id).type === 'checkbox' ? String($(id).checked) : $(id).value); } catch (_) {} }));
    wireSocial();
    $('cancel').addEventListener('click', () => { service.cancel(); status('İptal bekleniyor. Premiere ses aktarımı sürüyorsa bittikten sonra duracak.'); });
    $('open-log').addEventListener('click', () => { $('log-view').classList.toggle('hidden'); });
    window.addEventListener('beforeunload', () => { persist(); if (service) service.cancel(); });
  }
  try {
    if (!window.__adobe_cep__) throw new Error('Kurgu Atölyesi yalnızca Premiere Pro içindeki Extensions menüsünden açılır.');
    // Settings saved under the former name (ecd-…) carry over once.
    try { if (localStorage.getItem('ka-migrated') === null) { Object.keys(localStorage).filter(k => k.startsWith('ecd-')).forEach(k => { if (localStorage.getItem('ka-' + k.slice(4)) === null) localStorage.setItem('ka-' + k.slice(4), localStorage.getItem(k)); }); localStorage.setItem('ka-migrated', '1'); } } catch (_) {}
    wire();
    $('runtime-status').textContent = 'İşlem başlatıldığında kontrol edilir';
    try { $('processor').value = localStorage.getItem('ka-processor') === 'gpu' ? 'gpu' : 'cpu'; } catch (_) {}
    try { $('line-mode').value = localStorage.getItem('ka-line-mode') === 'fixed' ? 'fixed' : 'auto'; const n = Number(localStorage.getItem('ka-line-length')); if (n >= 12 && n <= 80) $('line-length').value = n; } catch (_) {}
    updateLineMode();
    try { ['sep-model', 'sep-voice', 'sep-music', 'sep-mute', 'sep-addtracks'].forEach(id => { const v = localStorage.getItem('ka-' + id); if (v === null) return; if ($(id).type === 'checkbox') $(id).checked = v === 'true'; else if (Array.from($(id).options).some(o => o.value === v)) $(id).value = v; }); } catch (_) {}
    try { const m = localStorage.getItem('ka-range-mode'); if (MODES.includes(m)) state.mode = m; } catch (_) {}
    showMode();
    updateProcessor();
    // No evalScript, host loading, timers or GPU process during panel/startup restore.
    // Every native operation must originate from an explicit user action.
    $('processor').addEventListener('change', () => {
      if (processor() !== 'gpu') return;
      task(async () => {
        hardware = await service.devices();
        $('gpu-status').textContent = hardware.available ? hardware.adapter : 'Kullanılamıyor · CPU seçebilirsin';
        updateProcessor();
      });
    });
    // Expose the real service only for the local developer console; no web/server endpoint.
    window.kaDiagnostics = { version: '1.1.0', runtime: () => service ? service.runtime() : { ready: false, deferred: true }, host, connect };
  } catch (error) { status(error.message, true); }
})();
