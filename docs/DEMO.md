# Kora — 4 Dakikalık Hackathon Demo Senaryosu

> **Güvenlik Notu:** Bu dokümanda gerçek şifre, e-posta veya API anahtarı yer almaz. Canlı demoda `<student account>`, `<teacher account>`, `<moderator account>` ve `<deployed URL>` yer tutucuları yerine kendi test hesaplarınızı kullanın.

---

## 1. Demo Öncesi Kontrol Listesi (Pre-Demo Checklist)

Sahneye çıkmadan 15 dakika önce şu maddeleri tek tek doğrulayın:

- [ ] **Cihazlar şarjlı:** Sunum bilgisayarı (%80+) ve gerçek Android test telefonu (%80+) şarjlı, ekran kilidi süresi en az 5 dakika.
- [ ] **PWA yeni logo ve tema ile yeniden kurulmuş:** Logo veya tema değişikliğinden sonra yeni ikon ve renklerin uygulanması için telefondaki mevcut Kora PWA'sını kaldırıp Chrome menüsünden (*Ana ekrana ekle / Uygulamayı yükle*) `<deployed URL>` üzerinden yeniden kurun. Link önizlemelerini (WhatsApp/Telegram/X) test ederken önbelleği aşmak için URL sonuna `?v=3` benzeri bir sorgu parametresi ekleyin (örn. `<deployed URL>/?v=3`).
- [ ] **Telefonda video önceden indirilmiş:** Android telefonda `<deployed URL>` Chrome menüsünden ana ekrana (PWA) kurulmuş, `<student account>` ile çevrimiçi giriş yapılıp en az 1 kısa onaylı ders videosu `/downloads` içine indirilmiş ve oturum açık kalarak uçak modunda test edilmiş olsun.
- [ ] **Hesaplar giriş yapılmış:**
  - Tarayıcı profili 1 (veya normal sekme): `<teacher account>` giriş yapılmış, yükleme için küçük (2–5 MB) hazır bir `.mp4` örnek ders videosu masaüstünde hazır.
  - Tarayıcı profili 2 (veya gizli pencere): `<moderator account>` giriş yapılmış, `/moderate` sekmesi açık.
  - Android telefon: `<student account>` ile giriş yapılmış öğrenci görünümü (uçak modu bölümünde de oturum açık kalır).
- [ ] **Yedek ekran kaydı hazır:** İnternet tamamen kesilirse veya canlı demo takılırsa oynatılmak üzere 60–90 saniyelik uçtan uca akış videosu masaüstünde hazır.
- [ ] **Wi-Fi / Hotspot yedeği:** Salon Wi-Fi'sine ek olarak ikinci bir telefondan mobil erişim noktası (hotspot) hazır ve test edilmiş olsun.
- [ ] **Bildirimler kapalı:** Bilgisayar ve telefonda "Rahatsız Etme" modu açık.

---

## 2. 4 Dakikalık Canlı Demo Senaryosu

### 0:00 – 0:40 | Açılış: Kora Maskot Hero ve "Kora Kime Ulaşıyor?"
- **Ekran:** Ana Sayfa (`/`) — `<deployed URL>`
- **Anlatım:**
  - İlk ekranda tam görünüm alanını kaplayan **Kora kanguru maskotu**, etrafındaki kesikli üçgen yörünge ve köşelerdeki 3 yüzen adım balonunu gösterin: **1. Öğretmen yükler → 2. Moderatör onaylar → 3. Öğrenci indirir, çevrimdışı öğrenir.** (İmleci oynatarak maskotun gözlerinin takip ettiğini kısaca gösterebilirsiniz.)
  - Aşağı kaydırma okuyla **"Kora kime ulaşıyor?"** bölümüne inin ve 4 kartı işaret edin:
    1. İnternet veya elektriği kesilen öğrenciler,
    2. Kırsal ve dezavantajlı bölgelerdeki gençler,
    3. Eğitim dilini ana dili olarak konuşmayanlar,
    4. Depolama alanı dar, düşük donanımlı Android telefon kullananlar.
  - *"Kora — Eğitim herkese ulaşsın. Uygulama mağazası gerekmez; öğrenciler hesap açmadan dersleri çevrimiçi izleyebilir, öğrenci hesabıyla giriş yapıp dersleri indirerek çevrimdışı öğrenebilir."*

### 0:40 – 1:25 | Öğretmen Ders Yükler
- **Ekran:** Bilgisayarda `<teacher account>` ile `/upload` sayfası.
- **Akış:**
  1. Başlık, kısa açıklama, anlatım dili ve konu seçili olsun.
  2. Küçük örnek `.mp4` dosyasını seçin (isteğe bağlı olarak kapak görselinin videodan otomatik üretildiğini kısaca belirtin).
  3. **Dersi yükle** butonuna tıklayın; ilerleme çubuğu dolunca `/my-videos` sayfasına geçip dersin **"İnceleme bekliyor"** (`pending`) durumunda olduğunu gösterin.
- **Vurgu:** *"Öğretmenlerin yüklediği hiçbir video doğrudan yayına çıkmaz; önce moderasyon kapısından geçer."*

### 1:25 – 2:05 | Moderatör İnceler ve Onaylar
- **Ekran:** İkinci pencerede `<moderator account>` ile `/moderate` sayfası.
- **Akış:**
  1. Yenile'ye tıklayın ve az önce yüklenen dersi kuyruktan açın.
  2. Video önizlemesinin imzalı (signed) bağlantıyla açıldığını gösterin.
  3. 3 maddelik zorunlu kontrol listesini işaretleyin: **Doğruluk**, **Telif hakkı**, **Uygunluk**.
  4. **Onayla ve yayınla** butonuna tıklayın.
- **Vurgu:** *"Reddetme durumunda öğretmene zorunlu gerekçe gider; onaylandığı anda ders herkese açık Açık Kütüphane'ye düşer."*

### 2:05 – 2:45 | Öğrenci Giriş Yapar ve İndirir
- **Ekran:** Android telefonda (veya mobil görünümde) `/library` → `/watch/:id`.
- **Akış:**
  1. Açık Kütüphane'de dersin göründüğünü, dil ve konu filtreleriyle arandığını ve giriş yapmadan da çevrimiçi izlenebildiğini gösterin.
  2. İndirmek için `<student account>` ile çevrimiçi giriş yapın (giriş sonrası otomatik olarak aynı `/watch/:id` sayfasına döner).
  3. Kalite ve dosya boyutunu gösterip **Çevrimdışı indir** butonuna dokunun (veya zaten indirilmiş dersin yeşil **"Çevrimdışı kopya"** rozetini gösterin).
- **Vurgu:** *"Videolar Service Worker önbelleğine değil, IndexedDB'ye (Dexie) Blob olarak kaydedilir. Bu sayede mobil tarayıcılarda ileri-geri sarma sorunları yaşanmaz ve öğrenci ne kadar yer kapladığını görüp tek dokunuşla silebilir."*

### 2:45 – 3:25 | Uçak Modunda Canlı Oynatma
- **Ekran:** Android telefonda `<student account>` oturumu açıkken **Uçak Modunu açın** (Wi-Fi ve mobil veri kapalı).
- **Akış:**
  1. Ana ekrandaki **Kora** PWA ikonundan uygulamayı açın (veya sayfayı yenileyin).
  2. Üstteki sarı **"Çevrimdışısınız — kayıtlı içerikler gösteriliyor"** şeridini gösterin.
  3. **İndirilenler** (`/downloads`) sayfasına girip depolama çubuğunu gösterin.
  4. İndirilmiş dersi açıp oynatın ve videoda ileri/geri sarın (kaldığı yerden devam etme özelliğini kısaca vurgulayın).
- **Vurgu:** *"Sıfır internet, sıfır sunucu çağrısı — ders akıcı şekilde çalışıyor."*

### 3:25 – 3:45 | Arapça RTL Dil Değişimi
- **Ekran:** Hâlâ uçak modundayken üst menüdeki dil seçiciden **العربية (Arapça)** seçin.
- **Akış:**
  1. Tüm arayüzün anında sağdan sola (`dir="rtl"`) döndüğünü gösterin.
  2. Ardından Kurmancî (`Kurdî`) veya Türkçe'ye geri dönün.
- **Vurgu:** *"Arayüz dili ile ders dili birbirinden bağımsızdır. Yeni bir dil eklemek yalnızca `src/locales/` altına tek bir JSON dosyası eklemekten ibarettir."*

### 3:45 – 4:00 | Kapanış
- **Anlatım:**
  - *"Kora; interneti olmayan, ana dilinde kaynak bulamayan ve düşük donanımlı telefon kullanan öğrenciler için bugün hemen kurulup kullanılabilen, moderasyonlu ve açık lisanslı bir çevrimdışı öğrenme kütüphanesidir. Teşekkürler, sorularınızı alabiliriz."*

---

## 3. Olası Jüri Soruları ve Kısa, Dürüst Yanıtlar

### 1. Neden yerel (native) Android/iOS uygulaması değil de PWA?
- Düşük donanımlı telefonlarda uygulama mağazasına erişim, hesap zorunluluğu ve 50–100 MB kurulum boyutları ciddi engeldir. PWA tek bir bağlantıyla açılır, yaklaşık 1 MB uygulama kabuğu indirir ve ana ekrana kurulup çevrimdışı çalışır. Ek olarak tek kod tabanıyla tüm cihazlara ulaşırız.

### 2. iOS (iPhone/iPad) tarafında kısıtlar neler?
- Dürüstçe: iOS Safari `beforeinstallprompt` olayını desteklemez; bu yüzden iOS kullanıcılarına *"Paylaş → Ana Ekrana Ekle"* yönlendirmesi gösteriyoruz. Ayrıca iOS, uzun süre açılmayan web uygulamalarının yerel depolamasını sistem baskısı altında temizleyebilir ve `storage.estimate()` değerleri kısıtlı olabilir. Kora'nın birincil hedefi olan düşük bütçeli Android cihazlarda ise Chrome + IndexedDB + kalıcı depolama (`storage.persist()`) çok daha öngörülebilir çalışır.

### 3. Moderasyon süreci içerik sayısı artınca nasıl ölçeklenir?
- MVP'de her dersin yayınlanmadan önce en az bir moderatör tarafından doğruluk, telif ve uygunluk kontrol listesinden geçmesini zorunlu tuttuk. Ölçek büyüdükçe konu/dil bazlı gönüllü moderatör havuzları, güvenilir öğretmen doğrulaması (trusted educator) ve topluluk şikâyet kuyruğu eklenebilir; ancak güvenlik ve kalite kapısı korunur.

### 4. Video depolama ve bant genişliği maliyetleri nasıl yönetilir?
- İki temel önlemimiz var: (1) Öğretmenler 240p/360p düşük boyutlu sürümler yükleyebilir, (2) Öğrenci dersi bir kez indirip cihazında izlediği için aynı video tekrar tekrar sunucudan çekilmez — bu hem öğrencinin mobil verisini hem bizim çıkış (egress) maliyetimizi ciddi biçimde düşürür. Üretim ölçeğinde Cloudflare R2 gibi çıkış ücreti sıfır nesne depolama + otomatik transcoding hattına geçilebilir.

### 5. Ölçeklenebilirlik açısından mevcut mimari neleri kaldırır, ne zaman evrilir?
- Mevcut mimari (statik CDN + Supabase Postgres/Auth/Storage + istemci tarafı IndexedDB) okuma ağırlıklı bir açık kütüphane için çok hafiftir; çünkü katalog verisi küçüktür ve çevrimdışı oynatma sunucuya yük bindirmez. Büyüdükçe tam metin arama, CDN önbellekli video dağıtımı ve otomatik çoklu kalite (transcoding) eklenmesi planlanır.

### 6. Gizlilik ve veri güvenliği (özellikle çocuklar/öğrenciler için) nasıl sağlanıyor?
- Öğrenciler ders aramak ve çevrimiçi izlemek için **hesap açmak zorunda değildir**; çevrimdışı indirme için öğrenci hesabıyla giriş yapılır ve izleme ilerlemesi yalnızca cihazdaki IndexedDB'de yerel tutulur, sunucuya gönderilmez. Sunucuda satır düzeyi güvenlik (RLS) aktiftir; Service Worker hiçbir zaman kimlik doğrulama (`/auth/v1/*`) veya özel video yanıtlarını paylaşılır önbelleğe almaz.
