# Üçüncü taraf bileşenler

## Auto-Editor 31.8.0

- Kaynak: https://github.com/WyattBlue/auto-editor/tree/31.8.0
- Değiştirilmeden kullanılan Windows x64 programı: https://github.com/WyattBlue/auto-editor/releases/tag/31.8.0
- Kaynak lisansı: Unlicense. Kaynak: https://github.com/WyattBlue/auto-editor/blob/31.8.0/LICENSE
- Kaynak arşivi: https://github.com/WyattBlue/auto-editor/archive/refs/tags/31.8.0.zip
- Derleme yönergeleri, sabit bağımlılık kaynakları ve uygulanan yamalar bu sürümün `ae.nimble`, `scripts/` ve `patches/` dosyalarındadır.
- Program FFmpeg ve başka açık kaynak bileşenler içerir. Bileşen kaynaklarına ve lisans metinlerine ilişkin notlar `extension/runtime/ENGINE_LICENSES.txt` dosyasında saklanır. Kök Unlicense, bağımlılıkların lisanslarının yerine geçmez.
- Motor SHA256: `ff86b58c84f8ceccd5b4069543405e545851923c056363171fe955e72a785ce4`

## Whisper modeli ve whisper.cpp

- Model: `ggml-small-q5_1.bin`, çok dilli Whisper small.
- Dağıtım: https://huggingface.co/ggerganov/whisper.cpp
- Model SHA256: `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb`
- Whisper: https://github.com/openai/whisper/blob/main/LICENSE (MIT)
- whisper.cpp: https://github.com/ggml-org/whisper.cpp/blob/master/LICENSE (MIT)
- İlgili tam lisans metinleri runtime klasöründe bulunur.

## GPU Whisper.cpp ve NVIDIA çalışma zamanı

- GPU altyazı motoru: resmi Whisper.cpp v1.8.2 Windows CUDA 11.8 x64 arşivi, https://github.com/ggml-org/whisper.cpp/releases/tag/v1.8.2
- Arşiv SHA256: `7def83d3a7c656f0a6d280dae1ca229719cfe665c2565e88aeff81a16c935d2c`.
- NVIDIA cuBLAS 11.11.3.6 resmi yeniden dağıtılabilir çalışma zamanı. Kaynak ve SHA256: https://developer.download.nvidia.com/compute/cuda/redist/redistrib_11.8.0.json
- cuBLAS arşiv SHA256: `67b0934a6359e4ee26fff823c356021589d392c4fd49ca12624f570edc08e2b9`.
- cuBLAS lisansı arşivden alınarak `runtime/whisper-cuda/NVIDIA_CUBLAS_LICENSE.txt` dosyasında tutulur. NVIDIA bileşenleri kendi lisans koşullarına tabidir.
- GPU ses analizi kaynağı bu projedeki `native/gpu-audio.cpp` dosyasıdır. Donanım Direct3D 11 ve sistemin D3DCompiler kitaplığı kullanılır.
- Dağıtılan tek tek motor dosyalarının SHA256 değerleri `runtime/assets.json` içinde bulunur.

## @xmldom/xmldom 0.9.12

- Kaynak: https://github.com/xmldom/xmldom
- MIT lisansı; tam metni kurulu modülün `LICENSE` dosyasındadır.
- Kaynak npm paketi sürümü `package-lock.json` ile sabitlenir.

Cutback, SubtitleScript ve SmartCut uygulamalarından kod veya görsel varlık alınmadı. Kullanıcının sağladığı ekran görüntüleri yalnızca iş akışı araştırması için incelendi. Adobe ve Premiere ilgili sahiplerinin markalarıdır.

## Ses / müzik ayırma (0.4.0)

`extension/runtime/separation` klasöründeki bileşenler. Hepsi bilgisayarda, çevrimdışı çalışır.

| Bileşen | Kaynak | Lisans |
|---|---|---|
| sherpa-onnx-offline-source-separation.exe | [k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) v2.0.3, resmi Windows x64 derlemesi | Apache-2.0 (`SHERPA_ONNX_LICENSE.txt`) |
| onnxruntime.dll, onnxruntime_providers_shared.dll | [microsoft/onnxruntime](https://github.com/microsoft/onnxruntime), aynı sherpa-onnx arşivinden | MIT |
| spleeter-vocals.onnx, spleeter-accompaniment.onnx | [deezer/spleeter](https://github.com/deezer/spleeter) 2 parça modeli, sherpa-onnx ONNX dönüşümü | MIT (`SPLEETER_LICENSE.txt`) |
| UVR-MDX-NET-Voc_FT.onnx, UVR-MDX-NET-Inst_HQ_4.onnx | [Ultimate Vocal Remover](https://github.com/Anjok07/ultimatevocalremovergui) MDX-Net modelleri, sherpa-onnx yayınından | UVR projesi MIT ve atıf ister; model dosyaları için ayrı lisans metni yayımlanmamış |

Kullanıcı bu paketi yalnızca kendi kurumunda kullanacağını belirtti. Dosyaların SHA256 değerleri `extension/runtime/assets.json` içindedir.
