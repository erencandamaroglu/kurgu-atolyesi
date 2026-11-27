'use strict';
// Draws word-by-word caption graphics on a canvas (transparent background, full sequence frame).
(function () {
  const FONTS = {
    segoe: (px) => '900 ' + px + 'px "Segoe UI Black", "Segoe UI", sans-serif',
    arialblack: (px) => '900 ' + px + 'px "Arial Black", Arial, sans-serif',
    impact: (px) => '400 ' + px + 'px Impact, "Arial Black", sans-serif',
    bahnschrift: (px) => '700 ' + px + 'px Bahnschrift, "Segoe UI", sans-serif',
    verdana: (px) => '700 ' + px + 'px Verdana, sans-serif',
    trebuchet: (px) => '700 ' + px + 'px "Trebuchet MS", sans-serif',
    georgia: (px) => '700 ' + px + 'px Georgia, serif'
  };
  function pixels(W, H, style) { return Math.max(8, Math.round(Math.min(W, H) * Number(style.size) / 100)); }
  function font(style, px) { return (FONTS[style.font] || FONTS.segoe)(px); }
  // Greedy line layout inside 86 % of the frame width.
  function layout(ctx, W, words, px, style) {
    const box = style && style.mode === 'box', pop = style && style.pop;
    const space = ctx.measureText(' ').width + (box ? px * 0.45 : 0) + (pop ? px * 0.12 : 0), max = W * (box ? 0.82 : 0.86), lines = [];
    let line = null;
    words.forEach((text, index) => {
      const w = ctx.measureText(text).width;
      if (line && line.width + space + w > max) line = null;
      if (!line) { line = { words: [], width: 0 }; lines.push(line); }
      line.width += (line.words.length ? space : 0) + w;
      line.words.push({ text, w, index });
    });
    return { lines, space, lineHeight: px * (box ? 1.34 : 1.18) };
  }
  function luminance(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 1;
    const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // words: texts already in display form; active: index of the spoken word (-1: none)
  function draw(ctx, W, H, words, active, style) {
    ctx.clearRect(0, 0, W, H);
    if (!words.length) return;
    const px = pixels(W, H, style);
    ctx.save();
    ctx.font = font(style, px); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    const L = layout(ctx, W, words, px, style), mode = style.mode || 'color';
    const total = L.lines.length * L.lineHeight;
    let y = H * Number(style.position) / 100 - total / 2 + L.lineHeight / 2;
    y = Math.min(Math.max(y, L.lineHeight / 2 + px * 0.2), H - total + L.lineHeight / 2 - px * 0.2);
    const boxText = luminance(style.highlight) > 0.45 ? '#111111' : '#ffffff';
    L.lines.forEach(line => {
      let x = (W - line.width) / 2;
      line.words.forEach(word => {
        const on = word.index === active && mode !== 'none';
        ctx.save();
        if (on && style.pop) { const cx = x + word.w / 2; ctx.translate(cx, y); ctx.scale(1.12, 1.12); ctx.translate(-cx, -y); }
        if (on && mode === 'box') {
          const padX = px * 0.2, h = px * 1.16;
          if (style.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = px * 0.18; ctx.shadowOffsetY = px * 0.05; }
          ctx.fillStyle = style.highlight; roundRect(ctx, x - padX, y - h / 2, word.w + padX * 2, h, px * 0.2); ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.fillStyle = boxText; ctx.fillText(word.text, x, y);
        } else {
          if (style.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = px * 0.14; ctx.shadowOffsetY = px * 0.06; }
          if (style.outline) { ctx.lineWidth = px * 0.16; ctx.strokeStyle = '#000000'; ctx.strokeText(word.text, x, y); ctx.shadowColor = 'transparent'; }
          ctx.fillStyle = on && mode === 'color' ? style.highlight : style.color;
          ctx.fillText(word.text, x, y);
        }
        ctx.restore();
        x += word.w + L.space;
      });
      y += L.lineHeight;
    });
    ctx.restore();
  }
  // Group check for the planner: the words must fit on at most two lines of the frame.
  function fitter(W, H, style) {
    const ctx = document.createElement('canvas').getContext('2d'), px = pixels(W, H, style);
    ctx.font = font(style, px);
    return texts => layout(ctx, W, texts, px, style).lines.length <= 2;
  }
  window.KASocial = { draw, fitter, FONTS };
})();
