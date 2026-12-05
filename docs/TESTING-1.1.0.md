# Markdown Editor 1.1.0 — test kontrol listesi

Bu sürüm, tek dosya açma / "Birlikte aç", sürükle-bırak, tema seçici, biçimlendirme
araç çubuğu, çoklu çalışma kökü listesi ve imzalı otomatik güncelleme akışını getirir.

## Kurulum

1. `src-tauri/target/release/bundle/nsis/Markdown Editor_1.1.0_x64-setup.exe` dosyasını çalıştır.
2. Kurulum sonrası uygulamayı aç. Durum çubuğunun sağında **v1.1.0** görünmeli.

## 1 — Sürüm ve kurulum

- [ ] Kurulum paketinin adı `1.1.0` içeriyor.
- [ ] Uygulama açılıyor, sağ altta `v1.1.0` yazıyor.
- [ ] Denetim Masası → Uygulamalar listesinde "Markdown Editor" 1.1.0 görünüyor.

Kontrol (PowerShell):

```powershell
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall" /s /f "Markdown Editor" | Select-String DisplayVersion
```

## 2 — Sağ tık "Birlikte aç"

- [ ] Herhangi bir `.md` dosyasına sağ tık → **Birlikte aç** → **Markdown Editor** listeleniyor.
- [ ] Seçildiğinde dosya uygulamada açılıyor.
- [ ] `.markdown` uzantısı için de aynı davranış var.

Kontrol (PowerShell):

```powershell
reg query "HKCU\Software\Classes\.md\OpenWithProgids"
reg query "HKCU\Software\Classes\MarkdownEditor.Document\shell\open\command"
```

Beklenen: `MarkdownEditor.Document` kaydı ve komut satırında `"%1"` yer almalı.

## 3 — Tekil dosya ve tek örnek (single instance)

- [ ] Uygulama açıkken ikinci bir `.md` dosyasını çift tıkla: **yeni pencere açılmaz**, dosya mevcut pencerede sekme olarak açılır ve pencere öne gelir.
- [ ] Uygulama kapalıyken bir `.md` dosyasını çift tıkla: uygulama açılır ve dosya sekmelerde gelir.

Kontrol: Görev Yöneticisi → Ayrıntılar → yalnızca **bir** `Markdown Editor.exe` süreci olmalı.

## 4 — Sürükle-bırak ile önizleme

- [ ] Bir `.md` dosyasını uygulama penceresine sürükle: dosya sekme olarak açılır ve görünüm **önizleme** moduna geçer.
- [ ] Aynı dosyanın klasörü kenar çubuğunda kök olarak görünür.

## 5 — Çoklu çalışma kökü

- [ ] "Klasör aç" ile bir klasör aç, sonra ikinci bir klasör aç: kenar çubuğunun üstünde iki kök listelenir.
- [ ] Kök adına tıkla: ağaç o köke geçer, durum çubuğunda kök adı değişir.
- [ ] `×` ile bir kökü kaldır: sıradaki kök etkinleşir.
- [ ] Kaydedilmemiş (kirli) sekme varken kök değiştirmeye çalış: uyarı çıkmalı, geçiş olmamalı.
- [ ] Uygulamayı kapatıp aç: kök listesi korunur.

## 6 — Tema

- [ ] Başlıktaki segmented denetimde **Sistem / Açık / Koyu** seçenekleri var.
- [ ] **Açık** ve **Koyu** anında uygulanıyor.
- [ ] Seçim yeniden başlatmada korunuyor.
- [ ] **Sistem** modunda Windows temasını değiştirince uygulama izliyor.
- [ ] Uygulama açılırken tema kırpışması (önce koyu sonra açık) yok.

## 7 — Biçimlendirme araç çubuğu

- [ ] Bir `.md` dosyasında metin seçip **Kalın** → `**metin**` olur; tekrar basınca geri alınır.
- [ ] **Başlık 1–6**, **alıntı**, **madde/numaralı/görev listesi** satır başına uygulanır.
- [ ] **Tablo** 3x3 GFM tablosu ekler; **yatay çizgi** `---` ekler.
- [ ] **Bağlantı/Görsel** seçimi metin yapar, imleci URL alanına koyar.
- [ ] Komut sonrası odak editörde kalır.

## 8 — Güncelleme akışı

- [ ] Açılışta yeni sürüm yoksa hiçbir uyarı çıkmaz.
- [ ] Durum çubuğundaki **Güncellemeleri denetle** düğmesi çalışır; güncelse "Uygulama güncel." bildirimi gelir.
- [ ] Yayınlanmış daha yeni bir sürüm varsa uygulama bildirir; düğme ile indirip kurar ve yeniden başlatma ister.

Not: uçtan uca güncelleme ancak GitHub Releases'e imzalı 1.1.0 yayını çıktıktan sonra
denenebilir; `.github/workflows/release.yml` bunu üretir.

## 9 — Kaldırma temizliği

- [ ] Uygulamayı kaldır.
- [ ] `reg query "HKCU\Software\Classes\MarkdownEditor.Document"` artık bulunamıyor.
- [ ] `.md` sağ tık menüsünde "Markdown Editor" kalmadı.

## Bilinen sınırlar

- Çoklu kök **liste + geçiş** olarak çalışır; VS Code gibi aynı anda iki ağaç yan yana
  gösterilmez. Kök değiştirince sekmeler boşalır (kirli sekme varken geçiş engellenir).
- Güncelleme sonrası uygulama kendini otomatik yeniden başlatmaz; kullanıcı kapatıp açar.
