# Kurgu Atölyesi — Premiere Pro paneli

**Türkçe** · [English](README.en.md)

**Sürüm 1.1.0.** Premiere Pro için yerel çalışan bir kurgu paneli: sessizlikleri siler, Türkçe altyazı çıkarır, kelime kelime sosyal medya altyazısı üretir, sesi ve müziği ayırır. Ses ve görüntü bilgisayardan çıkmaz, internet gerekmez.

Arayüz Türkçe ve İngilizcedir; panelin sağ üstündeki **TR / EN** seçiciyle değişir. Windows x64 içindir. Kullanımın tamamı Premiere Pro içindedir. Sessizlik analizi ve yerel Whisper altyazı motoru eklentinin arka planında çalışır; ses bilgisayardan çıkmaz.

| Sessizlik silme | Altyazı düzenleyicisi |
|---|---|
| ![Sessizlik silme: kanal seçimi, dalga biçiminde kesim önizlemesi ve kesim listesi](docs/screenshots/sessizlik.png) | ![Altyazı düzenleyicisi: zaman kodlu satırlar, o anki satır vurgulu, altta dalga biçimi ve altyazı blokları](docs/screenshots/altyazi.png) |
| **Kelime kelime sosyal altyazı** | **Ses / müzik ayırma** |
| ![Sosyal altyazı: 9:16 önizlemede konuşulan kelime sarı kutuda, biçim ayarları](docs/screenshots/sosyal.png) | ![Ses ayırma: model seçimi, çıktılar ve yeni ses kanallarına yerleşen sonuç](docs/screenshots/ses-ayir.png) |

Görüntüler örnek verilerle açılmış gerçek paneldir.

## Kurulum ve kullanım

1. `Kurgu-Atolyesi-1.1.0.zip` paketini bir klasöre çıkart.
2. Premiere'ı tamamen kapat, sonra **KUR.vbs** dosyasını çalıştır. Açık Premiere'a kurulum yapılmaz. Paket modeli ve motoru içerir; bu aşamada internet gerekmez.
3. Premiere'ı yeniden aç. **Window → Extensions → Kurgu Atölyesi** menüsünden paneli aç.
4. Timeline'da tek video klibi seç veya **I** ve **O** ile bir alan belirle.
   Ya da İşlem hedefinde **Kanal**’ı seç: panel klip bulunan kanalları (V1, A1…) listeler; birine tıklayınca o kanalın ilk klibinden son klibine kadar işlenir, In/Out gerekmez. Seçimin hatırlanır.
5. Panelde **Seçili klip** ya da **In / Out alanı** seçeneğini kullan. **Seçimi oku** seçimi getirir; ana işlem düğmeleri de basıldığında güncel seçimi kendileri okur. Panel açılırken sorgu çalışmaz. Seçim yoksa nedenini açıkça gösterir; tüm timeline'a geçmez.
6. Konuşma mikrofonunun izini seç. **Seçimi analiz et** ile kesimleri incele; istemediğin kesimin işaretini kaldır. **Kesimleri sekansa uygula** kesimleri açık sekansta yerinde yapar (aralık tüm izlerden çıkar, boşluk kapanır). Yedek sekans oluşturulmaz; her kesim Premiere’da Ctrl+Z ile geri alınır. Özgün sekansa dokunmak istemezsen **Yeni sekans olarak oluştur** seçeneğini kullan.
7. Altyazı için sonuç sekansını/aralığını oku. **Altyazı → Seçimden altyazı oluştur** ile metni düzenle ve **Sekansa altyazı ekle** düğmesini kullan.
   **Satır düzeni** varsayılan olarak **Otomatik (anlama göre)**: satırlar cümle, virgül ve duraklamalardan bölünür, “bir/ve/bu…” satır sonunda kalmaz. İstersen **Sabit uzunluk** seçip karakter sayısı girersin. Düzenleyicideki **↻ Yeniden oluştur** seçimi güncel ayarlarla yeniden yazıya döker (iki tıklama ister; düzenlemeler gider). Her altyazı kendi sekansına aittir: Premiere’da sekans değiştirince panel o sekansın altyazısını açar, “Sekansa altyazı ekle” her zaman kendi sekansına ekler.

İlk denemeyi standart **Kurgu / Editing** çalışma alanında kısa bir kliple yap. **Durum** sekmesinde sürüm **1.1.0** görünmeli. Açılışta tekrar sorun olursa Premiere'ı kapattıktan sonra paketteki **DEVRE_DISI_BIRAK.vbs** dosyasını çalıştır. Bu araç yalnızca eklentiyi silmeden Adobe yükleme klasörü dışına yedekler; proje, medya ve altyazı iş dosyalarını korur.

Seçili klip modu, klibin kaynak dosyasının tamamını değil timeline'daki başlangıç/bitişini işler. Yerinde kesim tüm izleri birlikte kaydırır; kilitli iz varsa işlem başlamadan durur. Analiz sırasında geçici değiştirilen ses izi mute durumları ve iz hedefleme ayarları geri yüklenir.

## Ses ve müziği ayırma

**Ses ayır** sekmesi seçilen aralıktaki sesi iki parçaya ayırır: **Ses** (konuşma/vokal) ve **Müzik**. İşlem hedefini (klip, In/Out veya Kanal) ve ayrılacak ses izlerini seç, modeli seçip **Sesi ve müziği ayır**’a bas. Sonuçlar Project panelinde **Atölye Ses Ayırma** klasörüne gelir ve boş ses kanallarına, seçimin başladığı yere konur; istersen kaynak izler sessize alınır. Modeller: **UVR Voc_FT** (en temiz ses, önerilen), **UVR Inst_HQ_4** (en temiz müzik), **Spleeter** (en hızlı). Ayırma işlemciyle, bilgisayarda yapılır.

## Kelime kelime sosyal medya altyazısı

Altyazı düzenleyicisinin başlığındaki **✦ Sosyal** düğmesi Reels / Shorts / TikTok tarzı altyazı panelini açar. Ekranda aynı anda 1–5 kelime görünür, konuşulan kelime renkle veya kutuyla vurgulanır. Gruplar cümle sonlarında, virgüllerde ve duraklamalarda bölünür; "ve", "bir" gibi bağlayıcı kelimelerle grup bitirilmez. Ayarlar: yazı tipi, boyut, dikey konum, yazı/vurgu rengi, BÜYÜK HARF (Türkçe i/İ kuralıyla), noktalama kaldırma, kontur, gölge, konuşulan kelimeyi büyütme. Önizleme sekansın kendi en-boy oranında canlı gösterilir.

- **Vurgulu grafik olarak ekle:** Her kelime durumu sekans boyutunda saydam bir PNG olarak çizilir, **Atölye Sosyal Altyazı** klasörüne alınır ve en üstteki boş video kanalına kare kare dizilir (üst kanal doluysa yeni kanal eklenir). Yerleştirmeden sonra her grafiğin başlangıç/bitişi kontrol edilir.
- **Altyazı kanalı olarak ekle:** Aynı kısa gruplar vurgusuz olarak Premiere altyazı kanalına eklenir; görünüm Premiere'da biçimlenir.

Zamanlama, Whisper'ın kelime zamanlarından gelir (GPU altyazı). Kelime zamanı olmayan satırlarda süre kelime uzunluğuna göre paylaştırılır.

## Bu sürümde bulunanlar

- Ortak **İşlem aygıtı → CPU / GPU** seçimi; seçim panel yeniden açıldığında korunur.
- GPU ses analizi: Windows Direct3D 11 compute shader, donanım GPU'su. Intel/AMD/NVIDIA destekli kartlar; yazılımsal GPU'ya gizli geçiş yok.
- GPU altyazı: NVIDIA CUDA ile Whisper.cpp. CUDA çalışma zamanı pakete dahildir; ayrıca CUDA Toolkit kurulmaz. Uyumlu NVIDIA ekran kartı ve sürücü gerekir. AMD/Intel bilgisayarda altyazı için CPU seç.
- Premiere köprüsünü yalnızca kullanıcı eylemiyle yükleme ve sürüm doğrulama; işlem öncesinde güncel seçimi kontrol etme.
- Premiere'a yerleşen koyu Türkçe panel; klip veya In/Out seçimi.
- CPU ile WAV ses analizi, otomatik/manuel eşik ve konuşma kenarı koruma payları.
- Birden fazla mikrofonun analizinde herhangi birindeki konuşmayı koruma.
- Kesim listesi, tek tek seçim, panel içinde ses dinleme ve Premiere imlecini taşıma.
- Kesimleri açık sekansta yerinde uygulama (Ctrl+Z ile geri alınır); alternatif olarak kesilmiş halini yeni sekansa aktarma.
- Model dahil çevrimdışı Türkçe/İngilizce/otomatik dil transkripsiyonu.
- Altyazı düzenleyicisi: satıra tıklayınca videoda o ana gitme, oynatma sırasında o anki satırı vurgulama, Enter ile bölme, satır başında Backspace ile birleştirme, göz ikonu veya Alt+H ile gizleme, metin arama, SRT kaydetme. Kısayol listesi panelde “Kısayollar” düğmesindedir. Altyazı oluşunca panel düzenleyici görünümüne geçer: liste kendi içinde kayar, şerit ve düğmeler altta sabit kalır; seçim ve dil ayarları için “⚙ Ayarlar”. Listenin altındaki zaman şeridinde sesin dalga biçimi ve altyazı blokları görünür; blok sınırlarını sürükleyerek zamanları düzeltebilirsin (kelimelere yapışır, Alt ile serbest), tekerlekle yakınlaştırırsın.
- Manuel metin düzeltmelerini yerel kaydetme; aynı seçim yeniden okunduğunda önceki çalışmayı açma.
- SRT'yi Premiere API'siyle yerel altyazı katmanı olarak ekleme.

## İlk sürüm sınırları

- Yerinde kesim Premiere’ın Extract işlemini kullanır (QE arayüzü; Adobe’nin resmi olarak desteklemediği bir arayüz, 26.5.3’te doğrulandı). “Yeni sekans” seçeneği FCP7 XML ile çalışır; geçiş, animasyonlu efekt ve hız değişikliği içeren sekanslarda durur, mevcut altyazıları taşımaz.
- Altyazı için tek konuşma ses izi seçilir. Konuşmacı ayırma henüz yoktur.
- Sessizlik analizi seviye tabanlıdır; neural VAD değildir. Gürültülü ve düşük sesli kayıtlarda kesim önerilerini dinle.
- GPU altyazıda her kelimenin zamanı motordan alınır; bölme ve birleştirme bu zamanları kullanır. Kelime ekleyip silersen o satırda ve CPU altyazıda bölme zamanı metin uzunluğundan tahmin edilir.
- CPU transkripsiyon süresi işlemci ve kaydın uzunluğuna bağlıdır. CPU seçeneğinde ekran kartı gerekmez. Python veya CUDA Toolkit kurulumu gerekmez.
- Premiere ses dışa aktarımı sırasında panel/uygulama bekleyebilir. İptal bu aktarım bittikten sonra uygulanır.
- Premiere'a alınan SRT ve XML iş dosyaları `%LOCALAPPDATA%/Kurgu Atolyesi/jobs` altında kalır. Bunlar projeye bağlı olabilir; projen bitmeden silme. Projeyi taşırken bağlı medya ve SRT'yi de topla.

## Geliştirme kurulumuyla ilgili

Bu paket **CEP geliştirme panelidir**. İlk uygulamada Adobe'nin resmi `createCaptionTrack` zincirini ve yerel süreç çalıştırma yeteneğini aynı panelde kullanabilmek için CEP seçildi. Raporun UXP/Hybrid seçeneği sonraki entegrasyon alternatifi olarak kalır. Uygulama kodu bir web sitesi veya bağımsız masaüstü arayüzü içermez.

Geliştirme kurucusu, imzasız kendi panelimizi yükleyebilmek için kullanıcı profilindeki Adobe `CSXS.11/12/13 → PlayerDebugMode` değerini `1` yapar. Önceki değerler kaydedilir; `scripts/uninstall.ps1` geri yükler. Bu, imzalı dağıtım kurucusunun yerine geçen ilk geliştirme paketidir. Yönetici/Python/npm kurulumu son kullanıcıya gerekmez.

## Kaynak üzerinde çalışma

Node.js 22+ yalnızca geliştiren kişiye gereklidir:

```powershell
npm.cmd ci --ignore-scripts
node scripts/fetch-runtime.js
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-gpu.ps1
node scripts/fetch-gpu.js
npm.cmd test
npm.cmd run check
npm.cmd run package
```

Depoda büyük motor ve model dosyaları yoktur (auto-editor, Whisper modeli, CUDA dosyaları, ses ayırma motoru ve modelleri). `fetch-runtime.js` ve `fetch-gpu.js` bunları indirir. Ses ayırma dosyaları için `extension/runtime/assets.json` içindeki kaynakları kullan: sherpa-onnx v2.0.3 Windows x64 shared arşivinden `sherpa-onnx-offline-source-separation.exe`, `onnxruntime.dll` ve `onnxruntime_providers_shared.dll` dosyalarını `extension/runtime/separation/`, modelleri ise `extension/runtime/separation/models/` altına koy. Paket doğrulaması (`scripts/verify-package.ps1`) bütün dosyaların SHA256 değerini kontrol eder.

`fetch-runtime.js` yalnızca paket hazırlarken internet kullanır; motor ve model SHA256 ile doğrulanır. Panelde ağ çağrısı yoktur. Kaynaklar ve bildirimler `THIRD_PARTY_NOTICES.md` dosyasındadır.

GPU derlemesi geliştiricinin Visual Studio C++ ve Windows SDK kurulumunu kullanır. Son kullanıcıya bu araçlar kurdurulmaz. GPU paketleyici resmi Whisper.cpp ve NVIDIA cuBLAS arşivlerini SHA256 ile doğrular; yalnızca gerekli motor, DLL ve lisans dosyalarını alır.

Doğrulama durumu `DOGRULAMA.md` dosyasında yer alır. Panelin içini incelemek için kurulu eklenti klasörüne `.debug` dosyası koyup Chrome DevTools protokolüyle bağlanılabilir; CEP 12 Chromium 99 kullanır, arayüz testleri güncel Chrome’da geçse bile panelde ayrıca denenmelidir.

## Lisans

Bu projenin kodu MIT lisansıyla yayınlanır (`LICENSE`). Paketle birlikte dağıtılan üçüncü taraf motor ve modellerin kendi lisansları vardır; ayrıntılar `THIRD_PARTY_NOTICES.md` ve `extension/runtime/*LICENSE*` dosyalarındadır.
