/* Kurgu Atölyesi host bridge. ExtendScript ES3; all calls originate in the CEP panel. */
if (!$._KA) $._KA = {};
(function (api) {
    var TICKS = 254016000000;
    function fail(message) { throw new Error(message); }
    function encode(v) {
        if (v === null || typeof v === 'undefined') return 'null';
        if (typeof v === 'string') return '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/[\u0000-\u001f]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }) + '"';
        if (typeof v === 'number') return isFinite(v) ? String(v) : 'null';
        if (typeof v === 'boolean') return v ? 'true' : 'false';
        var parts = [], i;
        if (v instanceof Array) { for (i = 0; i < v.length; i++) parts.push(encode(v[i])); return '[' + parts.join(',') + ']'; }
        for (var k in v) if (v.hasOwnProperty(k)) parts.push(encode(k) + ':' + encode(v[k]));
        return '{' + parts.join(',') + '}';
    }
    function active() {
        if (!app.project || !app.project.activeSequence) fail('Premiere’da bir sekans aç ve timeline’dan klip veya In/Out aralığı seç.');
        return app.project.activeSequence;
    }
    function tick(seconds) { var t = new Time(); t.seconds = seconds; return t; }
    function ticksOf(value) { return Number(value && value.ticks !== undefined ? value.ticks : value || 0); }
    function mediaPath(clip) { try { return clip.projectItem.getMediaPath(); } catch (_) { return ''; } }
    function selectedItems(seq) {
        var selected = seq.getSelection() || [], videos = [], audios = [], i, t, c;
        for (i = 0; i < selected.length; i++) {
            var kind = String(selected[i].mediaType || '').toLowerCase();
            if (kind === 'video') videos.push(selected[i]);
            else if (kind === 'audio') audios.push(selected[i]);
            else {
                var found = false;
                for (t = 0; t < seq.videoTracks.numTracks && !found; t++) {
                    for (c = 0; c < seq.videoTracks[t].clips.numItems; c++) if (String(seq.videoTracks[t].clips[c].nodeId) === String(selected[i].nodeId)) { videos.push(selected[i]); found = true; break; }
                }
                for (t = 0; t < seq.audioTracks.numTracks && !found; t++) {
                    for (c = 0; c < seq.audioTracks[t].clips.numItems; c++) if (String(seq.audioTracks[t].clips[c].nodeId) === String(selected[i].nodeId)) { audios.push(selected[i]); found = true; break; }
                }
            }
        }
        return videos.length ? videos : audios;
    }
    function probe(mode) {
        var seq = active(), pieces = [String(seq.sequenceID), String(seq.timebase), String(seq.end), mode], chosen, i;
        if (mode === 'inout') { pieces.push(String(seq.getInPointAsTime().ticks)); pieces.push(String(seq.getOutPointAsTime().ticks)); }
        else { chosen = selectedItems(seq); for (i = 0; i < chosen.length; i++) pieces.push(String(chosen[i].nodeId) + ':' + chosen[i].start.ticks + ':' + chosen[i].end.ticks + ':' + chosen[i].inPoint.ticks); }
        return { token: pieces.join('|'), appVersion: app.version };
    }
    function collect(seq) {
        var out = [], types = ['video', 'audio'];
        for (var t = 0; t < types.length; t++) {
            var tracks = types[t] === 'video' ? seq.videoTracks : seq.audioTracks;
            for (var a = 0; a < tracks.numTracks; a++) {
                var track = tracks[a], clips = [];
                for (var c = 0; c < track.clips.numItems; c++) {
                    var clip = track.clips[c], speed = 1, reversed = false;
                    try { speed = clip.getSpeed(); reversed = clip.isSpeedReversed(); } catch (_) {}
                    clips.push({ nodeId: String(clip.nodeId), name: clip.name, start: String(clip.start.ticks), end: String(clip.end.ticks), inPoint: String(clip.inPoint.ticks), outPoint: String(clip.outPoint.ticks), path: mediaPath(clip), speed: speed, reversed: reversed, disabled: !!clip.disabled });
                }
                var locked = false, muted = false;
                try { locked = track.isLocked(); } catch (_) {}
                try { muted = track.isMuted(); } catch (_) {}
                out.push({ type: types[t], index: a, name: track.name || ((types[t] === 'audio' ? 'A' : 'V') + (a + 1)), locked: locked, muted: muted, clips: clips });
            }
        }
        return out;
    }
    function trackLabel(type, index) { return (type === 'audio' ? 'A' : 'V') + (index + 1); }
    // Tracks that hold at least one enabled clip, with the span they cover (sequence seconds).
    function filledTracks() {
        var seq = active(), tracks = collect(seq), out = [], i, j;
        for (i = 0; i < tracks.length; i++) {
            var tr = tracks[i], first = null, last = null, count = 0;
            for (j = 0; j < tr.clips.length; j++) {
                if (tr.clips[j].disabled) continue;
                count++;
                var s = Number(tr.clips[j].start), e = Number(tr.clips[j].end);
                if (first === null || s < first) first = s;
                if (last === null || e > last) last = e;
            }
            if (count) out.push({ type: tr.type, index: tr.index, label: trackLabel(tr.type, tr.index), name: tr.name, clips: count, start: first / TICKS, end: last / TICKS, locked: tr.locked });
        }
        return { sequenceID: String(seq.sequenceID), sequenceName: seq.name, tracks: out };
    }
    function snapshot(mode, trackRef) {
        var seq = active(), timebase = Number(seq.timebase), fps = TICKS / timebase;
        if (!(timebase > 0 && fps > 0)) fail('Sekans kare hızı okunamadı.');
        var tracks = collect(seq), start = 0, end = 0, label = '', selection = [];
        if (mode === 'selection') {
            var chosen = selectedItems(seq);
            if (chosen.length !== 1) fail('Timeline’da tek bir video klibi seç. Birden çok klibi işlemek için In/Out aralığı kullan.');
            var clip = chosen[0];
            start = Math.round(ticksOf(clip.start) / timebase); end = Math.round(ticksOf(clip.end) / timebase); label = clip.name;
        } else if (mode === 'inout') {
            var ip = seq.getInPointAsTime(), op = seq.getOutPointAsTime();
            if (!ip || !op || ip.seconds < 0 || op.seconds < 0) fail('Timeline’da I ve O tuşlarıyla başlangıç ve bitiş noktası belirle.');
            start = Math.round(ticksOf(ip) / timebase); end = Math.round(ticksOf(op) / timebase); label = 'In/Out aralığı';
        } else if (mode === 'track') {
            if (!trackRef || (trackRef.type !== 'audio' && trackRef.type !== 'video')) fail('İşlenecek kanalı seç.');
            var picked = null, k, first = null, last = null, firstClip = null;
            for (k = 0; k < tracks.length; k++) if (tracks[k].type === trackRef.type && tracks[k].index === Number(trackRef.index)) picked = tracks[k];
            if (!picked) fail(trackLabel(trackRef.type, Number(trackRef.index)) + ' kanalı bu sekansta yok. Kanal listesinden seç.');
            for (k = 0; k < picked.clips.length; k++) {
                if (picked.clips[k].disabled) continue;
                var cs = Number(picked.clips[k].start), ce = Number(picked.clips[k].end);
                if (first === null || cs < first) { first = cs; firstClip = picked.clips[k]; }
                if (last === null || ce > last) last = ce;
            }
            if (first === null) fail(trackLabel(picked.type, picked.index) + ' kanalında klip yok. Dolu bir kanal seç.');
            start = Math.round(first / timebase); end = Math.round(last / timebase); label = trackLabel(picked.type, picked.index) + ' kanalı · ' + picked.name;
            var trackPath = firstClip ? firstClip.path : '';
        } else fail('Geçerli işlem hedefi seçilmedi.');
        var sequenceEnd = Math.round(Number(seq.end) / timebase);
        if (start < 0 || end <= start || end > sequenceEnd + 1) fail('Seçilen aralık sekans sınırları dışında veya boş.');
        if ((end - start) / fps > 7200) fail('İlk sürümde tek işlem en fazla iki saat olabilir. Daha kısa bir In/Out aralığı seç.');
        var audioTracks = [], recommended = -1;
        for (var i = 0; i < tracks.length; i++) {
            var tr = tracks[i];
            if (tr.type !== 'audio') continue;
            var overlaps = false;
            for (var j = 0; j < tr.clips.length; j++) {
                var item = tr.clips[j];
                if (Number(item.start) < end * timebase && Number(item.end) > start * timebase && !item.disabled) {
                    overlaps = true;
                    if (mode === 'selection' && chosen[0] && item.path && item.path === mediaPath(chosen[0])) recommended = tr.index;
                    if (mode === 'track' && trackRef.type === 'video' && recommended === -1 && item.path && item.path === trackPath) recommended = tr.index;
                }
            }
            if (overlaps) audioTracks.push({ index: tr.index, name: tr.name, muted: tr.muted });
        }
        if (mode === 'track' && trackRef.type === 'audio') { for (var q = 0; q < audioTracks.length; q++) if (audioTracks[q].index === Number(trackRef.index)) recommended = audioTracks[q].index; }
        if (recommended === -1 && audioTracks.length) recommended = audioTracks[0].index;
        var key = encode({ sequenceID: String(seq.sequenceID), timebase: String(seq.timebase), end: String(seq.end), start: start, stop: end, tracks: tracks });
        return { sequenceID: String(seq.sequenceID), sequenceName: seq.name, mode: mode, track: mode === 'track' ? { type: trackRef.type, index: Number(trackRef.index) } : null, label: label, startFrame: start, endFrame: end, fps: fps, ticksPerFrame: timebase, duration: (end - start) / fps, audioTracks: audioTracks, recommendedTrack: recommended, key: key, appVersion: app.version, projectPath: app.project.path || '' };
    }
    function validate(expected) {
        var now = snapshot(expected.mode, expected.track);
        if (now.key !== expected.key) fail('Timeline, seçili klip veya In/Out aralığı değişti. Seçimi yeniden oku ve tekrar analiz et.');
        return active();
    }
    function assertPath(filePath, extension) {
        if (!filePath || filePath.indexOf('..') !== -1 || filePath.slice(-extension.length).toLowerCase() !== extension) fail('Geçersiz çalışma dosyası.');
        var file = new File(filePath);
        if (!file.parent.exists) fail('Çalışma klasörü bulunamadı.');
        return file;
    }
    function exportAudio(args) {
        var seq = validate(args.expected), audio = seq.audioTracks;
        var trackIndex = Number(args.trackIndex), wave = assertPath(args.outputPath, '.wav'), preset = new File(args.presetPath);
        if (trackIndex < 0 || trackIndex >= audio.numTracks) fail('Seçili ses izi bulunamadı.');
        if (!preset.exists) fail('Premiere WAV dışa aktarma preset’i bulunamadı.');
        var oldIn = seq.getInPointAsTime().seconds, oldOut = seq.getOutPointAsTime().seconds, mutes = [];
        for (var i = 0; i < audio.numTracks; i++) mutes.push(audio[i].isMuted());
        var result;
        try {
            for (var n = 0; n < audio.numTracks; n++) audio[n].setMute(n !== trackIndex ? 1 : 0);
            seq.setInPoint(args.expected.startFrame / args.expected.fps);
            seq.setOutPoint(args.expected.endFrame / args.expected.fps);
            result = seq.exportAsMediaDirect(wave.fsName, preset.fsName, app.encoder.ENCODE_IN_TO_OUT);
        } finally {
            for (var r = 0; r < audio.numTracks; r++) audio[r].setMute(mutes[r] ? 1 : 0);
            seq.setInPoint(oldIn); seq.setOutPoint(oldOut);
        }
        if (!wave.exists || wave.length < 44) fail('Premiere ses dışa aktarımını tamamlayamadı. ' + result);
        return { path: wave.fsName, bytes: wave.length };
    }
    // Exports the chosen audio tracks mixed together (others muted) over the selected range, as a stereo WAV.
    function exportMix(args) {
        var seq = validate(args.expected), audio = seq.audioTracks, wave = assertPath(args.outputPath, '.wav'), preset = new File(args.presetPath);
        var wanted = {}, list = args.trackIndexes || [], i;
        if (!list.length) fail('Ayrılacak en az bir ses izi seç.');
        for (i = 0; i < list.length; i++) { if (Number(list[i]) < 0 || Number(list[i]) >= audio.numTracks) fail('Seçili ses izi bulunamadı.'); wanted[Number(list[i])] = true; }
        if (!preset.exists) fail('Premiere stereo WAV dışa aktarma preset’i bulunamadı.');
        var oldIn = seq.getInPointAsTime().seconds, oldOut = seq.getOutPointAsTime().seconds, mutes = [], result;
        for (i = 0; i < audio.numTracks; i++) mutes.push(audio[i].isMuted());
        try {
            for (i = 0; i < audio.numTracks; i++) audio[i].setMute(wanted[i] ? 0 : 1);
            seq.setInPoint(args.expected.startFrame / args.expected.fps);
            seq.setOutPoint(args.expected.endFrame / args.expected.fps);
            result = seq.exportAsMediaDirect(wave.fsName, preset.fsName, app.encoder.ENCODE_IN_TO_OUT);
        } finally {
            for (i = 0; i < audio.numTracks; i++) audio[i].setMute(mutes[i] ? 1 : 0);
            seq.setInPoint(oldIn); seq.setOutPoint(oldOut);
        }
        if (!wave.exists || wave.length < 44) fail('Premiere ses dışa aktarımını tamamlayamadı. ' + result);
        return { path: wave.fsName, bytes: wave.length };
    }
    function audioTrackFree(track, startTicks, endTicks) {
        if (track.isLocked && track.isLocked()) return false;
        for (var c = 0; c < track.clips.numItems; c++) { var clip = track.clips[c]; if (Number(clip.start.ticks) < endTicks && Number(clip.end.ticks) > startTicks) return false; }
        return true;
    }
    // Imports the separated files into a bin and lays them on empty audio tracks at the start of the range.
    // Adds audio tracks when there are not enough empty ones; anything unexpected is undone and the files stay in the bin.
    function placeStems(args) {
        var seq = sequenceById(args.expected.sequenceID);
        if (!seq) fail('Ayrılan seslerin ait olduğu sekans projede bulunamadı.');
        var files = args.files || [], i, k;
        if (!files.length) fail('Yerleştirilecek dosya yok.');
        var bin = app.project.rootItem.createBin(args.binName), paths = [];
        for (i = 0; i < files.length; i++) { var f = assertPath(files[i].path, '.wav'); if (!f.exists) fail('Ayrılan ses dosyası bulunamadı: ' + files[i].label); paths.push(f.fsName); }
        if (!app.project.importFiles(paths, true, bin, false)) fail('Ayrılan sesler Premiere’a alınamadı.');
        var items = [];
        for (i = 0; i < files.length; i++) {
            var found = null;
            for (k = 0; k < bin.children.numItems; k++) { try { if (new File(bin.children[k].getMediaPath()).fsName === paths[i]) found = bin.children[k]; } catch (_) {} }
            if (!found) fail('İçe alınan dosya bulunamadı: ' + files[i].label);
            try { found.name = files[i].label; } catch (_) {}
            items.push(found);
        }
        var tb = Number(seq.timebase), startTicks = args.expected.startFrame * tb, endTicks = args.expected.endFrame * tb;
        function freeTracks() { var out = []; for (var t = 0; t < seq.audioTracks.numTracks; t++) if (audioTrackFree(seq.audioTracks[t], startTicks, endTicks)) out.push(t); return out; }
        var free = freeTracks(), added = 0, note = '';
        if (free.length < items.length && args.addTracks) {
            var need = items.length - free.length, beforeA = seq.audioTracks.numTracks, beforeV = seq.videoTracks.numTracks;
            try {
                if (String(app.project.activeSequence.sequenceID) !== String(seq.sequenceID)) app.project.openSequence(seq.sequenceID);
                app.enableQE();
                var q = qe.project.getActiveSequence();
                // video: none; audio: `need` stereo tracks after the last one; submix: none
                q.addTracks(0, beforeV, need, 1, beforeA, 0, 0, 0);
                if (seq.videoTracks.numTracks !== beforeV || seq.audioTracks.numTracks !== beforeA + need) {
                    if (seq.videoTracks.numTracks !== beforeV || seq.audioTracks.numTracks !== beforeA) qe.project.undo();
                    note = 'Yeni ses kanalı eklenemedi.';
                } else added = need;
            } catch (e) { note = 'Yeni ses kanalı eklenemedi (' + e + ').'; }
            free = freeTracks();
        }
        var placed = [];
        for (i = 0; i < items.length && i < free.length; i++) {
            var track = seq.audioTracks[free[i]];
            track.overwriteClip(items[i], args.expected.startFrame / args.expected.fps);
            placed.push({ label: files[i].label, track: 'A' + (free[i] + 1) });
        }
        var muted = [];
        if (args.muteSources && placed.length) for (i = 0; i < (args.sourceIndexes || []).length; i++) { var idx = Number(args.sourceIndexes[i]); if (idx >= 0 && idx < seq.audioTracks.numTracks) { seq.audioTracks[idx].setMute(1); muted.push('A' + (idx + 1)); } }
        return { placed: placed, inBinOnly: items.length - placed.length, added: added, muted: muted, note: note, bin: args.binName };
    }
    function exportXml(args) {
        var seq = validate(args.expected), file = assertPath(args.outputPath, '.xml');
        var tracks = collect(seq);
        for (var t = 0; t < tracks.length; t++) {
            for (var c = 0; c < tracks[t].clips.length; c++) {
                var clip = tracks[t].clips[c];
                if (Number(clip.start) < args.expected.endFrame * args.expected.ticksPerFrame && Number(clip.end) > args.expected.startFrame * args.expected.ticksPerFrame) {
                    if (Math.abs(clip.speed - 1) > 0.00001 || clip.reversed) fail('Hızı değiştirilmiş veya ters oynatılan klipler ilk sürümde kesilemez.');
                }
            }
        }
        var result = seq.exportAsFinalCutProXML(file.fsName, 1);
        if (!file.exists || file.length < 50) fail('Premiere timeline XML çıktısı oluşturamadı. ' + result);
        return { path: file.fsName };
    }
    function importTimeline(args) {
        validate(args.expected);
        var file = assertPath(args.path, '.xml');
        if (!file.exists) fail('Kesim sonucu bulunamadı.');
        var before = {}, seqs = app.project.sequences;
        for (var i = 0; i < seqs.numSequences; i++) before[String(seqs[i].sequenceID)] = true;
        var bin = app.project.rootItem.createBin('Atölye - ' + args.name);
        if (!app.project.importFiles([file.fsName], true, bin, false)) fail('Kesilmiş sekans Premiere’a aktarılamadı.');
        var found = null;
        for (var j = 0; j < app.project.sequences.numSequences; j++) {
            var candidate = app.project.sequences[j];
            if (!before[String(candidate.sequenceID)] && candidate.name === args.name) found = candidate;
        }
        if (!found) fail('XML içe alındı ancak sonuç sekansı doğrulanamadı. Project panelini kontrol et.');
        app.project.openSequence(found.sequenceID);
        found.setInPoint(0); found.setOutPoint(Number(found.end) / TICKS);
        return { sequenceID: String(found.sequenceID), name: found.name };
    }
    // Ripple-deletes the accepted cuts in the open sequence (same operation as Premiere's Extract button).
    // Verified on Premiere 26.5.3: qe sequence.extract(inTimecode, outTimecode) removes the range from all
    // targeted tracks and closes the gap; one undo step per cut.
    function cutInPlace(args) {
        var seq = validate(args.expected), tb = Number(seq.timebase), cuts = args.cuts || [], i, t;
        if (!cuts.length) fail('Uygulanacak bir kesim seçilmedi.');
        for (i = 0; i < cuts.length; i++) {
            if (!(cuts[i].endFrame > cuts[i].startFrame) || cuts[i].startFrame < args.expected.startFrame || cuts[i].endFrame > args.expected.endFrame) fail('Kesim aralığı seçimin dışında. Yeniden analiz et.');
            if (i && cuts[i].startFrame < cuts[i - 1].endFrame) fail('Kesim aralıkları çakışıyor. Yeniden analiz et.');
        }
        var all = [];
        for (t = 0; t < seq.videoTracks.numTracks; t++) all.push(seq.videoTracks[t]);
        for (t = 0; t < seq.audioTracks.numTracks; t++) all.push(seq.audioTracks[t]);
        for (t = 0; t < all.length; t++) if (all[t].isLocked()) fail('Kilitli iz var (' + (all[t].name || 'iz') + '). Yerinde kesim tüm izleri birlikte kaydırır; kilidi aç veya yeni sekansa uygula.');
        app.enableQE();
        var q = qe.project.getActiveSequence();
        if (!q || q.name !== seq.name || typeof q.extract !== 'function') fail('Bu Premiere sürümünde yerinde kesim komutu bulunamadı. Yeni sekansa uygula seçeneğini kullan.');
        function timecodeAt(frame) { seq.setPlayerPosition(String(frame * tb)); return String(q.CTI.timecode); }
        var targets = [], applied = 0, removed = 0, problem = '';
        for (t = 0; t < all.length; t++) { targets.push(all[t].isTargeted()); all[t].setTargeted(true, true); }
        try {
            // Last cut first, so earlier cut positions stay valid.
            for (i = cuts.length - 1; i >= 0; i--) {
                var endBefore = Number(seq.end), want = cuts[i].endFrame - cuts[i].startFrame;
                var from = timecodeAt(cuts[i].startFrame), to = timecodeAt(cuts[i].endFrame);
                if (!q.extract(from, to)) { problem = 'Premiere kesimi reddetti (' + from + ').'; break; }
                var got = Math.round((endBefore - Number(seq.end)) / tb);
                if (got !== want) { qe.project.undo(); problem = 'Kesim beklenen süreyi çıkarmadı (' + from + ': ' + got + '/' + want + ' kare); geri alındı.'; break; }
                applied++; removed += got;
            }
        } finally {
            for (t = 0; t < all.length; t++) all[t].setTargeted(targets[t], true);
            try {
                seq.setInPoint(args.expected.startFrame / args.expected.fps);
                seq.setOutPoint((args.expected.endFrame - removed) / args.expected.fps);
                seq.setPlayerPosition(String(args.expected.startFrame * tb));
            } catch (_) {}
        }
        return { applied: applied, total: cuts.length, removedFrames: removed, problem: problem };
    }
    function sequenceById(id) {
        var list = app.project.sequences;
        for (var i = 0; i < list.numSequences; i++) if (String(list[i].sequenceID) === String(id)) return list[i];
        return null;
    }
    function captions(args) {
        // The captions belong to the sequence they were made from, whichever sequence is open now.
        var seq = sequenceById(args.expected.sequenceID), file = assertPath(args.path, '.srt');
        if (!seq) fail('Bu altyazının ait olduğu sekans (' + args.expected.sequenceName + ') projede bulunamadı.');
        if (!file.exists) fail('Altyazı çalışma dosyası bulunamadı.');
        if (typeof seq.createCaptionTrack !== 'function') fail('Bu Premiere sürümünde altyazı katmanı API’si bulunamadı.');
        var bin = app.project.rootItem.createBin((args.binPrefix ? String(args.binPrefix) : 'Atölye Altyazı - ') + args.name);
        if (!app.project.importFiles([file.fsName], true, bin, false)) fail('SRT Premiere’a alınamadı.');
        var imported = null;
        for (var i = 0; i < bin.children.numItems; i++) {
            var item = bin.children[i];
            try { if (new File(item.getMediaPath()).fsName === file.fsName) imported = item; } catch (_) {}
        }
        if (!imported && bin.children.numItems === 1) imported = bin.children[0];
        if (!imported) fail('İçe alınan altyazı bulunamadı.');
        if (!seq.createCaptionTrack(imported, 0)) fail('Premiere altyazı katmanını oluşturamadı.');
        return { name: seq.name, applied: true };
    }
    // Frame size and rate of the sequence a caption job belongs to (word-by-word graphics are drawn at this size).
    function frameInfo(args) {
        var seq = sequenceById(args.sequenceID);
        if (!seq) fail('Altyazının ait olduğu sekans projede bulunamadı.');
        var w = Number(seq.frameSizeHorizontal), h = Number(seq.frameSizeVertical), tb = Number(seq.timebase);
        if (!(w > 0 && h > 0)) fail('Sekans kare boyutu okunamadı.');
        return { width: w, height: h, fps: TICKS / tb, name: seq.name };
    }
    function trackFree(track, startTicks, endTicks) {
        if (track.isLocked && track.isLocked()) return false;
        for (var c = 0; c < track.clips.numItems; c++) { var clip = track.clips[c]; if (Number(clip.start.ticks) < endTicks && Number(clip.end.ticks) > startTicks) return false; }
        return true;
    }
    function findBin(name) {
        var root = app.project.rootItem;
        for (var i = 0; i < root.children.numItems; i++) { var c = root.children[i]; if (c.name === name && c.type === ProjectItemType.BIN) return c; }
        return root.createBin(name);
    }
    // Lays transparent caption graphics (one still per word state) on a video track above everything else.
    // Called in chunks: the first call (trackIndex < 0) picks or adds the track for the whole range.
    function placeOverlays(args) {
        var seq = sequenceById(args.expected.sequenceID);
        if (!seq) fail('Altyazının ait olduğu sekans projede bulunamadı.');
        var tb = Number(seq.timebase), files = args.files || [], i, k, note = '', added = 0;
        if (!files.length) fail('Yerleştirilecek grafik yok.');
        var track = Number(args.trackIndex);
        if (!(track >= 0)) {
            var lo = args.rangeStartFrame * tb, hi = args.rangeEndFrame * tb, vt = seq.videoTracks;
            // lowest track from which every track upward is empty over the range: graphics sit on top of the picture
            track = -1;
            for (k = vt.numTracks - 1; k >= 0 && trackFree(vt[k], lo, hi); k--) track = k;
            if (track < 0) {
                if (!args.addTrack) fail('En üst video kanalı bu aralıkta dolu. Boş bir üst kanal aç veya “yeni kanal ekle” seçeneğini işaretle.');
                var beforeV = vt.numTracks, beforeA = seq.audioTracks.numTracks;
                try {
                    if (String(app.project.activeSequence.sequenceID) !== String(seq.sequenceID)) app.project.openSequence(seq.sequenceID);
                    app.enableQE();
                    qe.project.getActiveSequence().addTracks(1, beforeV, 0, 1, beforeA, 0, 0, 0);
                } catch (e) { note = String(e); }
                if (seq.videoTracks.numTracks === beforeV + 1 && seq.audioTracks.numTracks === beforeA) { track = beforeV; added = 1; }
                else {
                    if (seq.videoTracks.numTracks !== beforeV || seq.audioTracks.numTracks !== beforeA) { try { qe.project.undo(); } catch (_) {} }
                    fail('Yeni video kanalı eklenemedi' + (note ? ' (' + note + ')' : '') + '. Sekansa elle boş bir üst video kanalı ekleyip tekrar dene.');
                }
            }
        }
        if (track >= seq.videoTracks.numTracks) fail('Grafik kanalı bulunamadı.');
        var bin = findBin(args.binName), paths = [], wanted = {};
        for (i = 0; i < files.length; i++) { var f = assertPath(files[i].path, '.png'); if (!f.exists) fail('Grafik dosyası bulunamadı.'); paths.push(f.fsName); wanted[f.fsName.toLowerCase()] = i; }
        if (!app.project.importFiles(paths, true, bin, false)) fail('Grafikler Premiere’a alınamadı.');
        var items = [];
        for (k = 0; k < bin.children.numItems; k++) {
            var child = bin.children[k], p = '';
            try { p = new File(child.getMediaPath()).fsName.toLowerCase(); } catch (_) {}
            if (wanted.hasOwnProperty(p) && !items[wanted[p]]) items[wanted[p]] = child;
        }
        for (i = 0; i < files.length; i++) if (!items[i]) fail('İçe alınan grafik bulunamadı (' + (i + 1) + ').');
        var target = seq.videoTracks[track], placed = 0, fixed = 0;
        for (i = 0; i < files.length; i++) {
            var start = files[i].startFrame * tb, end = files[i].endFrame * tb, length = (files[i].endFrame - files[i].startFrame) * tb / TICKS;
            try { items[i].setInPoint(0, 4); items[i].setOutPoint(length, 4); } catch (_) {}
            target.overwriteClip(items[i], start / TICKS);
            placed++;
            // still images may arrive with the default still length; trim the clip to its slot
            for (k = target.clips.numItems - 1; k >= 0; k--) {
                var clip = target.clips[k];
                if (Math.abs(Number(clip.start.ticks) - start) < tb / 2) {
                    if (Math.abs(Number(clip.end.ticks) - end) >= tb / 2) { try { var t = new Time(); t.ticks = String(end); clip.end = t; fixed++; } catch (_) {} }
                    break;
                }
            }
        }
        return { trackIndex: track, track: 'V' + (track + 1), placed: placed, added: added, fixed: fixed };
    }
    // Checks that the graphics ended up where planned (start/end of every still on the track).
    function checkOverlays(args) {
        var seq = sequenceById(args.expected.sequenceID), tb = Number(seq.timebase), target = seq.videoTracks[Number(args.trackIndex)], bad = 0, found = 0, i, k, ends = {};
        for (k = 0; k < target.clips.numItems; k++) ends[Math.round(Number(target.clips[k].start.ticks) / tb)] = Math.round(Number(target.clips[k].end.ticks) / tb);
        for (i = 0; i < args.slots.length; i++) { var s = args.slots[i]; if (ends.hasOwnProperty(s[0])) { found++; if (ends[s[0]] !== s[1]) bad++; } }
        return { found: found, wrong: bad, total: args.slots.length };
    }
    function seek(args) {
        var seq = active();
        if (String(seq.sequenceID) !== String(args.sequenceID)) fail('Önizleme için analizin ait olduğu sekansı aç.');
        seq.setPlayerPosition(String(Math.round(args.seconds * TICKS)));
        return true;
    }
    function position(args) {
        var seq = app.project ? app.project.activeSequence : null;
        if (!seq) return { same: false, seconds: -1, activeID: '', activeName: '' };
        var same = String(seq.sequenceID) === String(args.sequenceID);
        return { same: same, seconds: same ? Number(seq.getPlayerPosition().ticks) / TICKS : -1, activeID: String(seq.sequenceID), activeName: seq.name };
    }
    api.dispatch = function (request) {
        try {
            var result;
            if (request.command === 'health') result = { version: '1.1.0', appVersion: app.version, connected: true };
            else if (request.command === 'probe') result = probe(request.args.mode);
            else if (request.command === 'snapshot') result = snapshot(request.args.mode, request.args.track);
            else if (request.command === 'filledTracks') result = filledTracks();
            else if (request.command === 'validate') { validate(request.args.expected); result = true; }
            else if (request.command === 'exportAudio') result = exportAudio(request.args);
            else if (request.command === 'exportXml') result = exportXml(request.args);
            else if (request.command === 'exportMix') result = exportMix(request.args);
            else if (request.command === 'placeStems') result = placeStems(request.args);
            else if (request.command === 'importTimeline') result = importTimeline(request.args);
            else if (request.command === 'cutInPlace') result = cutInPlace(request.args);
            else if (request.command === 'captions') result = captions(request.args);
            else if (request.command === 'seek') result = seek(request.args);
            else if (request.command === 'position') result = position(request.args);
            else if (request.command === 'frameInfo') result = frameInfo(request.args);
            else if (request.command === 'placeOverlays') result = placeOverlays(request.args);
            else if (request.command === 'checkOverlays') result = checkOverlays(request.args);
            else fail('Bilinmeyen panel komutu.');
            return encode({ ok: true, result: result });
        } catch (error) { return encode({ ok: false, error: String(error.message || error) }); }
    };
})($._KA);
