# Kurgu Atölyesi — a Premiere Pro panel

[Türkçe](README.md) · **English**

**Version 1.1.0.** Kurgu Atölyesi ("editing workshop" in Turkish) is a Premiere Pro panel that runs entirely on your own computer. It removes silences, transcribes Turkish (and English) speech into captions, builds word-by-word social media captions, and separates voice from music. Audio and video never leave the machine and no internet connection is needed.

The interface is available in Turkish and English: switch with the **TR / EN** selector at the top right of the panel. It targets Windows x64 and Premiere Pro with CEP 12 (tested on Premiere Pro 26.5.3).

| Silence removal | Caption editor |
|---|---|
| ![Silence removal: track picker, cut preview on the waveform and the list of cuts](docs/screenshots/en/sessizlik.png) | ![Caption editor: lines with timecodes, the current line highlighted, waveform strip with caption blocks](docs/screenshots/en/altyazi.png) |
| **Word-by-word social captions** | **Voice / music separation** |
| ![Social captions panel: 9:16 preview with the spoken word in a yellow box, style options](docs/screenshots/en/sosyal.png) | ![Voice / music separation: model choice, outputs and the result placed on new audio tracks](docs/screenshots/en/ses-ayir.png) |

The screenshots show the real panel in English with sample data (the caption text is a Turkish sample). With English chosen, folders and clips the panel creates in Premiere get English names too.

## Features

**Choosing what to process.** Every tool works on a selected clip, an In/Out range, or a whole track. In track mode the panel lists the tracks that hold clips (V1, A1, …); picking one processes everything from its first clip to its last, so you do not need to set In/Out points.

**Silence removal (Sessizlikleri sil).**
- Analyses the speech track by level.
- Has automatic or manual threshold, plus padding before and after words.
- Has presets for natural speech, fast speech and podcasts.
- Shows each proposed cut on a waveform and in a list. You can untick any cut, listen to it, or jump the Premiere playhead to it.
- Applies cuts in place on the open sequence: the range is removed from all tracks and the gap closes. Each cut can be undone with Ctrl+Z.
- Can instead build a new, cut sequence through FCP7 XML.
- Runs the analysis on the CPU or on any Direct3D 11 GPU.

**Captions (Altyazı).**
- Transcribes offline with Whisper (small, multilingual): Turkish, English or automatic language detection. Runs on the CPU, or on NVIDIA CUDA; the CUDA runtime is bundled.
- Takes word-level timing from the engine, so splitting and merging lines use the real spoken times.
- Splits lines automatically by meaning: at sentence ends, commas and pauses, without leaving Turkish linking words at the end of a line. A fixed line length is also available.
- Editor actions:

  | Action | What it does |
  |---|---|
  | Click a line | Seeks the video to that line |
  | Enter | Splits the line |
  | Backspace at the start of a line | Merges it with the previous line |
  | Eye icon or Alt+H | Hides the line |
  | Search box | Finds text in the captions |
  | Drag a block edge on the waveform strip | Changes the timing; edges snap to words |

  During playback the current line is highlighted.
- Captions belong to their sequence: switching sequences in Premiere opens that sequence's own captions.
- Adds the captions to the sequence as a native Premiere caption track, or saves them as SRT.

**Word-by-word social captions (✦ Sosyal).** These are Reels / Shorts / TikTok style captions: 1–5 words on screen, with the spoken word highlighted in colour or in a box.
- **Style options:** font, size, vertical position, colours, upper case (with Turkish i/İ rules), punctuation removal, outline, shadow, and enlarging the spoken word. A live preview uses the sequence's aspect ratio.
- **Highlighted graphics:** each word state is drawn as a transparent PNG at the sequence's frame size. The PNGs are imported and laid frame-exactly on the top empty video track; a new track is added if needed. Afterwards every still's start and end is checked against the plan.
- **Caption track:** the same short groups go to a plain Premiere caption track, which you style in Premiere.

**Voice / music separation (Ses ayır).**
- Splits the mixed audio of the chosen tracks into voice and music.
- Uses sherpa-onnx on the CPU with three models: UVR MDX-Net Voc_FT (cleanest voice), UVR MDX-Net Inst_HQ_4 (cleanest music) and Spleeter 2-stems (fastest).
- Imports the results and places them on free audio tracks at the start of the range. It can mute the source tracks.

## Installation

1. Download `Kurgu-Atolyesi-1.1.0.zip` from the [Releases](https://github.com/erencandamaroglu/kurgu-atolyesi/releases) page and extract it.
2. Close Premiere Pro completely, then run **KUR.vbs**. The package contains the engines and models, so no internet connection is needed. If an earlier version installed under the old name "ECD Kurgu" is present, it is removed.
3. Open Premiere and choose **Window → Extensions → Kurgu Atölyesi**.

Notes on the installer:
- It is a development (unsigned) CEP package. The installer sets Adobe's `PlayerDebugMode` for CSXS 11–13 in the current user's registry and keeps the previous values.
- `scripts/uninstall.ps1` removes the panel and restores those values.
- If Premiere has trouble starting, close it and run **DEVRE_DISI_BIRAK.vbs**. It moves the panel out of Adobe's extension folder without touching projects or media.
- Working files such as audio exports, SRT files, separated stems and caption graphics are kept in `%LOCALAPPDATA%\Kurgu Atolyesi\jobs`. Premiere projects may link to them, so do not delete them while a project is still in use.

## Limitations

- In-place cutting uses Premiere's QE `extract` call, an interface Adobe does not officially support; it was verified on Premiere Pro 26.5.3. The "new sequence" route stops on sequences that have transitions, animated effects or speed changes.
- Captions are made from a single speech track. There is no speaker diarisation.
- Silence detection is level-based, not a neural voice activity detector. Listen to the proposals on noisy or quiet recordings.
- GPU captions need an NVIDIA card; choose CPU on AMD or Intel machines.

What has been verified, and how, is recorded (in Turkish) in [DOGRULAMA.md](DOGRULAMA.md). Two features still need their first run in a real Premiere project:
- word-by-word graphics placed on a real timeline;
- voice / music separation.

Both are covered by unit tests and interface checks with Premiere mocked.

## Building from source

Node.js 22+ is only needed for development:

```powershell
npm.cmd ci --ignore-scripts
node scripts/fetch-runtime.js
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-gpu.ps1
node scripts/fetch-gpu.js
npm.cmd test
npm.cmd run check
npm.cmd run package
```

The repository does not contain the large engines and models: auto-editor, the Whisper model, the CUDA files, and the separation engine and models.
- `fetch-runtime.js` and `fetch-gpu.js` download them and check their SHA256 hashes.
- The separation files have to be placed by hand from the sources listed in `extension/runtime/assets.json`:
  - Take `sherpa-onnx-offline-source-separation.exe`, `onnxruntime.dll` and `onnxruntime_providers_shared.dll` from the sherpa-onnx v2.0.3 Windows x64 shared archive and put them in `extension/runtime/separation/`.
  - Put the models in `extension/runtime/separation/models/`.
- `scripts/verify-package.ps1` checks every file of a built package.

To check the interface in Chrome with Premiere mocked, run `node scripts/ui-check-social.js` and `node scripts/ui-check-separation.js`. `node scripts/screenshots.js` regenerates the screenshots above. Set `CHROME_PATH` if Chrome is not in the default location.

The GPU helper is built with Visual Studio C++ and the Windows SDK; end users do not need either.

## Licence

The code is released under the MIT licence ([LICENSE](LICENSE)). The bundled third-party engines and models have their own licences; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and the `extension/runtime/*LICENSE*` files.
