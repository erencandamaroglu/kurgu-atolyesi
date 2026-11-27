'use strict';
// Interface language. The panel is written in Turkish; with English chosen, every text that reaches the
// screen (static labels, status lines, Premiere and engine errors, tooltips) is translated here.
// Caption text, sequence names and track names are user content and are left alone.
(function () {
  let lang = 'tr';
  try { lang = localStorage.getItem('ka-lang') === 'en' ? 'en' : 'tr'; } catch (_) {}

  // Whole texts.
  const EXACT = {
    // tabs, toolbar, target
    'Sessizlikleri sil': 'Remove silences', 'Altyazı': 'Captions', 'Ses ayır': 'Separate audio', 'Durum': 'Status',
    'İşlem aygıtı': 'Processing device', 'CPU · İşlemci': 'CPU · Processor', 'GPU · Ekran kartı': 'GPU · Graphics card',
    'Donanım kontrol ediliyor…': 'Checking hardware…', 'İŞLEM HEDEFİ': 'TARGET', '↻ Seçimi oku': '↻ Read selection',
    'Seçili klip': 'Selected clip', 'In / Out alanı': 'In / Out range', 'Kanal': 'Track',
    'Seçilen kanaldaki ilk klipten son klibe kadar işlenir; In/Out gerekmez.': 'Everything from the first to the last clip of the chosen track is processed; no In/Out needed.',
    'Timeline’dan hedefini seç; Seçimi oku veya işlem düğmesine bas.': 'Choose your target on the timeline, then press Read selection or an action button.',
    'Konuşma ses izleri': 'Speech audio tracks', 'Müzik izini seçme': 'Do not pick the music track',
    'Ayrılacak ses izleri': 'Tracks to separate', 'Karışık ses hangi izdeyse onu seç': 'Pick the track(s) holding the mixed audio',
    // silence page
    'Doğal': 'Natural', 'Hızlı anlatım': 'Fast speech', 'Podcast': 'Podcast',
    'En kısa sessizlik': 'Shortest silence', 'Kelime öncesi pay': 'Padding before words', 'Kelime sonrası pay': 'Padding after words',
    'Ses eşiğini otomatik belirle': 'Set the level threshold automatically', 'Sessizlik eşiği': 'Silence threshold',
    'Seçimi analiz et': 'Analyse selection', 'KESİM ÖNİZLEMESİ': 'CUT PREVIEW', 'Tümünü değiştir': 'Toggle all',
    'kesim': 'cuts', 'kısalacak': 'removed', 'yeni süre': 'new length',
    'Satırdaki ▶ düğmesi Premiere imlecini o araya götürür ve mikrofonu dinletir. İstemediğin kesimin işaretini kaldır.': 'The ▶ button moves the Premiere playhead to that gap and plays the microphone. Untick any cut you do not want.',
    'Kesimleri sekansa uygula': 'Apply cuts to sequence', 'Yeni sekans olarak oluştur': 'Create as a new sequence',
    'Kesimler açık sekansta yerinde yapılır: aralık tüm izlerden çıkarılır ve boşluk kapanır. Her kesim Premiere’da Ctrl+Z ile geri alınabilir.': 'Cuts are made in place on the open sequence: the range is removed from every track and the gap closes. Each cut can be undone in Premiere with Ctrl+Z.',
    'Premiere’da bu zamana git ve mikrofonu dinle': 'Go to this time in Premiere and play the microphone',
    'Bu ayarlarla kesilecek bir sessizlik bulunmadı.': 'No silence to cut with these settings.',
    // captions page
    'Konuşma dili': 'Spoken language', 'Türkçe': 'Turkish', 'Otomatik algıla': 'Detect automatically',
    'Satır düzeni': 'Line layout', 'Otomatik (anlama göre)': 'Automatic (by meaning)', 'Sabit uzunluk': 'Fixed length',
    'Satır uzunluğu': 'Line length', 'karakter': 'characters',
    'Altyazı için tek konuşma izi seç. Sessizlikleri sileceksen önce kesimleri uygula; ardından yeni sekansı seçip altyazı oluştur.': 'Pick a single speech track for captions. If you are removing silences, apply the cuts first, then select the result and create captions.',
    'Bu seçim için kaydedilmiş metin bulundu.': 'Saved captions were found for this selection.', 'Çalışmayı aç': 'Open them',
    'Seçimden altyazı oluştur': 'Create captions from selection', '⚙ Ayarlar': '⚙ Settings', 'METNİ DÜZENLE': 'EDIT TEXT',
    '↻ Yeniden oluştur': '↻ Regenerate', '✦ Sosyal': '✦ Social', '⌨ Kısayollar': '⌨ Shortcuts', '↶ Geri al': '↶ Undo',
    '▾ Düzenleyiciyi aç': '▾ Open editor', 'Emin misin? Düzenlemeler gider · tekrar tıkla': 'Sure? Your edits will be lost · click again',
    'Satıra tıkla': 'Click a line', 'Videoda o ana git': 'Jump to that moment in the video', 'Satırı imlecin olduğu yerden böl': 'Split the line at the cursor',
    'Aynı altyazıda alt satıra geç': 'New line inside the same caption', 'Satır başındayken öncekiyle birleştir': 'At the start of a line: merge with the previous one',
    'Altyazıyı gizle / göster (videoyu kesmez)': 'Hide / show the caption (does not cut the video)', 'Önceki / sonraki satıra geç': 'Previous / next line',
    'Yazmayı bırak': 'Stop typing', 'Sınırı sürükle': 'Drag an edge',
    'Altyazının başlangıç/bitişini değiştir (kelimelere yapışır; Alt basılıyken serbest)': 'Change where a caption starts/ends (snaps to words; free while Alt is held)',
    'Tekerlek': 'Wheel', 'Dalga biçimini yakınlaştır / uzaklaştır': 'Zoom the waveform in / out',
    'Yeniden uygulamanın yeni bir altyazı katmanı ekleyeceğini biliyorum.': 'I understand that applying again adds another caption track.',
    'Sınırı sürükle: zamanı değiştir · Tıkla: o ana git · Tekerlek: yakınlaştır · Shift + tekerlek ya da boş yeri sürükle: kaydır': 'Drag an edge: change timing · Click: jump there · Wheel: zoom · Shift + wheel or drag empty space: scroll',
    'SRT kaydet': 'Save SRT', 'Sekansa altyazı ekle': 'Add captions to sequence',
    'Gizli · göstermek için tıkla (Alt+H)': 'Hidden · click to show (Alt+H)', 'Altyazıyı gizle (Alt+H)': 'Hide caption (Alt+H)',
    'Altyazıyı kaydet': 'Save captions', 'Ses dalga biçimi bu çalışma için bulunamadı.': 'The waveform of this work was not found.',
    // social panel
    'KELİME KELİME SOSYAL ALTYAZI': 'WORD-BY-WORD SOCIAL CAPTIONS', '✕ Kapat': '✕ Close', 'Ekranda kelime': 'Words on screen',
    '1 kelime': '1 word', 'En fazla 2': 'Up to 2', 'En fazla 3': 'Up to 3', 'En fazla 4': 'Up to 4', 'En fazla 5': 'Up to 5',
    'Vurgu': 'Highlight', 'Renkli kelime': 'Coloured word', 'Kutulu kelime': 'Boxed word', 'Vurgusuz': 'None',
    'Yazı tipi': 'Font', 'Renkler': 'Colours', 'Boyut': 'Size', 'Dikey konum': 'Vertical position',
    'BÜYÜK HARF': 'UPPER CASE', 'Noktalamayı kaldır': 'Remove punctuation', 'Kontur': 'Outline', 'Gölge': 'Shadow',
    'Konuşulan kelimeyi büyüt': 'Enlarge the spoken word', 'Üst kanal doluysa yeni video kanalı ekle': 'Add a video track if the top one is busy',
    'Vurgulu grafik olarak ekle': 'Add as highlighted graphics', 'Altyazı kanalı olarak ekle (vurgusuz, Premiere’da biçimlenir)': 'Add as a caption track (no highlight, styled in Premiere)',
    'Grafikler sekans boyutunda saydam PNG olarak çizilir, Project panelinde': 'Graphics are drawn as transparent PNGs at the sequence size, imported into the Project panel folder',
    'klasörüne alınır ve en üstteki boş video kanalına konur. Gizlediğin satırlar atlanır. Metni ya da zamanı değiştirirsen yeniden ekle; eski grafik kanalını silmeyi unutma.': 'and laid on the top empty video track. Hidden lines are skipped. If you change text or timing, add them again and delete the old graphics track.',
    'ÖRNEK': 'SAMPLE', 'ALTYAZI': 'CAPTION', 'METNİ': 'TEXT',
    // separation page
    'Ayırma modeli': 'Separation model', 'UVR Voc_FT · en temiz ses (önerilen)': 'UVR Voc_FT · cleanest voice (recommended)',
    'UVR Inst_HQ_4 · en temiz müzik': 'UVR Inst_HQ_4 · cleanest music', 'Spleeter · en hızlı': 'Spleeter · fastest',
    'ÇIKTILAR': 'OUTPUTS', 'Ses (konuşma / vokal)': 'Voice (speech / vocals)', 'Müzik': 'Music',
    'Kaynak ses izlerini sessize al': 'Mute the source tracks', 'Boş ses kanalı yoksa yeni kanal ekle': 'Add audio tracks if none are free',
    'Yukarıda işaretli ses izleri birlikte ayrılır. Sonuçlar Project panelinde': 'The ticked tracks above are separated together. Results go to the Project panel folder',
    'klasörüne alınır ve boş ses kanallarına, seçimin başladığı yere konur. İşlem bilgisayarda, işlemciyle yapılır; ses dışarı gönderilmez. UVR modelleri daha temiz ama daha yavaştır.': 'and are placed on free audio tracks where the selection starts. Processing runs on this computer’s CPU; audio is never sent out. UVR models are cleaner but slower.',
    'Sesi ve müziği ayır': 'Separate voice and music',
    'Atölye Ses Ayırma': 'Atölye Voice Separation', 'Atölye Sosyal Altyazı': 'Atölye Social Captions',
    // status page
    'Yerel işlem durumu': 'Local processing status', 'Çalışma alanı': 'Runs in', 'Adobe Premiere Pro paneli': 'Adobe Premiere Pro panel',
    'Analiz': 'Analysis', 'CPU · Yerel ses seviyesi': 'CPU · Local audio level', 'CPU · Whisper small Q5_1': 'CPU · Whisper small Q5_1',
    'Ekran kartı': 'Graphics card', 'GPU seçildiğinde kontrol edilir': 'Checked when GPU is chosen', 'Motor paketi': 'Engine package',
    'Kontrol ediliyor…': 'Checking…', 'İşlem başlatılmadı': 'Not started yet',
    'GPU ses analizi Direct3D 11 destekli ekran kartlarında çalışır. GPU altyazı bu sürümde NVIDIA CUDA kullanır. CPU seçeneği ekran kartı gerektirmez.': 'GPU audio analysis runs on Direct3D 11 graphics cards. GPU captions use NVIDIA CUDA in this version. The CPU option needs no graphics card.',
    'Bu sürüm normal hızlı, iç içe olmayan video/ses kliplerini hedefler. Geçiş, animasyonlu efekt, hız değişikliği ve grafik bulunan sekanslarda kesim durdurulur. XML aktarımında efekt görünümünü sonuç sekansında kontrol et.': 'This version targets normal-speed, non-nested video/audio clips. Cutting stops on sequences with transitions, animated effects, speed changes or graphics. When using XML transfer, check effects in the result sequence.',
    'Ses ve metin çevrimiçi bir servise gönderilmez. Yerel motor eklentinin arka planında çalışır; ayrı bir uygulama açılmaz. Model kurulum paketine dahildir.': 'Audio and text are never sent to an online service. The local engine runs in the background of the panel; no separate application opens. The model is included in the installer.',
    'Analiz ve altyazı çalışma dosyaları kullanıcı profilindeki': 'Analysis and caption working files are kept in the user profile, in',
    'klasöründe tutulur. Premiere’a eklenen SRT dosyaları buradan bağlıdır; projen tamamlanmadan çalışma dosyalarını silme.': '— SRT files added to Premiere link to these files; do not delete them before your project is finished.',
    'Hazır. Premiere bağlantısı yalnızca düğmeye bastığında başlar.': 'Ready. Premiere is only contacted when you press a button.',
    'Tanılama kaydını göster': 'Show diagnostic log', 'İptal et': 'Cancel', 'Geri almak için Premiere’da Ctrl+Z.': 'Undo in Premiere with Ctrl+Z.',
    'Motor ve model kurulu': 'Engine and model installed', 'Eksik · tam paketi yeniden kur': 'Missing · reinstall the full package',
    'İşlem başlatıldığında kontrol edilir': 'Checked when processing starts', 'Kullanılamıyor · CPU seçebilirsin': 'Not available · you can choose CPU',
    'GPU · Direct3D 11 ses analizi': 'GPU · Direct3D 11 audio analysis', 'GPU · NVIDIA CUDA · Whisper': 'GPU · NVIDIA CUDA · Whisper',
    'GPU desteği kontrol edilecek': 'GPU support will be checked', 'Yerel işlemci kullanılacak': 'The local processor will be used',
    'Whisper small Q5_1 · çok dilli': 'Whisper small Q5_1 · multilingual', 'Spleeter 2 parça': 'Spleeter 2-stems',
    // aria / titles
    'Araçlar': 'Tools', 'İşlem aralığı': 'Processing range', 'İşlenecek kanal': 'Track to process', 'Konuşma profili': 'Speech profile',
    'Ses ve kesim aralıkları': 'Audio and cut ranges', 'Seçim, dil ve yeniden oluşturma ayarları': 'Selection, language and regenerate settings',
    'Bu sekansın seçimini güncel ayarlarla yeniden yazıya dök': 'Transcribe this sequence’s selection again with the current settings',
    'Kelime kelime vurgulu sosyal medya altyazısı (Reels, Shorts, TikTok)': 'Word-by-word highlighted social captions (Reels, Shorts, TikTok)',
    'Klavye kısayolları': 'Keyboard shortcuts', 'Sosyal medya altyazısı': 'Social media captions', 'Kapat (Esc)': 'Close (Esc)',
    'Altyazı önizlemesi': 'Caption preview', 'Yazı rengi': 'Text colour', 'Vurgu rengi': 'Highlight colour',
    'Metinde ara…': 'Search text…', 'Altyazıda ara': 'Search captions', 'Ses dalga biçimi ve altyazı blokları': 'Waveform and caption blocks',
    'Dil / Language': 'Language / Dil',
    // status and error messages (complete)
    'Kurgu Atölyesi yalnızca Premiere Pro içindeki Extensions menüsünden açılır.': 'Kurgu Atölyesi only opens from the Extensions menu inside Premiere Pro.',
    'Yerel modüller hazırlanıyor…': 'Preparing local modules…', 'Yerel işlem servisi hazırlanıyor…': 'Preparing the local service…',
    'Yerel Node bağlantısı bulunamadı. Açılış kontrolü ile Node panelini dene.': 'The local Node connection was not found. Try the Node panel of the startup check.',
    'Bu panel yalnızca Adobe Premiere Pro içinde çalışır.': 'This panel only works inside Adobe Premiere Pro.',
    'Premiere bağlantısı zamanında yanıt vermedi. Seçimi oku ile yeniden bağlanabilirsin.': 'Premiere did not answer in time. Use Read selection to reconnect.',
    'Premiere işlemi tamamlayamadı.': 'Premiere could not complete the operation.',
    'Premiere köprü dosyası eksik. Güncellemeyi tam olarak kur.': 'The Premiere bridge file is missing. Install the full update.',
    'Premiere köprüsünün sürümü eşleşmiyor; paneli kapatıp yeniden aç.': 'The Premiere bridge version does not match; close and reopen the panel.',
    'Analiz ayarları değişti. Sessizlikleri tekrar analiz et.': 'Analysis settings changed. Analyse the silences again.',
    'Seçim okunuyor…': 'Reading selection…', 'Bu sekansta klip bulunan kanal yok.': 'No track in this sequence holds clips.',
    'Bu aralıkta ses klibi bulunamadı.': 'No audio clip in this range.',
    'Bu aralıkta ses yok. Konuşma sesi içeren bir klip veya In/Out alanı seç.': 'There is no audio in this range. Select a clip or In/Out range that contains speech.',
    'İşlemek için en az bir konuşma ses izi seç.': 'Pick at least one speech track to process.',
    'Altyazı zamanı güncellendi. Geri almak için ↶ Geri al.': 'Caption timing updated. Use ↶ Undo to revert.',
    'Önce altyazı oluştur.': 'Create captions first.', 'Gösterilecek altyazı yok. Gizli olmayan satır bulunmalı.': 'Nothing to show. At least one line must be visible.',
    'Grafik çizilemedi.': 'A graphic could not be drawn.',
    'Ses izi seçimi değişti. Yeni analiz oluştur.': 'Track selection changed. Run a new analysis.',
    'Yeni sekans oluşturuldu. Özgün sekans değişmedi.': 'New sequence created. The original sequence is unchanged.',
    'Kaydedilmiş altyazı çalışması açıldı.': 'Saved caption work opened.',
    'Yeniden uygulamak için yeni katman oluşturma seçeneğini işaretle.': 'Tick the option to create another track before applying again.',
    'Altyazılar Premiere sekansına eklendi.': 'Captions added to the Premiere sequence.', 'SRT dosyası kaydedildi.': 'SRT file saved.',
    'İptal bekleniyor. Premiere ses aktarımı sürüyorsa bittikten sonra duracak.': 'Cancelling. If Premiere is exporting audio, it stops after that export.',
    'Adobe kurulum klasörü bulunamadı.': 'The Adobe installation folder was not found.',
    'Premiere’ın WAV preset’i bulunamadı; kurulumunu kontrol et.': 'Premiere’s WAV preset was not found; check your installation.',
    'Premiere’ın WAV dışa aktarma preset’i bulunamadı; kurulumunu kontrol et.': 'Premiere’s WAV export preset was not found; check your installation.',
    'İşlem iptal edildi.': 'Operation cancelled.', 'Bir konuşma ses izi seç.': 'Pick a speech track.',
    'Dışa aktarılan ses seçili aralıkla eşleşmiyor; timeline değiştirilmedi.': 'The exported audio does not match the selected range; the timeline was not changed.',
    'Dışa aktarılan ses seçili aralıkla eşleşmiyor; işlem durduruldu.': 'The exported audio does not match the selected range; stopped.',
    'İşlem aygıtı geçersiz.': 'Invalid processing device.',
    'GPU ses motoru eksik. Tam güncelleme paketini kur veya CPU seç.': 'The GPU audio engine is missing. Install the full update package or choose CPU.',
    'GPU analizi doğrulanamadı. CPU seçerek tekrar deneyebilirsin.': 'GPU analysis could not be verified. You can retry with CPU.',
    'Uygulanacak bir kesim seçilmedi.': 'No cut is selected to apply.', 'Kesimler sekansa uygulanıyor…': 'Applying cuts to the sequence…',
    'Premiere sekansı hazırlanıyor...': 'Preparing the Premiere sequence...', 'Ayırma modeli seçilmedi.': 'No separation model chosen.',
    'En az bir çıktı seç: Ses veya Müzik.': 'Choose at least one output: Voice or Music.', 'Ayrılacak en az bir ses izi seç.': 'Pick at least one track to separate.',
    'Ses 44,1 kHz stereoya çevriliyor…': 'Converting audio to 44.1 kHz stereo…', 'Ayırma motoru çıktı üretmedi.': 'The separation engine produced no output.',
    'Premiere’a ekleniyor…': 'Adding to Premiere…',
    'Yerel altyazı motoru/modeli eksik. Tam kurulum paketini kullan.': 'The local caption engine/model is missing. Use the full installer.',
    'İlk sürümde altyazı için tek konuşma izi seç. Birleştirilmiş mikrofon izini kullanabilirsin.': 'Pick a single speech track for captions. You can use a combined microphone track.',
    'GPU altyazı motoru eksik. Tam güncellemeyi kur veya CPU seç.': 'The GPU caption engine is missing. Install the full update or choose CPU.',
    'GPU altyazı bu sürümde NVIDIA CUDA gerektirir. Bu bilgisayarda CPU seçeneğini kullanabilirsin.': 'GPU captions need NVIDIA CUDA in this version. Use the CPU option on this computer.',
    'Altyazı GPU kullanımı doğrulanamadı; CPU’ya sessizce geçilmedi. CPU seçerek yeniden deneyebilirsin.': 'GPU use for captions could not be verified; it did not silently switch to CPU. You can retry with CPU.',
    'GPU altyazı çıktısı geçersiz.': 'Invalid GPU caption output.', 'Yerel motor altyazı dosyası üretmedi.': 'The local engine produced no caption file.',
    'Konuşma metni bulunamadı. Doğru ses izini seçtiğini kontrol et.': 'No speech found. Check that you picked the right track.',
    'Altyazı çalışma klasörü bulunamadı.': 'The caption working folder was not found.', 'Geçersiz grafik klasörü.': 'Invalid graphics folder.',
    'Gösterilecek altyazı yok.': 'No captions to show.',
    'Premiere’da bir sekans aç ve timeline’dan klip veya In/Out aralığı seç.': 'Open a sequence in Premiere and select a clip or In/Out range on the timeline.',
    'Sekans kare hızı okunamadı.': 'Could not read the sequence frame rate.', 'Sekansın kare hızı okunamadı.': 'Could not read the sequence frame rate.',
    'Timeline’da tek bir video klibi seç. Birden çok klibi işlemek için In/Out aralığı kullan.': 'Select a single video clip on the timeline. Use an In/Out range to process several clips.',
    'Timeline’da I ve O tuşlarıyla başlangıç ve bitiş noktası belirle.': 'Set start and end points on the timeline with the I and O keys.',
    'In/Out aralığı': 'In/Out range', 'İşlenecek kanalı seç.': 'Choose the track to process.',
    'Geçerli işlem hedefi seçilmedi.': 'No valid target chosen.', 'Seçilen aralık sekans sınırları dışında veya boş.': 'The selected range is outside the sequence or empty.',
    'İlk sürümde tek işlem en fazla iki saat olabilir. Daha kısa bir In/Out aralığı seç.': 'One operation can be at most two hours. Choose a shorter In/Out range.',
    'Timeline, seçili klip veya In/Out aralığı değişti. Seçimi yeniden oku ve tekrar analiz et.': 'The timeline, selected clip or In/Out range changed. Read the selection and analyse again.',
    'Geçersiz çalışma dosyası.': 'Invalid working file.', 'Çalışma klasörü bulunamadı.': 'Working folder not found.',
    'Seçili ses izi bulunamadı.': 'The selected audio track was not found.', 'Premiere WAV dışa aktarma preset’i bulunamadı.': 'Premiere WAV export preset not found.',
    'Premiere stereo WAV dışa aktarma preset’i bulunamadı.': 'Premiere stereo WAV export preset not found.',
    'Ayrılan seslerin ait olduğu sekans projede bulunamadı.': 'The sequence the separated audio belongs to is not in the project.',
    'Yerleştirilecek dosya yok.': 'No files to place.', 'Ayrılan sesler Premiere’a alınamadı.': 'The separated audio could not be imported into Premiere.',
    'Yeni ses kanalı eklenemedi.': 'Could not add a new audio track.',
    'Hızı değiştirilmiş veya ters oynatılan klipler ilk sürümde kesilemez.': 'Speed-changed or reversed clips cannot be cut in this version.',
    'Kesim sonucu bulunamadı.': 'Cut result not found.', 'Kesilmiş sekans Premiere’a aktarılamadı.': 'The cut sequence could not be imported into Premiere.',
    'XML içe alındı ancak sonuç sekansı doğrulanamadı. Project panelini kontrol et.': 'The XML was imported but the result sequence could not be verified. Check the Project panel.',
    'Kesim aralığı seçimin dışında. Yeniden analiz et.': 'A cut lies outside the selection. Analyse again.',
    'Kesim aralıkları çakışıyor. Yeniden analiz et.': 'Cuts overlap. Analyse again.',
    'Bu Premiere sürümünde yerinde kesim komutu bulunamadı. Yeni sekansa uygula seçeneğini kullan.': 'This Premiere version has no in-place cut command. Use the new-sequence option.',
    'Altyazı çalışma dosyası bulunamadı.': 'Caption working file not found.', 'Bu Premiere sürümünde altyazı katmanı API’si bulunamadı.': 'This Premiere version has no caption track API.',
    'SRT Premiere’a alınamadı.': 'The SRT could not be imported into Premiere.', 'İçe alınan altyazı bulunamadı.': 'The imported captions were not found.',
    'Premiere altyazı katmanını oluşturamadı.': 'Premiere could not create the caption track.',
    'Altyazının ait olduğu sekans projede bulunamadı.': 'The sequence these captions belong to is not in the project.',
    'Sekans kare boyutu okunamadı.': 'Could not read the sequence frame size.', 'Yerleştirilecek grafik yok.': 'No graphics to place.',
    'En üst video kanalı bu aralıkta dolu. Boş bir üst kanal aç veya “yeni kanal ekle” seçeneğini işaretle.': 'The top video track is busy in this range. Add an empty track on top or tick “add a video track”.',
    'Grafik kanalı bulunamadı.': 'Graphics track not found.', 'Grafik dosyası bulunamadı.': 'Graphic file not found.', 'Grafikler Premiere’a alınamadı.': 'The graphics could not be imported into Premiere.',
    'Önizleme için analizin ait olduğu sekansı aç.': 'Open the sequence this analysis belongs to for preview.', 'Bilinmeyen panel komutu.': 'Unknown panel command.',
    'Premiere geçerli bir WAV dosyası üretmedi.': 'Premiere did not produce a valid WAV file.', 'WAV dosyası eksik veya bozuk.': 'WAV file missing or damaged.',
    'Analiz için PCM 16-bit WAV gerekli.': 'Analysis needs PCM 16-bit WAV.', 'En az bir konuşma ses izi seç.': 'Pick at least one speech track.',
    'Ses izlerinin süreleri eşleşmiyor; analizi yeniden başlat.': 'Track lengths do not match; start the analysis again.',
    'Sessizlik ayarları geçersiz.': 'Invalid silence settings.', 'Sessizlik ayarları izin verilen aralıkta değil.': 'Silence settings are out of range.',
    'Bu eşikte konuşma bulunamadı. Tamamını silmek yerine kesimler durduruldu; eşiği düşürüp tekrar dene.': 'No speech at this threshold. Rather than deleting everything, cutting was stopped; lower the threshold and retry.',
    'İşlem aralığı geçersiz.': 'Invalid processing range.', 'Kesim aralıkları geçersiz veya çakışıyor.': 'Cut ranges are invalid or overlap.',
    'Seçili aralığın tamamı silinemez.': 'The whole selected range cannot be deleted.', 'Sekans kare hızı bilinmiyor.': 'Sequence frame rate unknown.',
    'Dış kaynak içeren timeline XML dosyası işlenemez.': 'Timeline XML with external references cannot be processed.',
    'Premiere FCP7 XML çıktısı bekleniyordu.': 'Expected FCP7 XML from Premiere.', 'XML içinde ana sekans bulunamadı.': 'No main sequence in the XML.',
    'XML kare hızı seçili sekansla eşleşmiyor.': 'XML frame rate does not match the selected sequence.', 'Sekans medya bilgisi bulunamadı.': 'Sequence media information not found.',
    'İç içe veya multicam sekans ilk sürümde kesilemez.': 'Nested or multicam sequences cannot be cut in this version.',
    'Geçiş efekti bulunan sekans ilk sürümde kesilemez. Önce geçişsiz bir kopya kullan.': 'Sequences with transitions cannot be cut in this version. Use a copy without transitions.',
    'Anahtar kareli efekt bulunan sekans ilk sürümde kesilemez; animasyonun zamanını korumak için işlem durduruldu.': 'Sequences with keyframed effects cannot be cut in this version; stopped to keep the animation timing.',
    'Grafik veya jeneratör bulunan sekans ilk sürümde kesilemez.': 'Sequences with graphics or generators cannot be cut in this version.',
    'Hızı değiştirilmiş klipler ilk sürümde kesilemez.': 'Speed-changed clips cannot be cut in this version.',
    'Timeline içinde desteklenmeyen klip zamanı var.': 'The timeline has an unsupported clip timing.', 'İç içe sekans desteklenmiyor.': 'Nested sequences are not supported.',
    'Kaynak klibin zaman aralığı geçersiz.': 'Invalid source clip range.', 'Kaynak zaman bilgisi geçersiz.': 'Invalid source timing.',
    'Grafik veya kaynağı olmayan bir klip işlenemiyor.': 'A graphic or a clip without a source cannot be processed.',
    'Bir klibin kaynak dosyası çözümlenemedi.': 'The source file of a clip could not be resolved.', 'Seçili aralıkta aktarılabilecek klip yok.': 'No clip in the selected range can be transferred.',
    'Geçerli bir WAV dosyası değil.': 'Not a valid WAV file.', 'WAV dosyasında biçim veya veri bölümü yok.': 'The WAV file has no format or data chunk.',
    'WAV kanal sayısı veya örnekleme hızı geçersiz.': 'Invalid WAV channel count or sample rate.', 'Altyazı motoru geçersiz zaman döndürdü.': 'The caption engine returned an invalid time.',
    'Satır uzunluğu 12–80 karakter olmalı.': 'Line length must be 12–80 characters.', 'Altyazı zamanı geçersiz.': 'Invalid caption time.',
    'Altyazı zamanları çakışıyor veya geçersiz.': 'Caption times overlap or are invalid.', 'Altyazı süresi bir milisaniyeden kısa.': 'A caption is shorter than a millisecond.',
    'Bölmek için metnin ortasına imleci yerleştir.': 'Put the cursor inside the text to split.', 'Bu altyazı bölmek için çok kısa.': 'This caption is too short to split.'
  };

  // Messages built around values (numbers, names). Order of Turkish and English differs, so these are rewritten whole.
  const RULES = [
    [/^Kurgu Atölyesi · Sürüm (.+)$/, (m, v) => 'Kurgu Atölyesi · Version ' + v],
    [/^(\d+) altyazı bloğu hazır · (\w+)\. Metni kontrol edip sekansa ekle\.$/, (m, n, d) => n + ' caption blocks ready · ' + d + '. Check the text and add it to the sequence.'],
    [/^(\d+) altyazı bloğu hazır\. (.*)$/, (m, n, rest) => n + ' caption blocks ready. ' + tr(rest)],
    [/^(\d+) kesim önerisi hazır · (\w+) · eşik (-?\d+) dB\.$/, (m, n, d, db) => n + ' cuts proposed · ' + d + ' · threshold ' + db + ' dB.'],
    [/^(\d+) kesim uygulandı · (.+) kısaldı\.(.*)$/, (m, n, t, rest) => n + ' cuts applied · ' + t + ' shorter.' + (rest ? ' ' + tr(rest.trim()) : '')],
    [/^(.+) · (.+) ses (.+) içinde ayrıldı\.$/, (m, model, a, b) => model + ' · ' + a + ' of audio separated in ' + b + '.'],
    [/^(\d+) yeni ses kanalı eklendi\.$/, (m, n) => n + ' new audio track(s) added.'],
    [/^(\d+) dosya için boş kanal yok; Project panelinde “(.+)” klasöründe\.$/, (m, n, b) => 'No free track for ' + n + ' file(s); they are in the “' + b + '” folder of the Project panel.'],
    [/^Sessize alınan kaynak izler: (.+) \(M düğmesinden geri açabilirsin\)\.$/, (m, l) => 'Muted source tracks: ' + l + ' (unmute with the M button).'],
    [/^Ayırma tamamlandı · (.+)\. Geri almak için Premiere’da Ctrl\+Z\.$/, (m, x) => 'Separation finished · ' + x + '. Undo in Premiere with Ctrl+Z.'],
    [/^(\d+) grafik (V\d+) kanalına eklendi( \(yeni kanal\))?\. Geri almak için Premiere’da Ctrl\+Z\.(?: Ancak (\d+) grafiğin süresi beklenenden farklı; kanalı kontrol et\.)?$/, (m, n, t, added, wrong) => n + ' graphics added to track ' + t + (added ? ' (new track)' : '') + '. Undo in Premiere with Ctrl+Z.' + (wrong ? ' However ' + wrong + ' graphics have an unexpected length; check the track.' : '')],
    [/^(\d+) kısa altyazı yeni bir altyazı kanalına eklendi\. Görünümü Premiere’ın Essential Graphics panelinden ayarlayabilirsin\.$/, (m, n) => n + ' short captions added to a new caption track. Style them in Premiere’s Essential Graphics panel.'],
    [/^(\d+) grafik çok fazla\. .*$/, (m, n) => n + ' graphics are too many. Create captions for a shorter part, or use “Add as a caption track”.'],
    [/^Grafikler çiziliyor · (\d+) \/ (\d+)$/, (m, a, b) => 'Drawing graphics · ' + a + ' / ' + b],
    [/^Premiere’a yerleştiriliyor · (\d+) \/ (\d+)$/, (m, a, b) => 'Placing in Premiere · ' + a + ' / ' + b],
    [/^(\d+) ekran grubu · (\d+) grafik · (\d+×\d+)( \(varsayılan; Premiere bağlanınca güncellenir\))?$/, (m, g, s, f, d) => g + ' screen groups · ' + s + ' graphics · ' + f + (d ? ' (default; updated once Premiere connects)' : '')],
    [/^(.+) · kayıtlı altyazı açıldı\.$/, (m, s) => s + ' · saved captions opened.'],
    [/^(.+) · bu sekans için altyazı yok\. Seçimden altyazı oluştur\.$/, (m, s) => s + ' · no captions for this sequence. Create captions from the selection.'],
    [/^Seçim hazır · (.+)\.$/, (m, d) => 'Selection ready · ' + d + '.'],
    [/^Premiere bağlantısı hazır · (.+) · köprü (.+)$/, (m, a, b) => 'Premiere connected · ' + a + ' · bridge ' + b],
    [/^Metin kaydedilemedi: (.*)$/, (m, e) => 'Text could not be saved: ' + tr(e)],
    [/^Premiere köprüsü yüklenemedi: (.*)$/, (m, e) => 'The Premiere bridge could not be loaded: ' + e],
    [/^(\S+) kanalındaki ilk klipten son klibe kadar işle$/, (m, t) => 'Process track ' + t + ' from its first clip to its last'],
    [/^(\d+) kesimi sekansa uygula ?$/, (m, n) => 'Apply ' + n + ' cuts to sequence '],
    [/^(.+) altyazı metni$/, (m, t) => 'caption text ' + t],
    [/^Ses hazırlanıyor · (.+)$/, (m, x) => 'Preparing audio · ' + x],
    [/^Sessizlikler hesaplanıyor · (.+)$/, (m, x) => 'Finding silences · ' + x],
    [/^Altyazı hazırlanıyor · GPU · (\d+) \/ (\d+) sn$/, (m, a, b) => 'Transcribing · GPU · ' + a + ' / ' + b + ' s'],
    [/^Altyazı hazırlanıyor · (\w+) üzerinde\.$/, (m, d) => 'Transcribing · on ' + d + '.'],
    [/^Ses ve müzik ayrılıyor · (.+)$/, (m, x) => 'Separating voice and music · ' + x],
    [/^Son ([\d,]+) saniye yazıya dökülemedi; o bölümü dinleyip kontrol et\.$/, (m, s) => 'The last ' + s.replace(',', '.') + ' seconds could not be transcribed; listen to that part and check it.'],
    [/^(.+) modeli veya ayırma motoru eksik\. Tam paketi kur\.$/, (m, x) => x + ' model or the separation engine is missing. Install the full package.'],
    [/^Yerel motor başlatılamadı: (.*)$/, (m, e) => 'The local engine could not start: ' + e],
    [/^Yerel işlem motoru tamamlanamadı\. (.*)$/s, (m, e) => 'The local engine did not finish. ' + e.replace(/^Kod: (\S+)\. Motor ve sürücü dosyalarını kontrol et veya CPU seç\.$/, 'Code: $1. Check the engine and driver files or choose CPU.')],
    [/^(\S+) kanalı bu sekansta yok\. Kanal listesinden seç\.$/, (m, t) => 'Track ' + t + ' is not in this sequence. Pick one from the list.'],
    [/^(\S+) kanalında klip yok\. Dolu bir kanal seç\.$/, (m, t) => 'Track ' + t + ' has no clips. Pick a filled track.'],
    [/^(\S+) kanalı · (.*)$/, (m, t, n) => 'Track ' + t + ' · ' + n],
    [/^Premiere ses dışa aktarımını tamamlayamadı\. (.*)$/, (m, e) => 'Premiere could not finish the audio export. ' + e],
    [/^Premiere timeline XML çıktısı oluşturamadı\. (.*)$/, (m, e) => 'Premiere could not create the timeline XML. ' + e],
    [/^Ayrılan ses dosyası bulunamadı: (.*)$/, (m, e) => 'Separated audio file not found: ' + e],
    [/^İçe alınan dosya bulunamadı: (.*)$/, (m, e) => 'Imported file not found: ' + e],
    [/^Yeni ses kanalı eklenemedi \((.*)\)\.$/, (m, e) => 'Could not add a new audio track (' + e + ').'],
    [/^Kilitli iz var \((.*)\)\. .*$/, (m, t) => 'Track ' + t + ' is locked. In-place cutting shifts all tracks together; unlock it or use the new-sequence option.'],
    [/^Premiere kesimi reddetti \((.*)$/, (m, e) => 'Premiere refused the cut (' + e],
    [/^Kesim beklenen süreyi çıkarmadı \((.*) kare\); geri alındı\.$/, (m, e) => 'The cut did not remove the expected length (' + e + ' frames); undone.'],
    [/^Bu altyazının ait olduğu sekans \((.*)\) projede bulunamadı\.$/, (m, s) => 'The sequence these captions belong to (' + s + ') is not in the project.'],
    [/^Yeni video kanalı eklenemedi(.*)\. Sekansa elle boş bir üst video kanalı ekleyip tekrar dene\.$/, (m, e) => 'Could not add a video track' + e + '. Add an empty video track on top by hand and retry.'],
    [/^İçe alınan grafik bulunamadı \((\d+)\)\.$/, (m, n) => 'Imported graphic not found (' + n + ').'],
    [/^Altyazı motoru bozuk bir sonuç döndürdü \(satır (\d+)\)\.$/, (m, n) => 'The caption engine returned a damaged result (line ' + n + ').'],
    [/^Premiere timeline XML okunamadı: (.*)$/, (m, e) => 'Premiere timeline XML could not be read: ' + e],
    [/^Desteklenmeyen WAV biçimi \((.*)$/, (m, e) => 'Unsupported WAV format (' + e]
  ];

  // Pieces that appear inside composed texts (track chips, selection line, durations).
  function pieces(s) {
    return s
      .replace(/(\d+) klip · /g, (m, n) => n + (n === '1' ? ' clip · ' : ' clips · '))
      .replace(/(\d+) dk (\d+) sn/g, '$1 min $2 s')
      .replace(/(\d+),(\d+) sn\b/g, '$1.$2 s')
      .replace(/(\d+) sn\b/g, '$1 s')
      .replace(/ Geri almak için Premiere’da Ctrl\+Z\.$/, ' Undo in Premiere with Ctrl+Z.');
  }

  function tr(text) {
    if (lang !== 'en' || typeof text !== 'string') return text;
    const lead = text.match(/^\s*/)[0], tail = text.match(/\s*$/)[0], core = text.trim();
    if (!core) return text;
    if (Object.prototype.hasOwnProperty.call(EXACT, core)) return lead + EXACT[core] + tail;
    for (const [re, fn] of RULES) { const m = core.match(re); if (m) return lead + pieces(fn(...m)) + tail; }
    // A status line can be several sentences ("X. Geri almak için …"): translate them one by one.
    const parts = core.split(/(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ])/);
    if (parts.length > 1) { const done = parts.map(p => tr(p)); if (done.some((p, i) => p !== parts[i])) return lead + pieces(done.join(' ')) + tail; }
    // "Sequence name · error message": translate the pieces that are known texts.
    const segs = core.split(' · ');
    // Short pieces may be track or sequence names, so only sentence-length pieces are looked up.
    if (segs.length > 1) { const done = segs.map(p => p.split(' ').length >= 3 && Object.prototype.hasOwnProperty.call(EXACT, p) ? EXACT[p] : p); if (done.some((p, i) => p !== segs[i])) return lead + pieces(done.join(' · ')) + tail; }
    return lead + pieces(core) + tail;
  }

  const ATTRS = ['title', 'placeholder', 'aria-label'];
  function skip(el) { return !el || el.closest('script,style,textarea,[data-no-i18n]'); }
  function textNode(n) { if (skip(n.parentElement)) return; const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
  function element(el) { if (skip(el)) return; ATTRS.forEach(a => { const v = el.getAttribute(a); if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } }); }
  function walk(root) {
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1) return;
    element(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) textNode(n); else element(n); }
  }
  function start() {
    document.documentElement.lang = lang;
    const picker = document.getElementById('ui-language');
    if (picker) {
      picker.value = lang;
      picker.addEventListener('change', () => {
        if (document.querySelector('footer.busy')) { picker.value = lang; return; }
        try { localStorage.setItem('ka-lang', picker.value); } catch (_) {}
        window.dispatchEvent(new Event('ka-language'));
        location.reload();
      });
    }
    if (lang !== 'en') return;
    document.title = tr(document.title);
    walk(document.body);
    new MutationObserver(list => list.forEach(m => {
      if (m.type === 'characterData') textNode(m.target);
      else if (m.type === 'attributes') element(m.target);
      else m.addedNodes.forEach(walk);
    })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  window.KAi18n = { lang: () => lang, t: tr };
  start();
})();
