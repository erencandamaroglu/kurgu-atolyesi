'use strict';
// Caption timeline strip: audio waveform with caption blocks on top; block edges can be dragged.
// Times are sequence seconds (same as caption.start/end). Browser-only, no Node access.
(function () {
  const EDGE_PX = 6, SNAP_PX = 7, MIN_BLOCK = 0.1, MIN_SPAN = 1.5;

  function CaptionTimeline(canvas, hooks) {
    this.canvas = canvas; this.hooks = hooks;
    this.ctx = canvas.getContext('2d');
    this.wave = null; this.range = [0, 1]; this.view = [0, 1];
    this.playhead = -1; this.current = -1; this.selected = -1;
    this.drag = null; this.hover = null;
    canvas.addEventListener('mousedown', e => this.onDown(e));
    canvas.addEventListener('mousemove', e => { if (!this.drag) this.onHover(e); });
    canvas.addEventListener('mouseleave', () => { if (!this.drag) { this.hover = null; this.draw(); } });
    canvas.addEventListener('wheel', e => this.onWheel(e), { passive: false });
    window.addEventListener('mousemove', e => { if (this.drag) this.onMove(e); });
    window.addEventListener('mouseup', e => { if (this.drag) this.onUp(e); });
    if (window.ResizeObserver) new ResizeObserver(() => this.draw()).observe(canvas);
  }

  CaptionTimeline.prototype.captions = function () { const job = this.hooks.job(); return job ? job.captions : []; };

  // wave: { levels (dB), stepSeconds, start (sequence seconds), duration }
  CaptionTimeline.prototype.load = function (wave, start, end) {
    const keep = this.wave && this.range[0] === start && this.range[1] === end;
    this.wave = wave; this.range = [start, end];
    if (!keep) this.view = [start, end];
    this.draw();
  };
  CaptionTimeline.prototype.setPlayhead = function (seconds) {
    if (Math.abs(seconds - this.playhead) < 0.004) return;
    this.playhead = seconds;
    // Follow playback: page the view when the playhead leaves it.
    const [a, b] = this.view, span = b - a;
    if (seconds >= this.range[0] && seconds <= this.range[1] && !this.drag && (seconds < a || seconds > b)) {
      const start = Math.min(Math.max(this.range[0], seconds - span * 0.1), this.range[1] - span);
      this.view = [start, start + span];
    }
    this.draw();
  };
  CaptionTimeline.prototype.setCurrent = function (index) { if (index !== this.current) { this.current = index; this.draw(); } };
  CaptionTimeline.prototype.select = function (index, reveal) {
    this.selected = index;
    const c = this.captions()[index];
    if (reveal && c) {
      const [a, b] = this.view, span = b - a;
      if (c.start < a || c.end > b) { const mid = (c.start + c.end) / 2, start = Math.min(Math.max(this.range[0], mid - span / 2), this.range[1] - span); this.view = [start, start + span]; }
    }
    this.draw();
  };

  CaptionTimeline.prototype.size = function () {
    const dpr = window.devicePixelRatio || 1, w = Math.max(10, this.canvas.clientWidth), h = Math.max(10, this.canvas.clientHeight);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) { this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  };
  CaptionTimeline.prototype.x = function (t, w) { return (t - this.view[0]) / (this.view[1] - this.view[0]) * w; };
  CaptionTimeline.prototype.t = function (x, w) { return this.view[0] + x / w * (this.view[1] - this.view[0]); };
  CaptionTimeline.prototype.local = function (e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width }; };

  // Draggable edges. A shared edge (block end == next block start) moves both blocks.
  CaptionTimeline.prototype.edges = function () {
    const list = this.captions(), out = [];
    list.forEach((c, i) => {
      const next = list[i + 1];
      if (next && Math.abs(next.start - c.end) < 0.002) out.push({ time: c.end, left: i, right: i + 1 });
      else out.push({ time: c.end, left: i, right: -1 });
      const prev = list[i - 1];
      if (!prev || Math.abs(prev.end - c.start) >= 0.002) out.push({ time: c.start, left: -1, right: i });
    });
    return out;
  };
  CaptionTimeline.prototype.edgeAt = function (x, w) {
    let best = null, dist = EDGE_PX + 1;
    this.edges().forEach(edge => { const d = Math.abs(this.x(edge.time, w) - x); if (d < dist) { dist = d; best = edge; } });
    return best;
  };
  CaptionTimeline.prototype.blockAt = function (time) { return this.captions().findIndex(c => time >= c.start && time < c.end); };
  CaptionTimeline.prototype.limits = function (edge) {
    const list = this.captions();
    let lo = this.range[0], hi = this.range[1];
    if (edge.left >= 0) lo = Math.max(lo, list[edge.left].start + MIN_BLOCK); else if (list[edge.right - 1]) lo = Math.max(lo, list[edge.right - 1].end);
    if (edge.right >= 0) hi = Math.min(hi, list[edge.right].end - MIN_BLOCK); else if (list[edge.left + 1]) hi = Math.min(hi, list[edge.left + 1].start);
    return [lo, hi];
  };
  CaptionTimeline.prototype.snap = function (time, edge, w, free) {
    if (free) return time;
    const list = this.captions(), candidates = [];
    [edge.left, edge.right].forEach(i => { if (i >= 0 && Array.isArray(list[i].words)) list[i].words.forEach(word => candidates.push(word.start, word.end)); });
    let best = time, dist = SNAP_PX / w * (this.view[1] - this.view[0]);
    candidates.forEach(c => { if (Math.abs(c - time) < dist) { dist = Math.abs(c - time); best = c; } });
    return best;
  };

  CaptionTimeline.prototype.onHover = function (e) {
    const p = this.local(e), edge = this.edgeAt(p.x, p.w);
    this.canvas.style.cursor = edge ? 'ew-resize' : (this.view[1] - this.view[0] < this.range[1] - this.range[0] - 0.01 ? 'grab' : 'pointer');
    const key = edge ? edge.left + ':' + edge.right : null;
    if (key !== this.hover) { this.hover = key; this.draw(); }
  };
  CaptionTimeline.prototype.onDown = function (e) {
    if (e.button !== 0 || !this.wave) return;
    e.preventDefault();
    const p = this.local(e), edge = this.edgeAt(p.x, p.w);
    if (edge) {
      this.hooks.beforeChange();
      const list = this.captions();
      this.drag = { kind: 'edge', edge, limits: this.limits(edge), original: [edge.left >= 0 ? list[edge.left].end : null, edge.right >= 0 ? list[edge.right].start : null] };
    } else this.drag = { kind: 'pan', x: p.x, view: this.view.slice(), moved: false };
  };
  CaptionTimeline.prototype.onMove = function (e) {
    const p = this.local(e), d = this.drag;
    if (d.kind === 'edge') {
      let time = this.snap(this.t(p.x, p.w), d.edge, p.w, e.altKey);
      time = Math.min(Math.max(time, d.limits[0]), d.limits[1]);
      const list = this.captions();
      if (d.edge.left >= 0) list[d.edge.left].end = time;
      if (d.edge.right >= 0) list[d.edge.right].start = time;
      d.edge.time = time; d.moved = true;
      this.hooks.preview(d.edge, time);
      this.draw();
    } else {
      const dt = (p.x - d.x) / p.w * (d.view[1] - d.view[0]);
      if (Math.abs(p.x - d.x) > 3) d.moved = true;
      if (d.moved) { const span = d.view[1] - d.view[0], start = Math.min(Math.max(this.range[0], d.view[0] - dt), this.range[1] - span); this.view = [start, start + span]; this.canvas.style.cursor = 'grabbing'; this.draw(); }
    }
  };
  CaptionTimeline.prototype.onUp = function (e) {
    const d = this.drag; this.drag = null;
    const p = this.local(e);
    if (d.kind === 'edge') { if (d.moved) this.hooks.changed(d.edge.time); else this.hooks.cancelChange(); return; }
    this.canvas.style.cursor = 'pointer';
    if (!d.moved && p.x >= 0 && p.x <= p.w) { const time = this.t(p.x, p.w), index = this.blockAt(time); this.hooks.seek(time); if (index >= 0) this.hooks.selectRow(index); }
  };
  CaptionTimeline.prototype.onWheel = function (e) {
    if (!this.wave) return;
    e.preventDefault();
    const p = this.local(e), [a, b] = this.view, span = b - a, full = this.range[1] - this.range[0];
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      const shift = (e.deltaX || e.deltaY) / p.w * span, start = Math.min(Math.max(this.range[0], a + shift), this.range[1] - span);
      this.view = [start, start + span];
    } else {
      const anchor = this.t(p.x, p.w), factor = e.deltaY > 0 ? 1.25 : 0.8, next = Math.min(full, Math.max(Math.min(MIN_SPAN, full), span * factor));
      let start = anchor - (anchor - a) / span * next; start = Math.min(Math.max(this.range[0], start), this.range[1] - next);
      this.view = [start, start + next];
    }
    this.draw();
  };

  function clockLabel(seconds) { const s = Math.max(0, seconds); return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }

  CaptionTimeline.prototype.draw = function () {
    const { w, h } = this.size(), ctx = this.ctx, list = this.captions();
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#101414'; ctx.fillRect(0, 0, w, h);
    if (!this.wave) { ctx.fillStyle = '#6f7873'; ctx.font = '11px Segoe UI, Arial'; ctx.fillText(window.KAi18n ? window.KAi18n.t('Ses dalga biçimi bu çalışma için bulunamadı.') : 'Ses dalga biçimi bu çalışma için bulunamadı.', 10, h / 2); return; }
    const top = 18, ruler = 14, waveH = h - top - ruler, mid = top + waveH / 2;
    // blocks
    list.forEach((c, i) => {
      const x1 = this.x(c.start, w), x2 = this.x(c.end, w);
      if (x2 < 0 || x1 > w) return;
      const active = i === this.selected, playing = i === this.current;
      ctx.fillStyle = c.hidden ? 'rgba(140,140,140,0.10)' : active ? 'rgba(201,237,136,0.26)' : playing ? 'rgba(201,237,136,0.18)' : (i % 2 ? 'rgba(201,237,136,0.07)' : 'rgba(201,237,136,0.12)');
      ctx.fillRect(x1, 0, x2 - x1, h - ruler);
      ctx.fillStyle = c.hidden ? '#3a3f3e' : active ? '#c9ed88' : '#56663f';
      ctx.fillRect(x1, 0, x2 - x1, top - 2);
      ctx.save(); ctx.beginPath(); ctx.rect(x1 + 3, 0, Math.max(0, x2 - x1 - 6), top); ctx.clip();
      ctx.fillStyle = active ? '#1d2614' : '#e6eadf'; ctx.font = '10px Segoe UI, Arial'; ctx.textBaseline = 'middle';
      ctx.fillText((c.hidden ? '⊘ ' : '') + c.text.replace(/\s+/g, ' '), x1 + 4, (top - 2) / 2);
      ctx.restore();
      // word starts
      if (Array.isArray(c.words)) { ctx.fillStyle = 'rgba(230,234,223,0.28)'; c.words.forEach(word => { const x = this.x(word.start, w); if (x > x1 + 1 && x < x2 - 1) ctx.fillRect(x, h - ruler - 5, 1, 5); }); }
    });
    // waveform
    const levels = this.wave.levels, step = this.wave.stepSeconds;
    ctx.fillStyle = '#7f9a76';
    for (let x = 0; x < w; x++) {
      const t0 = this.t(x, w) - this.wave.start, t1 = this.t(x + 1, w) - this.wave.start;
      let i0 = Math.floor(t0 / step), i1 = Math.max(i0 + 1, Math.ceil(t1 / step));
      if (i1 <= 0 || i0 >= levels.length) continue;
      i0 = Math.max(0, i0); i1 = Math.min(levels.length, i1);
      let db = -120; for (let i = i0; i < i1; i++) if (levels[i] > db) db = levels[i];
      const amp = Math.max(1, Math.min(1, Math.pow(10, db / 32)) * (waveH - 4));
      ctx.fillRect(x, mid - amp / 2, 1, amp);
    }
    // edges
    this.edges().forEach(edge => {
      const x = this.x(edge.time, w); if (x < -2 || x > w + 2) return;
      const hot = this.hover === edge.left + ':' + edge.right || (this.drag && this.drag.edge === edge);
      ctx.fillStyle = hot ? '#e8ffbd' : 'rgba(201,237,136,0.75)';
      ctx.fillRect(Math.round(x) - (hot ? 1 : 0), 0, hot ? 3 : 1, h - ruler);
      ctx.fillRect(Math.round(x) - 3, 0, 7, 4);
    });
    // ruler
    ctx.fillStyle = '#161b1b'; ctx.fillRect(0, h - ruler, w, ruler);
    const span = this.view[1] - this.view[0], steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
    const tick = steps.find(s => s / span * w >= 55) || 600;
    ctx.fillStyle = '#7d8682'; ctx.font = '9px Consolas, monospace'; ctx.textBaseline = 'middle';
    for (let t = Math.ceil(this.view[0] / tick) * tick; t <= this.view[1]; t += tick) { const x = this.x(t, w); ctx.fillRect(x, h - ruler, 1, 3); ctx.fillText(clockLabel(t - this.range[0]), x + 3, h - ruler / 2 + 1); }
    // playhead
    if (this.playhead >= this.view[0] && this.playhead <= this.view[1]) { const x = this.x(this.playhead, w); ctx.fillStyle = '#ff6b5a'; ctx.fillRect(Math.round(x), 0, 1, h); ctx.beginPath(); ctx.moveTo(x - 4, 0); ctx.lineTo(x + 4, 0); ctx.lineTo(x, 5); ctx.fill(); }
    // drag readout
    if (this.drag && this.drag.kind === 'edge') { const x = this.x(this.drag.edge.time, w), label = clockLabel(this.drag.edge.time - this.range[0]) + '.' + String(Math.round(((this.drag.edge.time - this.range[0]) % 1) * 100)).padStart(2, '0'); ctx.font = '10px Consolas, monospace'; const tw = ctx.measureText(label).width + 8, bx = Math.min(Math.max(0, x - tw / 2), w - tw); ctx.fillStyle = '#e8ffbd'; ctx.fillRect(bx, top, tw, 14); ctx.fillStyle = '#1d2614'; ctx.fillText(label, bx + 4, top + 7); }
  };

  window.KACaptionTimeline = CaptionTimeline;
})();
