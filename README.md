# MECHQUEST: Hareketin Son Yasaları (web sürümü)

Fizik bilgisinin tek çıkış yolu olduğu bilimkurgu macera oyunu. Türkçe, İngilizce ve Almanca oynanabilir.
Oyun tamamen tarayıcıda çalışır: **sunucu gerekmez, kayıt gerekmez, hiçbir veri dışarı gönderilmez.**
İlerleme yalnızca oyuncunun kendi tarayıcısında (localStorage) saklanır.

## Bilgisayarda oynamak (internet gerekmez)

`index.html` dosyasına çift tıkla. Oyun açılır.

## Ücretsiz ve sürekli açık web sitesi yapmak (GitHub Pages)

1. https://github.com/signup adresinden ücretsiz bir hesap aç ve e-postanı doğrula.
2. Sağ üstteki **+** düğmesine bas, **New repository**'yi seç.
   - **Repository name:** `mechquest`
   - **Public**'i seç. Ücretsiz hesapta GitHub Pages yalnızca açık (public) depolarda çalışır.
   - **Create repository**'ye bas.
3. Açılan sayfada **"uploading an existing file"** bağlantısına tıkla.
   Bu klasörün **içindeki her şeyi** sürükleyip bırak: `index.html`, `.nojekyll`, `css`, `js`, `assets`, `README.md`.
   Ardından **Commit changes**'e bas.
   > `.nojekyll` gizli bir dosyadır. Görünmüyorsa Windows Gezgini'nde **Görünüm → Gizli öğeler**'i aç. Dosya eksik olsa da oyun büyük olasılıkla çalışır.
4. Deponun üstündeki **Settings** sekmesine gir, soldaki menüden **Pages**'i seç.
   - **Source:** *Deploy from a branch*
   - **Branch:** `main`, klasör olarak `/ (root)` seç ve **Save**'e bas.
5. 1–2 dakika bekleyip sayfayı yenile. Üstte **"Your site is live at …"** yazısı çıkar.
   Oyunun adresi şudur: **`https://KULLANICI-ADIN.github.io/mechquest/`**

Bu adres ücretsizdir, uykuya geçmez ve öğrenciler hesap açmadan telefon, tablet ya da bilgisayardan girebilir.

### Güncelleme

Depoda değiştirmek istediğin dosyayı aç ya da yeni dosyayı aynı yere yükle, ardından **Commit**'e bas. Site 1–2 dakika içinde güncellenir.

## Gizlilik notu (etik kurul için)

Oyun hiçbir sunucuya veri göndermez. Sayfanın güvenlik ayarı (CSP) dış bağlantıları tamamen engeller. Ancak GitHub, siteyi barındıran şirket olarak ziyaretçilerin IP adreslerini güvenlik amacıyla kaydeder. Bu bilgi etik kurul başvurusunda belirtilmelidir.

## Araştırma modu

`js/config.js` dosyasında `researchExport: true` yapılırsa oyun sonunda anonim bir özet indirme düğmesi görünür. Bu özet yalnızca deneme sayılarını içerir. **Bu modu yalnızca etik kurul onayından sonra aç.**

## Teknik

- `js/data.js` dosyası Python kaynağından (`mechquest-gradio` paketi) otomatik üretilir: `tools/export_data.py`.
- `js/engine.js`, Python oyun motorunun birebir aktarımıdır. 40 rastgele oyunda 13.771 adım boyunca Python motoruyla aynı sonuçları verdiği doğrulandı (`tests/compare_engines.js`).
- Tarayıcı testi: `tests/e2e_web.py`, tüm oyunu üç dilde oynar (293 kontrol, hepsi geçti).
- Yazı tipleri: Space Grotesk ve IBM Plex (SIL OFL 1.1, `assets/fonts/`). Kodun lisansı yazarlar tarafından seçilecek.
