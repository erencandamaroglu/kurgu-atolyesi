'use strict';
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const { keptRanges } = require('./audio');

function children(node, name) { return Array.from(node.childNodes || []).filter(n => n.nodeType === 1 && (!name || n.nodeName === name)); }
function child(node, name) { return children(node, name)[0] || null; }
function value(node, name) { const n = child(node, name); return n ? n.textContent : ''; }
function set(node, name, text) {
  let n = child(node, name);
  if (!n) { n = node.ownerDocument.createElement(name); node.appendChild(n); }
  while (n.firstChild) n.removeChild(n.firstChild);
  n.appendChild(node.ownerDocument.createTextNode(String(text)));
}
function removeChild(node, name) { children(node, name).forEach(n => node.removeChild(n)); }
function parseXml(text) {
  if (/<!ENTITY|\bSYSTEM\s+["']|\bPUBLIC\s+["']/i.test(text)) throw new Error('Dış kaynak içeren timeline XML dosyası işlenemez.');
  const doc = new DOMParser({ onError: (level, message) => { if (level !== 'warning') throw new Error('Premiere timeline XML okunamadı: ' + message); } }).parseFromString(text, 'application/xml');
  const root = doc.documentElement;
  if (!root || root.nodeName !== 'xmeml') throw new Error('Premiere FCP7 XML çıktısı bekleniyordu.');
  return doc;
}

function cutTimeline(xml, range, cuts, name) {
  const doc = parseXml(xml);
  const sequence = child(doc.documentElement, 'sequence');
  if (!sequence) throw new Error('XML içinde ana sekans bulunamadı.');
  const sequenceRate = child(sequence, 'rate');
  const xmlFps = Number(sequenceRate && value(sequenceRate, 'timebase')) * (sequenceRate && value(sequenceRate, 'ntsc') === 'TRUE' ? 1000 / 1001 : 1);
  if (!Number.isFinite(xmlFps) || Math.abs(xmlFps - range.fps) > 0.001) throw new Error('XML kare hızı seçili sekansla eşleşmiyor.');
  const kept = keptRanges(range.startFrame, range.endFrame, cuts);
  const media = child(sequence, 'media');
  if (!media) throw new Error('Sekans medya bilgisi bulunamadı.');
  if (sequence.getElementsByTagName('sequence').length) throw new Error('İç içe veya multicam sekans ilk sürümde kesilemez.');
  if (sequence.getElementsByTagName('transitionitem').length) throw new Error('Geçiş efekti bulunan sekans ilk sürümde kesilemez. Önce geçişsiz bir kopya kullan.');
  if (sequence.getElementsByTagName('keyframe').length) throw new Error('Anahtar kareli efekt bulunan sekans ilk sürümde kesilemez; animasyonun zamanını korumak için işlem durduruldu.');
  if (sequence.getElementsByTagName('generatoritem').length) throw new Error('Grafik veya jeneratör bulunan sekans ilk sürümde kesilemez.');
  const effects = Array.from(sequence.getElementsByTagName('effect'));
  if (effects.some(e => /speed|time\s*remap|timeremap|variable/i.test(value(e, 'effectid') + ' ' + value(e, 'name')))) throw new Error('Hızı değiştirilmiş klipler ilk sürümde kesilemez.');

  // Resolve file references before deleting the clip that originally defined them.
  const files = new Map();
  Array.from(doc.getElementsByTagName('file')).forEach(file => {
    const id = file.getAttribute('id');
    if (id && child(file, 'pathurl')) files.set(id, file.cloneNode(true));
  });
  const outputClips = [];
  let total = kept.reduce((sum, k) => sum + k.end - k.start, 0);
  ['video', 'audio'].forEach(type => {
    const section = child(media, type);
    if (!section) return;
    children(section, 'track').forEach((track, trackIndex) => {
      const sourceClips = children(track, 'clipitem');
      children(track).filter(n => ['clipitem', 'transitionitem', 'generatoritem'].includes(n.nodeName)).forEach(n => track.removeChild(n));
      let offset = 0;
      kept.forEach((keep, keepIndex) => {
        sourceClips.forEach(original => {
          const start = Number(value(original, 'start')), end = Number(value(original, 'end'));
          const sourceIn = Number(value(original, 'in')), sourceOut = Number(value(original, 'out'));
          if (![start, end, sourceIn, sourceOut].every(Number.isFinite) || start < 0 || end <= start) throw new Error('Timeline içinde desteklenmeyen klip zamanı var.');
          const a = Math.max(start, keep.start), b = Math.min(end, keep.end);
          if (a >= b) return;
          if (value(original, 'enabled') === 'FALSE') return;
          if (child(original, 'sequence')) throw new Error('İç içe sekans desteklenmiyor.');
          const clone = original.cloneNode(true);
          clone.setAttribute('id', 'ka-' + type + '-' + trackIndex + '-' + keepIndex + '-' + outputClips.length);
          // FCP7 exporters vary in source frame units. Recover the linear mapping
          // from the original source span; native preflight rejects speed changes.
          const ratio = (sourceOut - sourceIn) / (end - start);
          if (!(ratio > 0)) throw new Error('Kaynak klibin zaman aralığı geçersiz.');
          const sourceUnitsPerSecond = range.fps * ratio;
          const originalTicksIn = value(original, 'pproTicksIn');
          const originalTicksOut = value(original, 'pproTicksOut');
          const sourceTicksIn = originalTicksIn !== '' ? Number(originalTicksIn) : sourceIn / sourceUnitsPerSecond * 254016000000;
          const ticksPerSequenceFrame = originalTicksIn !== '' && originalTicksOut !== '' ? (Number(originalTicksOut) - Number(originalTicksIn)) / (end - start) : 254016000000 / range.fps;
          if (!Number.isFinite(sourceTicksIn) || !(ticksPerSequenceFrame > 0)) throw new Error('Kaynak zaman bilgisi geçersiz.');
          set(clone, 'start', offset + a - keep.start);
          set(clone, 'end', offset + b - keep.start);
          set(clone, 'in', Math.round(sourceIn + (a - start) * ratio));
          set(clone, 'out', Math.round(sourceIn + (b - start) * ratio));
          set(clone, 'pproTicksIn', Math.round(sourceTicksIn + (a - start) * ticksPerSequenceFrame));
          set(clone, 'pproTicksOut', Math.round(sourceTicksIn + (b - start) * ticksPerSequenceFrame));
          const file = child(clone, 'file');
          if (!file) throw new Error('Grafik veya kaynağı olmayan bir klip işlenemiyor.');
          if (!child(file, 'pathurl')) {
            const definition = files.get(file.getAttribute('id'));
            if (!definition) throw new Error('Bir klibin kaynak dosyası çözümlenemedi.');
            clone.replaceChild(definition.cloneNode(true), file);
          }
          const reference = child(clone, 'file');
          reference.setAttribute('id', 'file-' + clone.getAttribute('id'));
          removeChild(clone, 'link'); removeChild(clone, 'marker');
          track.appendChild(clone);
          outputClips.push({ clone, type, trackIndex, source: value(reference, 'pathurl'), a, b, keepIndex });
        });
        offset += keep.end - keep.start;
      });
      // These describe the original track; imported tracks should remain editable.
      removeChild(track, 'locked');
    });
  });
  if (!outputClips.length) throw new Error('Seçili aralıkta aktarılabilecek klip yok.');

  // Rebuild A/V links using the original source and surviving interval.
  outputClips.forEach(item => {
    const group = outputClips.filter(other => other.source === item.source && other.a === item.a && other.b === item.b && other.keepIndex === item.keepIndex);
    group.forEach(other => {
      const link = doc.createElement('link');
      set(link, 'linkclipref', other.clone.getAttribute('id'));
      set(link, 'mediatype', other.type);
      set(link, 'trackindex', other.trackIndex + 1);
      const track = other.clone.parentNode;
      set(link, 'clipindex', children(track, 'clipitem').indexOf(other.clone) + 1);
      item.clone.appendChild(link);
    });
  });
  sequence.setAttribute('id', 'ka-result-' + Date.now());
  ['uuid', 'marker', 'in', 'out'].forEach(tag => removeChild(sequence, tag));
  set(sequence, 'name', name);
  set(sequence, 'duration', total);
  const timecode = child(sequence, 'timecode');
  if (timecode) { set(timecode, 'string', '00:00:00:00'); set(timecode, 'frame', 0); }
  return { xml: new XMLSerializer().serializeToString(doc), frames: total, clips: outputClips.length, kept };
}

module.exports = { cutTimeline, parseXml };
