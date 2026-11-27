# Kurgu Atölyesi doğrulama kaydı

Bu dosya geliştirme sırasındaki denemeleri kaydeder. Aşağıdaki 0.x numaraları 1.0.0 öncesi geliştirme aşamalarıdır; proje bu aşamalarda **ECD Kurgu** adını taşıyordu.

## 1.1.0 — İngilizce arayüz (27 Kasım 2026)

- Panelin sağ üstünde TR / EN seçici. `extension/i18n.js` ekrana çıkan her metni (etiketler, durum satırları, Premiere ve motor hataları, ipuçları) çevirir; altyazı metni, sekans ve kanal adları çevrilmez. İngilizce seçiliyken Premiere’da oluşturulan klasör ve klip adları da İngilizcedir.
- Doğrulama: `tests/i18n.test.js`; `node scripts/screenshots.js en` dört ekranı İngilizce açıp Türkçe kalan metinleri listeler (liste boş).

## 1.0.0 — Kurgu Atölyesi adı ve kelime kelime sosyal altyazı (27 Kasım 2026)

- Ad, eklenti kimliği (`com.kurguatolyesi.premiere`) ve çalışma klasörü (`%LOCALAPPDATA%/Kurgu Atolyesi`) değişti. Kurulum betiği eski adla kurulu paneli kaldırır; eski çalışma klasörü Premiere projelerine bağlı olabileceği için yerinde bırakılır ve kayıtlı altyazılar oradan da açılır.

- Gruplama ve kare zamanlaması (core/social.js), servis akışı ve Premiere köprüsü (placeOverlays / checkOverlays / frameInfo) birim testleriyle doğrulandı: 62 test geçiyor. Arayüz denetimleri: `scripts/ui-check-social.js`, `scripts/ui-check-separation.js`.
- Panel, Premiere taklidiyle başsız Chrome'da denendi: önizleme 1080×1920 oranında, renkli ve kutulu vurgu, PNG üretimi, ayarların hatırlanması, Esc ile kapanma.
- **Gerçek Premiere'da henüz yerleştirilmedi.** Klon sekans üzerinde başlayan deneme sırasında Premiere kapandı (çökme kaydı yok; klon ve deneme klasörü kapanmadan önce silinmişti). Bilinmeyen: PNG'nin çıkış noktası (setOutPoint) bu sürümde süreyi belirliyor mu; belirlemezse klip sonu ayrıca kesiliyor, o da olmazsa panel kaç grafiğin süresinin yanlış olduğunu bildiriyor.


## 0.3.0 — gerçek Premiere Pro 26.5.3 doğrulaması (11–12 Kasım 2026)

Aşağıdakiler gerçek bir projede (çok izli, 29.97 fps, 8 video izi, grafik ve müzik içeren sekans) çalıştırılarak görüldü. Sekansı değiştiren denemeler sekansın kopyasında yapıldı ve kopya silindi.

- **Panel açılışı:** Panel Premiere içinde tam boyutta çiziliyor, köprü `26.5.3 · köprü 0.3.0` olarak bağlanıyor.
- **Sessizlik analizi:** Kullanıcı gerçek klipte çalıştırdı (8 kesim, 12,0 sn).
- **Yerinde kesim:** 30–60 ve 150–180. kareler kesildi; sekans 729 → 669 kare oldu, bütün izler aynı noktalardan kesilip birlikte kaydı, iz hedefleme ayarları eski haline döndü, yedek sekans oluştu.
- **Altyazı:** 24,3 sn Türkçe konuşma GPU ile 4 saniyede 7 bloğa döküldü ve `createCaptionTrack` ile sekansa yeni altyazı izi olarak eklendi.

- **Altyazı düzenleyicisi (0.3.1):** Satırlar zaman · göz ikonu · metin olarak tek sıraya indirildi. Canlı panelde denendi: zamana veya metne tıklayınca Premiere o saniyeye gidiyor; video oynarken o anki satır vurgulanıyor (dokuz saniyelik oynatmada satır geçişi doğru anda oldu); Enter böl, satır başında Backspace birleştir, Alt+H ve göz ikonu gizle/göster çalışıyor.

- **Kelime zamanları (0.3.2, GPU):** Motorun token zamanları kelimelere bağlanıyor; bölme, birleştirme ve satır uzunluğu bölmesi kelimenin gerçek başlangıcını kullanıyor. Aynı Türkçe kayıtta Cutback'in satır başladığı dokuz kelimenin hepsi ECD'de de aynı saniyede başlıyor (en büyük fark 0,3 sn). Metinde yazım düzeltmesi kelime zamanlarını korur; kelime eklenip silinirse o satır için eski uzunluk tahminine dönülür. CPU yolunda (Auto-Editor) kelime zamanı yok, tahmin kullanılır.

- **Yedek sekans kaldırıldı (0.3.3):** Kullanıcı isteğiyle yerinde kesim artık Project paneline yedek sekans eklemiyor; geri alma Premiere’ın Ctrl+Z geçmişiyle yapılır.

- **Altyazı zaman şeridi (0.3.4):** Listenin altında dalga biçimi, altyazı blokları, kelime başları ve oynatma imleci gösteriliyor. Canlı panelde denendi: ortak sınırı sürüklemek iki komşu satırı birlikte değiştiriyor ve Premiere imlecini yeni sınıra götürüyor; Geri al eski zamanlara döndürüyor; şeritte tıklanan nokta Premiere’da açılıyor ve o satır seçiliyor. Sınırlar kelime zamanlarına yapışıyor (Alt ile serbest), komşu bloğu geçemiyor, blok 0,1 sn’den kısa olamıyor (tarayıcıda test verisiyle ayrıca doğrulandı).

- **Tam ekran altyazı düzenleyicisi (0.3.5):** Altyazı oluşunca ayarlar gizleniyor; liste kendi kutusunda kayıyor, zaman şeridi ve düğmeler altta sabit. Kullanıcının bildirdiği sorun: Enter ile her bölmede sayfa kayıyordu. Panel dosyalarıyla, Premiere taklit edilerek 700×950 boyutta ölçüldü: 18 satırlık liste 32 satıra bölünürken şerit ekranda hiç yer değiştirmedi, sayfa kaymadı, düzenlenen satır hep görünür kaldı. Gerçek Premiere panelinde henüz denenmedi (kullanıcı o sırada panelde çalışıyordu).

- **Otomatik satır düzeni (0.3.6):** Satırlar cümle sonu, virgül, konuşma duraklaması ve Türkçe yan cümle eklerinde (-sa/-se, -ken, -ınca, -arak, -ıp…) bölünüyor; satır “bir, ve, bu, aynı, bazen…” ile bitmiyor, “de/da, gibi, için, mi…” ile başlamıyor; satır en çok 40 karakter, blok en çok 6,5 sn. İki gerçek kaydın motor çıktısında sabit bölmeyle karşılaştırıldı (ör. “Tam tersi içinde / aynı şeyi söyleyebiliriz.”). Sabit uzunluk seçeneği eski davranışla duruyor.
- **Altyazı sekansa ait (0.3.6):** Kayıtlı altyazı, timeline parmak izine değil sekans kimliğine bağlı; klip düzenlense de bulunuyor. Premiere’da sekans değişince panel o sekansın altyazısını açıyor, yoksa boş geliyor. “Sekansa altyazı ekle” altyazıyı açık olan sekansa değil kendi sekansına ekliyor. Canlı panelde: yeniden açılan panelde Altyazı sekmesine geçince açık sekansın kayıtlı 11 satırı kendiliğinden geldi. Sekanslar arası geçiş ve “Yeniden oluştur” iki tıklama onayı test ortamında doğrulandı.

- **Kanal hedefi (0.3.7):** İşlem hedefine “Kanal” eklendi: panel klip bulunan V/A kanallarını listeliyor, seçilen kanalın ilk klibinden son klibine kadar işleniyor; In/Out gerekmiyor. A kanalı seçilince konuşma izi o kanal, V kanalı seçilince aynı kaydı taşıyan ses kanalı öneriliyor. Mod ve kanal (ör. A1) hatırlanıyor, sekans değişse de aynı etiketle seçiliyor. Gerçek sekansta salt okunur denendi: 8 dolu video ve 2 ses kanalı listelendi, boşlar atlandı; A1 için aralık 0–16,64 sn, önerilen konuşma izi A1.

- **Ses / müzik ayırma (0.4.0):** Yeni “Ses ayır” sekmesi. Seçili ses izleri Premiere’ın stereo 48 kHz WAV ön ayarıyla dışa aktarılır, Kaiser pencereli sinc ile 44,1 kHz’e çevrilir (1 ve 15 kHz korunuyor, 23 kHz siliniyor), sherpa-onnx v2.0.3 (işlemci) ile ayrılır, sonuçlar “Atölye Ses Ayırma” klasörüne alınıp boş ses kanallarına yerleştirilir. Modeller: UVR MDX-Net Voc_FT, UVR MDX-Net Inst_HQ_4, Spleeter 2 parça. Servis akışı, kanal bulma/ekleme ve beklenmedik kanal eklemede geri alma testlerle; sekme arayüzü test ortamında doğrulandı. **Gerçek ayırma çalıştırılmadı:** indirilen ayırma programını geliştirme oturumunda çalıştırmak izin denetimine takıldı; ilk gerçek deneme kullanıcının Premiere’ında yapılacak. Bilinmeyen: Inst_HQ_4 modelinde ses/müzik dosya adlarının ters gelip gelmediği, işlemcide ayırma süresi, kanal ekleme komutunun (QE addTracks) bu Premiere sürümünde davranışı.

Bu sürümde bulunan ve düzeltilen gerçek hatalar:

1. **Beyaz panel (0.2.1 ve tanı panelleri):** Manifestte `<AutoVisible>false</AutoVisible>` vardı. CEP’te bu değer panelin tarayıcı penceresini gizler; sayfa motorun içinde doğru çiziliyor ama Premiere’a yansımıyordu. `true` yapıldı.
2. **Altyazıda sessiz veri kaybı (GPU):** Whisper small, 12 sn’lik kesintisiz konuşmada 5,3. saniyede durup “tamamlandı” dönüyordu. Artık son zaman damgasından devam ediyor; kapsanamayan konuşma kalırsa panel uyarıyor.
3. **Uydurma altyazı:** Sessiz bölümde “Altyazı M.K.” ve “[MÜZİK ÇALIYOR]” üretiliyordu. Ses içermeyen aralıklardan ve bilinen kalıplardan gelen bloklar eleniyor.

Premiere’ın proje açılışında dakikalarca donması eklentiden kaynaklanmıyordu: ana iş parçacığı dışarıdan gelen bir UI Automation sorgusuna cevap verirken takılıyordu (çağrı yığını: `UIAutomationCore → OLEACC!AccessibleObjectFromWindow → WM_GETOBJECT`). ChatGPT/Codex masaüstü uygulaması kapatıldıktan sonra donma tekrarlanmadı; sorguyu gönderen sürecin o olduğu doğrudan kanıtlanmadı. Bu donma sırasında bütün CEP panelleri beyaz kalır, bu yüzden aşağıdaki 11 Kasım kayıtlarındaki “donma” ve “beyaz panel” teşhisleri bu bilgiyle okunmalıdır.

Henüz denenmeyenler: CPU ile uzun kayıt süresi, bir saatten uzun sekanslar, sıfır dışı başlangıç timecode’lu sekansta yerinde kesim, Premiere 27.0, ikinci bilgisayarda temiz kurulum, “Yeni sekans olarak oluştur” yolunun efektli sekanslardaki sonucu.

---

# Önceki kayıtlar (0.2.1 ve öncesi)


## Temiz kullanıcı profiliyle kurtarma hazırlığı

Kullanıcı, ECD ve test panelleri devre dışı bırakılıp standart Editing düzenine dönüldükten sonra da Premiere'ın açılışta kilitlendiğini bildirdi. Bu nedenle hiçbir eklenti sürümü tekrar kurulmadı. Bilgisayar kontrolü/arayüz otomasyonu kullanılmadan, Premiere kapalıyken yalnızca `Documents/Adobe/Premiere Pro/26.0/Profile-<kullanıcı>` ayar profili `%LOCALAPPDATA%/ECD Kurgu/recovery/clean-profile-20261111-145549/Profile-<kullanıcı>` konumuna taşındı. Profilde proje veya medya dosyası bulunmadığı önceden kontrol edildi; projeler, medya ve eklentinin jobs klasörü değiştirilmedi. Özel tercihler, yerleşimler ve presetler bu yedekte korunur. Premiere sonraki açılışında temiz profil oluşturacaktır; gerçek açılış sonucunun düzeldiği henüz iddia edilmiyor.

ECD kurulumunun eklediği Adobe CSXS.11/12/13 `PlayerDebugMode` değerleri, ilk kurulumdan önce saklanan yedeğe göre eski durumuna (değer yok) döndürüldü. Hem eski kurulum yedeği hem kurtarma öncesi değerler aynı kurtarma dizinine kopyalandı. `recovery.json` özgün/yedek profil yollarını kaydeder. Bu adımda başka eklentinin dosyaları veya Windows güvenlik ayarları değiştirilmedi. Sonuç, kullanıcının bu yanıt bittikten sonra Premiere'ı elle açmasıyla doğrulanacak.

## 0.2.1 beyaz panel geri bildirimi ve 0.1.0 karşılaştırması

Kullanıcı 0.2.1 panelinin tamamen beyaz kaldığını bildirdi ve bu denemede Premiere'ın kendisinin donmadığını, yalnızca eklentinin yanıt vermediğini açıkladı. 0.2.1, `%LOCALAPPDATA%/ECD Kurgu/disabled-extensions/com.ecd.premiere-20261111-143434-d19ca19e` konumuna yedeklendi. Bu paket de yeniden kurulacak sürüm olarak önerilmiyor.

Üç küçük tanı paneli kuruldu: JavaScript/Node içermeyen statik HTML, ayrı Node bağlamı ve yazılımsal çizim. Kullanıcının ekran görüntüsünde üçü de beyaz kaldı. Temel HTML paneli hiçbir proje, motor, model veya Node modülü yüklemediğinden hatayı tek başına Whisper veya işlem düğmelerine bağlamak mümkün değil. CEP kayıtlarında grafik başlatma ve heartbeat hataları var; bunlar tek başına kesin kök neden kanıtı değil.

Kullanıcı 0.1.0 arayüzünün daha önce açıldığını belirtti. Bunun üzerine özgün `ECD-Kurgu-0.1.0.zip` içindeki 33 eklenti dosyası hazırlanmış 0.1.0 klasörüyle SHA256 üzerinden karşılaştırıldı ve değiştirilmeden yeniden kuruldu. Tanı panelleri ve yalnızca ECD'ye ait CEP önbellekleri `%LOCALAPPDATA%/ECD Kurgu/recovery/rollback-010-20261111-144249` konumuna taşındı. Diğer eklentiler, projeler, medya ve Premiere tercihleri bu adımda değiştirilmedi. Kurulu manifest 0.1.0 olarak doğrulandı; kullanıcıdan arayüz sonucunun doğrulanması istendi.

Kaynak kodunda ayrıca Node modüllerinin kullanıcı eylemine kadar ertelenmesi ve `--mixed-context` yerine ayrı Node bağlamının kullanılması denendi. Headless testte açılışta sıfır `require` çağrısı ve `window.require` olmadan panel işlemleri doğrulandı. Bu kaynak değişikliği **henüz kurulu değil**, gerçek Premiere'daki beyaz panel sorununu çözdüğü iddia edilmiyor ve yeni sürüm paketi olarak yayımlanmadı.

0.2.1 paketi kullanıcı isteğiyle hazırlanmıştır; açık Premiere'a otomatik kurulmaz. Model ve CPU/GPU motorları pakete dahildir. Yeni sürümün gerçek Premiere içinde açılış, kesim ve altyazı uygulama doğrulaması henüz tamamlanmamıştır.

## Açılış sorunu ve 0.2.1 kaynak düzeltmesi — 11 Kasım 2026

Kullanıcı, ana Premiere penceresi açıldıktan sonra uygulamanın donduğunu bildirdi. Kurulu 0.2.0 kopyası `%LOCALAPPDATA%/ECD Kurgu/disabled-extensions/com.ecd.premiere-20261111-140401` konumuna taşındı. Sonraki kullanıcı denemesinde de donma devam etti. Bu nedenle tek başına eklenti kodunun kesin neden olduğu veya kaldırmanın sorunu çözdüğü iddia edilmiyor. Windows olay günlüğünde Premiere 26.5.3.7 için AppHang kayıtları var; ECD'nin son CEP kaydı kaldırma öncesine ait.

0.2.1 kaynak kodunda panel açılışındaki `evalScript`/host yüklemesi, GPU donanım kontrolü, focus sorgusu ve 1,5 saniyelik seçim sorguları kaldırıldı. Manifest'ten `ScriptPath` kaldırıldı; `AutoVisible=false` yapıldı. Yerel işlemler artık yalnızca açık kullanıcı eylemiyle başlar. İşlem düğmeleri, basıldığında seçimi kendileri okumaya devam eder. Açık Premiere'a kurulum/güncelleme engellendi. 26 çekirdek/host/motor testi, sözdizimi ve headless UI testi geçti; UI testinde ilk açılış ve focus olayında sıfır host çağrısı/GPU süreci ve işlem sonrasında periyodik sorgu olmaması ayrıca kontrol edildi. Kaynak düzeltmesi yeniden kurulmadı.

Kurtarma için `Documents/Adobe/Premiere Pro/26.0/Profile-<kullanıcı>/Adobe Premiere Pro Prefs` dosyası `%LOCALAPPDATA%/ECD Kurgu/recovery/20261111-140807` altına yedeklendi. Yalnızca `FE.Application.LastWorkspaceName` değeri kullanıcının özel çalışma alanından `Editing` değerine değiştirildi. Projeler, medya, özel layout dosyaları ve kısayollar korunur. Sonuç için gerçek pencerenin yanıt verdiği doğrulanmalıdır; süreçte `Responding=True` görülmesi tek başına yeterli değildir.

**Kurtarma sonucu:** Kullanıcı standart Kurgu çalışma alanıyla başlatma sonrasında “Evet, açıldı ve yanıt veriyor” diyerek pencerenin ve menülerin çalıştığını doğruladı. ECD 0.2.0 devre dışı kalmaya devam ediyor. Bu sonuç, önceki özel çalışma alanındaki hangi panelin veya durumun kilitlenmeye neden olduğunu tek başına kanıtlamaz. Düzeltilen 0.2.1 kaynak kodu kurulu Premiere'a tekrar yüklenmedi.

Adobe, CEP host betiklerinin ana uygulama iş parçacığında çalıştığını belgeler: [CEP Cookbook](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_10.x/Documentation/CEP%2010.0%20HTML%20Extension%20Cookbook.md). Bu, açılışta gereksiz host çağrılarını kaldırma gerekçesidir; mevcut kilitlenmenin kesin teşhisi değildir. [Adobe açılış tercihlerini sıfırlama rehberi](https://helpx.adobe.com/premiere/desktop/troubleshooting/preferences-and-settings-issues/reset-preferences-at-launch.html).

Tarih: 11 Kasım 2026.

## Tamamlanan kontroller

- Ses/kare hesabı, 29.97 fps ve sıfır dışı başlangıç; tamamen sessiz kaydı tümüyle silmeme; çok mikrofon; ters fazlı stereo; bozuk WAV kontrolü.
- XML kesiminde A/V süreleri ve linkleri; kaynak in-point; farklı kaynak zaman birimleri; animasyon/geçiş ve dış XML kaynaklarını reddetme.
- JSONL altyazı zamanları; Türkçe karakterler; iki satıra bölme; gizleme; geçersiz/çakışan süreleri reddetme.
- Host köprüsünde seçili timeline klibi ile kaynak dosya zamanlarını ayırma; In/Out alanını kullanma; boş/çoklu seçimi reddetme; eski analizi geçersiz kılma; hata halinde mute ve In/Out durumlarını geri yükleme. Bu host kontrolleri taklit edilmiş Premiere nesneleriyle çalışır.
- 26 otomatik çekirdek/host/motor yönlendirme testi ve JS/ExtendScript/manifest sözdizimi kontrolleri.
- Headless arayüz testi: açılışta/focus olayında sıfır host çağrısı ve GPU süreci, GPU tercihi kaydedilmişken de açılışta işlem başlatmama, periyodik sorgu olmaması, işlem düğmesiyle güncel seçimi okuma, CPU/GPU seçiminin doğru motora aktarılması, seçim yokken açık hata ve yeni seçimle toparlanma, kesim açma/kapatma, ayar değişince analizi kaldırma, Türkçe arama, metin bölme/geri alma/gizleme, uygulama ve 360 px genişlik. Adobe köprüsü bu testte taklit edilir.
- Gerçek Direct3D 11 GPU ses motoru RTX 3060 üzerinde çalıştırıldı. 338 analiz penceresinde CPU hesabına göre en büyük fark yaklaşık 0.000017 dB; enerji hesabının gerçekten GPU'da yapıldığı doğrulandı.
- Gerçek NVIDIA CUDA altyazı yolu, servis katmanından RTX 3060 üzerinde çalıştırıldı. 6,7 saniyelik yerel İngilizce test kaydından iki altyazı bloğu üretildi; motor kaydında `using CUDA0 backend` görüldü. Altyazı zamanları sıfır dışı timeline başlangıcına taşındı. Testte yalnızca Premiere ses aktarımı ve sekans doğrulaması taklit edildi; konuşma tanıma gerçek model ve GPU ile yapıldı. Bu da Türkçe doğruluk ölçümü değildir.
- Gerçek yerel Auto-Editor 31.8.0 programında `--version`, `whisper --help` ve CPU üzerinde çok dilli small Q5_1 modeliyle örnek ses transkripsiyonu. Windows'un yerel İngilizce sesiyle üretilen kayıtta üç metin bölümü elde edildi. Bu, Türkçe doğruluk ölçümü değildir.
- Program ve model dosyalarının sabit SHA256 doğrulaması. npm bağımlılık denetiminde bilinen açık bildirilmedi.

## Henüz doğrulanmayanlar

Premiere'ın gerçek penceresini açma girişimi Computer Use aracında iki kez `GetCursorPos failed: Erişim engellendi. (0x80070005)` hatası verdi. Bu yüzden aşağıdaki adımların gerçek Premiere içinde başarılı olduğu henüz iddia edilmiyor:

1. Güncellenmiş 0.2.1 panelinin yüklenmesi ve gerçek host bağlantısının doğrulanması. Kullanıcının gönderdiği ekran görüntüleri 0.1.0 panelinin Premiere içinde açıldığını gösterir.
2. Native WAV export, mute ve In/Out geri yükleme davranışı.
3. Premiere'ın kendi XML çıktısıyla kesilmiş sekansı içe alma ve Program Monitor'da A/V senkronunu kontrol etme.
4. `createCaptionTrack` ile altyazının eklenmesi.
5. Premiere 26.5.3 ve 27.0.0 arasında uyumluluk.
6. İkinci bilgisayarda internet kapalı kurulum ve Türkçe gerçek kayıtla kalite/hız ölçümü.

## İlk Premiere denemesi

Kısa ve normal hızlı bir video kullan. Önce tek klibi seçip panelden seçim süresinin doğru olduğunu doğrula. Bir saniye civarında açık bir konuşma arası üzerinde kesim analizi yap. Sonucu yeni sekansa al; ilk/son kareyi ve sesi kontrol et. Sonuç sekansında In/Out seçip altyazı oluştur ve katmana ekle. İlk denemede geçiş, grafik ve animasyon bulunmayan bir sekans tercih et.

Orijinal timeline'ı değiştiren bir kesim komutu kullanılmaz; kesim yeni sekansa XML içe aktarımıyla uygulanır. Gerçek host doğrulamasından sonra gerekirse bu entegrasyon güncellenecek.

## 0.2.0'da kullanıcı geri bildirimiyle düzeltilenler

0.1.0 ekran görüntülerinde panel henüz seçim okumadan iki ana işlem düğmesi de pasifti. 0.2.0'da bu ön koşul kaldırıldı: açılışta ve seçim değişiminde otomatik okuma, işlem başında zorunlu güncel seçim kontrolü, açık seçim hatası ve Premiere host dosyasını doğrudan yükleyerek köprü sürümünü doğrulama eklendi. Boş seçim hiçbir zaman tüm timeline olarak yorumlanmaz.

Premiere penceresi bu turda görülebildi ancak odağa getirme yine Windows erişim hatası verdi. Görüntü alabilmek, gerçek host kesim/altyazı işleminin doğrulandığı anlamına gelmez.
