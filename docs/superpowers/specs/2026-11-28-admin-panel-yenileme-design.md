# [panel] Admin Paneli Yenileme — Tasarım Dokümanı (Yön A · Sade ve ferah)

- **Tarih:** 2026-11-28
- **Durum:** **ONAYLANDI (v2, 2026-11-28, kullanıcı: "Onaylıyorum, Faz 1 başlasın").** v2'de VS Code'un kod karşılaştırmasındaki düzeltmeler işlendi; Cowork her birini kodda ve DB'de kendisi kontrol etti (§13).
- **Site anahtarı:** `panel`. Yalnız `app/dashboard/**` ve `components/dashboard/**` (ikisi de sahiplik haritasında zaten `panel`) değişir. Ortak sayılan `components/layout/dashboard-shell.tsx` ve `components/navigation/dashboard-nav.tsx` yeni kabuk `components/dashboard/` altına yazıldıktan sonra kullanılmaz hale gelir ve silinir. Mağaza vitrini (`app/store/**`) ve Petra değişmez.
- **Görsel referans:** Design tuvali "Admin Panel Yenileme — Tasarım Yönleri" (Cowork artifact). İkinci satırdan sonraki A1–A10 sayfaları bu dokümanın görsel karşılığıdır. Bileşenler: `Menu.dc.html`, `Ust.dc.html`.

---

## 1. Amaç ve neden

Kullanıcının sözü: *"direk panele girdiğimde görünüş tasarımı ve neyin nerde olduğu hem bana hem kullanıcı için düzeltmemiz lazım, admin biraz daha şık ve kolay kullanılabilir olmalı."*

Bugünkü sorunlar (kodda doğrulandı, 2026-11-28):

1. Mağaza menüsü 3 başlık altında **16 düz link**: GENEL / KATALOG / MAĞAZA (`dashboard-nav.tsx` → `buildStoreSections`). "MAĞAZA" başlığı 11 linkle bir çöplüğe dönmüş. Profil, Ayarlar, İşletme Bilgileri, Ödeme, Kargo ve Yasal ayrı yerlerde duruyor.
2. Altı linkte "Yeni" rozeti duruyor, artık bir anlamı kalmadı.
3. İsimler iş diliyle değil, kod diliyle yazılmış: Navigasyon, Branding, Aboneler. Üstelik indirim kodları "Aboneler" sayfasının içinde.
4. Hangi müşteride çalışıldığı turuncu bir şeritte (`stores/[storeId]/layout.tsx`) yazıyor. Ama başka müşteriye geçmek için üç sayfa geri gitmek gerekiyor.
5. Sayfalar kendi stilini tekrar yazıyor. Kart, başlık, rozet, boş durum ve buton görünümleri tutarsız. Sabit renkler her dosyaya dağılmış: `#E4E4E7`, `#17171A`, `border-black/10`…
6. Ana sayfada "bugün ne yapmalıyım" sorusunun cevabı yok, sadece sayılar var.

**Başarı ölçütü:** Panele giren mağaza sahibi ya da ajans çalışanı, menüyü okumadan şu üç soruyu 5 saniyede cevaplayabilmeli:
- Bugün ne bekliyor?
- Siparişler nerede?
- Ödeme ve kargo ayarı nerede?

Hiçbir mevcut işlev kaybolmamalı.

## 2. Hedefler, hedef olmayanlar, anti-hedefler

**Hedefler**
- Tek, sade bir panel kabuğu: koyu üst çubuk, açık gri zemin, beyaz kartlar, Shopify tarzı sol menü.
- İş diline göre yeniden gruplanmış 8 ana menü ve alt menüler (§5).
- Ajans için üst çubukta **müşteri/mağaza değiştirici**.
- Her sayfanın içi aynı kalıpla yeniden düzenlenir: sayfa başlığı ve sağında ana buton, sekmeler ya da filtreler, kart ya da tablo, boş durum mesajı.
- Gerçek veri. Uydurma istatistik yok. Veri yoksa dürüst bir boş durum mesajı gösterilir.

**Hedef değil (bu projede)**
- Petra'nın CMS ekranlarının (`customers/[customerId]/content|navigation|media|seo|settings|tracking|leads`) içerik tasarımı. Bu ekranlar yeni kabuğu otomatik alır, iç düzenleri ayrı bir iş olarak ele alınır.
- Vitrin (müşterinin gördüğü mağaza) tasarımı.
- Yeni veritabanı tablosu ya da kolonu. Bu projenin hiçbir fazı migration gerektirmez. `orders.is_test` zaten var.
- Yeni iş özelliği. **İstisna:** sipariş araması (no, ad, telefon) bugün yok; Faz 2'de yeni özellik olarak eklenir. Migration gerektirmez.
- Yetki modelinin değişmesi.

**Anti-hedefler (çalışsa bile başarısızlık sayılır)**
- Bugün menüden ulaşılan bir ekrana yeni menüden ulaşılamaması.
- Bir sayfanın `requireStoreAccess` / `requireStoreAdminAccess` / `requireStoreEditorAccess` / `requireCustomerAccess` kontrolünün kaldırılması ya da zayıflaması. Menü yalnız görünüştür, güvenlik kontrolü sayfada kalır.
- Panelin yavaşlaması. Kabuk (layout) her sayfada en fazla 1 hafif `count` sorgusu ekleyebilir. Ağır sorgu layout'a konmaz.
- Başka bir müşterinin adı, verisi ya da rengi yanlış mağazada görünmesi. Değiştirici yalnız kullanıcının yetkili olduğu mağazaları listeler.

## 3. Kısıtlar

- `SITE_IZOLASYON.md` geçerlidir: her commit `[panel]` etiketi alır ve yalnız panel ile ortak dosyalara dokunur. Push'tan önce `npm run check:isolation` çalıştırılır.
- Panel ve Taktikalp aynı `main` dalından build olur. Canlıya alma için kullanıcının **"panele yayınla"** demesi gerekir. Her yayın raporunda Petra'nın `70abaab` SHA'sı ve Taktikalp'in SHA'sı kontrol edilir.
- Fonksiyonlar `dub1` bölgesinde kalır (2026-11-28 performans düzeltmesi). Bu ayar repoda değil, Vercel proje ayarında; kod tarafında korunacak bir şey yok, `vercel.json` ile bölge eklenmez.
- Font: `globals.css` bugün sistem fontunu kullanıyor ("no network dependency"). Tasarımda Inter kullanıldı. Inter, `next/font/local` ile self-host edilir, yalnız `/dashboard` ağacında yüklenir, çalışma anında dış istek yapmaz. Mağaza font setinde Inter yok: dosya (latin + latin-ext, 400/500/600/700) ve OFL lisans metni panel için ayrıca eklenir, mağaza fontlarıyla aynı düzende. *(Benim kararım.)*
- Erişilebilirlik:
  - Dokunma hedefi en az 40px.
  - Metin kontrastı en az 4.5:1.
  - Klavye ile tüm menü ve sekmeler gezilebilir.
  - Aktif menü `aria-current="page"` taşır.

## 4. Yaklaşımlar (değerlendirilen 3 yol)

| Yol | Nasıl | Artısı | Eksisi |
|---|---|---|---|
| **1. Kademeli: önce iskelet, sonra sayfa sayfa** ✅ | Önce kabuk, menü, üst çubuk, tasarım değişkenleri ve ortak bileşenler yapılır; bütün sayfalar yeni kabuğu bir anda alır. Sonra her sayfanın içi ayrı bir fazda yenilenir. URL'ler aynı kalır. | Her faz küçük, ayrı test ve yayınlanır. Yarım kalırsa da panel çalışır. Eski linkler bozulmaz. | Geçiş döneminde bazı sayfaların içi eski stilde kalır (kabuk yeni olur). |
| 2. Paralel `/admin-v2` | Yeni panel ayrı rotada sıfırdan yazılır, bitince geçilir. | Eski panele hiç dokunulmaz. | İki panel aynı anda bakım ister. Her sunucu işlemi iki kere bağlanır. Uzun süre "hangisi doğru" karışıklığı olur. |
| 3. Sadece görsel makyaj | Renk, font ve kart stili değişir; menü ve yerleşim aynı kalır. | En hızlısı. | Asıl şikayeti ("neyin nerede olduğu") çözmez. |

**Seçilen: 1.** Kullanıcı nasıl yapılacağını bana bıraktı ("yap"). Gerekçe: projenin şimdiye kadarki faz/commit/yayın düzenine uyuyor, her adım geri alınabilir ve URL'ler değişmediği için e-postalardaki panel linkleri bozulmuyor.

## 5. Bilgi mimarisi: yeni menü

URL'ler **değişmez**. Değişen şey, menünün hangi mevcut rotayı hangi başlık altında gösterdiği. Kök: `B = /dashboard/customers/{customerId}/stores/{storeId}`.

| Menü | Alt menü | Hedef rota | Bugünkü karşılığı |
|---|---|---|---|
| Ana sayfa | — | `B` | GENEL › Dashboard |
| Siparişler *(rozet: bekleyen sayısı)* | — | `B/orders` | GENEL › Siparişler |
| | İptal ve iade | `B/returns` | Siparişler içi sekme |
| | Kargo takibi | `B/orders?status=shipped` | yok (filtre) |
| Ürünler | — | `B/products` | KATALOG › Ürünler |
| | Kategoriler | `B/categories` | KATALOG › Kategoriler |
| | Markalar ve modeller | `B/brands` | KATALOG › Markalar |
| | Excel ile yükle | `B/products/import` | Ürünler içi buton |
| Müşteriler | — | `B/buyers` **(yeni sayfa)** | yok |
| Pazarlama | İndirimler | `B/subscribers` (indirim bölümü) | MAĞAZA › Aboneler |
| | Takip ve reklam | `B/tracking` | MAĞAZA › Takip ve Reklam |
| Raporlar | — | `B/sales-report` | Siparişler içi sekme |
| Mağaza vitrini | Ana sayfa düzeni | `B/homepage` | MAĞAZA › Ana Sayfa |
| | Menü ve metinler | `B/navigation` + vitrin metinleri kartı | MAĞAZA › Navigasyon + Ayarlar içindeki kart |
| | Logo ve renkler | `B/branding` | MAĞAZA › Branding |
| Ayarlar *(menünün en altında, ayrı)* | — | `B/settings` **(merkez sayfa olur)** | MAĞAZA › Ayarlar |

**Ayarlar merkez sayfası** (`B/settings`) bir liste olur. Her satır bir alt sayfaya gider ve sağında o ayarın şu anki durumu yazar:

| Grup | Satır | Hedef |
|---|---|---|
| Mağaza | Mağaza bilgileri | `B/profile` |
| | İşletme / satıcı bilgileri | `B/seller` |
| | Kullanıcılar ve yetkiler | yalnız platform admine görünür, `/dashboard/users`'a gider (mağaza düzeyinde ayrı kullanıcı ekranı bugün yok, bu projede eklenmez) |
| | Mağaza adı ve adresi (slug) | yalnız platform admine görünür; bugün mağaza ana sayfasında (`B`) duran `edit-store-form.tsx` buraya taşınır (Faz 4'te ana sayfa yenilenirken) |
| Satış | Ödeme | `B/payment` |
| | Para birimi, dil ve KDV | `B/settings/general` (bugün `B/settings` içindeki `settings-form.tsx` buraya taşınır) |
| | Kargo | `B/shipping` |
| | İade ayarları | `B/settings/returns` (bugünkü kart buraya taşınır) |
| | E-posta bildirimleri | `B/settings/email` (bugünkü kart buraya taşınır) |
| Yasal ve sistem | Yasal metinler | `B/legal` |
| | Bakım modu | `B/settings/maintenance` (bugünkü form buraya taşınır) |
| Tehlikeli bölge | Mağazayı pasifleştir | bugünkü durum değiştirme işlemi, onay ister |

**İki ayrı form var (v2 düzeltmesi):**
- `settings-form.tsx` para birimi, dil ve KDV modunu düzenler → Ayarlar › Satış › "Para birimi, dil ve KDV" satırı.
- `edit-store-form.tsx` mağaza adı ve slug'ı düzenler, bugün mağaza ana sayfasında (`B`) durur ve yalnız platform admine görünür → Ayarlar › Mağaza › "Mağaza adı ve adresi" satırı, yine yalnız platform admine. Yetki kontrolü formla birlikte taşınır. Slug değişince vitrin adresleri değişeceği için formdaki mevcut uyarılar korunur.

**Alt rotalara taşınan kartlar:** E-posta, iade, bakım ve genel ayar kartlarının kaydetme sonrası yönlendirmeleri (`?eposta=…#eposta` gibi) yeni adreslere güncellenir. Faz 5 kontrol listesinde ayrı madde.

**Yeni sayfa `B/buyers` (Müşteriler):**
- Kayıtlı üyeler sekmesi `store_customers`'tan gelir.
- Misafir alıcılar sekmesi `orders`'tan gelir: `customer_email`/`customer_phone` ile gruplanır, sipariş sayısı, son sipariş ve toplam gösterilir. `is_test=true` olanlar varsayılan olarak gizlidir.
- Ticari ileti onayı sekmesi, bugün Aboneler sayfasının kullandığı veriden gelir. Her satırda "İndirim tanımla" düğmesi bulunur (§8 A6).
- Migration gerekmez.
- Rota adı `buyers`, çünkü `/dashboard/customers/…/customers` kafa karıştırırdı. *(Benim kararım.)*

**Platform admin (ajans) üst seviyesi:** Müşteriler, Mağazalar, Web Siteleri, Kullanıcılar ve Ayarlar listeleri kaybolmaz. Değiştiricideki "Ajans görünümü" girişinden ulaşılır (`/dashboard` ve altı). Mağaza bağlamı dışındayken menü bugünkü `adminLinks` listesidir, sadece yeni stille çizilir.

**Müşteri rolü (mağaza sahibi):** Değiştirici listesi görünmez. Üst çubukta yalnız kendi mağazasının adı yazar. Menü aynıdır. Rolün göremeyeceği sayfanın linki gizlenebilir ama kontrol yine sayfadadır.

## 6. Kabuk (her sayfada)

- **Üst çubuk** (60px, koyu `#1f2023`):
  - Solda mağaza değiştirici: mağaza rengi karesi, mağaza adı, ▾ işareti.
  - Ortada arama kutusu. Faz 1'de yalnız ürün aramasına gider (bugün ürün listesinde arama var) ve yer tutucu "Ürün ara…" olur. Faz 2'de sipariş araması eklenince "Sipariş no, müşteri, ürün ara…" olur ve sipariş numarası girilirse doğrudan o siparişe gider. Ctrl K paleti Faz 7'de gelir.
  - Sağda "Mağazayı gör ↗" (registry'deki domain), kullanıcı baş harfleri ve menü (e-posta, rol, Hesap/MFA ayarı, Çıkış).
- **Sol menü** (236px, `#ebebec`):
  - İkon ve etiket, aktif öğe beyaz zemin ve kalın yazı.
  - Alt menüler yalnız o ana menü aktifken açılır. *(Benim kararım: tasarımda hepsi açık çizildi, gerçekte kalabalık olmasın.)*
  - Ayarlar en altta, çizgiyle ayrılmış.
  - "Yeni" rozetleri kaldırılır. Tek rozet Siparişler'deki bekleyen sipariş sayısıdır (`status='pending'`, `is_test` hariç değil, çünkü test siparişi de bekleyen iştir).
- **Mağaza verisi kabuğa nasıl ulaşır (Faz 1'in asıl teknik işi, v2):** Bugün kabuk `app/dashboard/layout.tsx` içinde çiziliyor ve mağaza kimliğini bilmiyor; menü adresi tarayıcıda okuyan bir istemci bileşeni; mağaza bağlamı alt layout'ta (`StoreScopeLayout`). Değiştiricideki mağaza adı ve rengi, erişilebilir mağaza listesi ve bekleyen sipariş rozeti sunucuda, mağaza değişince yeniden çalışan bir layout'ta alınmalıdır. Kök layout istemci tarafı gezinmede yeniden çalışmadığı için orada `headers()`/adres okuyup mağaza bulmak **yanlış sonuç verir** (mağaza değiştirince eski mağaza görünür).
  - Önerilen: `app/dashboard/layout.tsx` yalnız oturum/MFA/şifre kontrolünü yapar, görsel kabuğu çizmez. Kabuğu her bağlam kendi layout'unda çizer: mağaza ekranları `StoreScopeLayout`'ta (mağaza verisiyle), diğerleri (ajans listeleri, Petra CMS ekranları, hesap ayarları) adres değiştirmeyen route group layout'larında. Kabuk tek bir bileşendir, bağlama göre farklı props alır.
  - Kesin yapı uygulayana kalır; plan aşamasında seçtiği yolu ve neden diğerlerinden iyi olduğunu yazar. Şart: her `/dashboard` sayfası tek bir kabukla açılır (çift kabuk yok), mağaza değiştirince adı/rengi/rozet anında doğru olur, bugünkü güvenlik kontrolleri yerinde kalır.
- **Mobil (<768px):** Sol menü hamburger ile açılan bir çekmeceye dönüşür (bugünkü yatay kaydırmalı şeridin yerine). Üst çubukta değiştirici ve arama ikonu kalır.
- **Müşteri değiştirici** (A10):
  - Açılır listede arama, kullanıcının erişebildiği mağazalar/siteler ve her satırın altında türü ile domaini, en altta "Yeni müşteri ekle" (yalnız platform admin) ve "Ajans görünümü".
  - Liste, sunucuda kullanıcının üyelikleriyle süzülür.
  - Petra gibi site müşterisi seçilince `/dashboard/customers/{id}` CMS ekranlarına gider.
- Bugünkü turuncu "Müşteri · Mağaza · domain" şeridi kalkar, bilgisi değiştiriciye ve "Mağazayı gör" linkine geçer. `StoreScopeLayout`'taki `requireStoreAccess` **kalır**.

## 7. Tasarım değişkenleri (tek yerde tanımlı)

`app/dashboard` altında bir CSS değişken seti ya da Tailwind `@theme` bloğu, `--admin-` önekiyle. Mağaza (`--font-store-`) ve marka (`--color-brand-`) tokenlarıyla karışmaz.

| Değişken | Değer | Kullanım |
|---|---|---|
| `--admin-bg` | `#f6f6f7` | sayfa zemini |
| `--admin-surface` | `#ffffff` | kart, tablo |
| `--admin-border` | `#e5e7eb` | kart ve girdi kenarı |
| `--admin-border-soft` | `#f3f4f6` | tablo satır ayırıcı |
| `--admin-text` | `#1f2937` | ana metin, birincil buton zemini |
| `--admin-muted` | `#6b7280` | ikincil metin |
| `--admin-topbar` | `#1f2023` | üst çubuk |
| `--admin-nav` | `#ebebec` | sol menü zemini |
| `--admin-accent` | mağazanın kendi rengi (registry/branding'den, yoksa `#D95F00`) | yalnız değiştirici karesi |
| radius | kart 12px, buton ve girdi 8px, rozet 99px | |
| durum renkleri | bekliyor amber `#fef3c7`/`#92400e`, olumlu yeşil `#dcfce7`/`#166534`, iptal kırmızı `#fee2e2`/`#991b1b`, pasif gri `#f3f4f6`/`#4b5563`, uyarı kutusu `#fff7ed`/`#fed7aa` | |

**Ortak bileşenler** (`components/dashboard/` altında, ör. `components/dashboard/ui/` ve `components/dashboard/shell/`; bu klasör sahiplik haritasında zaten `panel`, haritaya yeni satır gerekmez):
- `AdminPageHeader`: başlık, sağda aksiyonlar, isteğe bağlı geri linki.
- `AdminCard`
- `AdminTabs`: link tabanlı, `aria-current`, sayaç rozeti.
- `AdminTable` stilleri
- `StatusPill`: `ORDER_STATUS_LABELS` / `BADGE_VARIANT` eşlemesini kullanır.
- `AdminEmptyState` (mevcut `components/ui/empty-state.tsx` vitrinde/Petra'da da kullanılabilir; ona dokunulmaz, admin sürümü ayrı yazılır)
- `AdminButton` varyantları: birincil koyu, ikincil beyaz, tehlikeli kırmızı metin.
- `TestBadge`
- `NoticeBox`: uyarı, bilgi, hata.

Bugünkü `Button`/`Badge` bileşenleri vitrinde de kullanılıyorsa değiştirilmez, admin sürümleri ayrı yazılır.

## 8. Sayfa sayfa içerik (tuvaldeki A1–A10)

- **A0 · Ana sayfa (`B`):**
  - "İyi akşamlar" karşılaması.
  - "Bugün yapılacaklar" listesi: onay bekleyen siparişler, ödemesi beklenen havaleler, iade talepleri, barkodu geçersiz ya da eksik bilgili ürünler, yasal metin kontrolü. Her satır ilgili sayfaya gider. Yapılacak yoksa "Her şey yolunda" yazar.
  - Altında 4 KPI kutusu: bugünkü mevcut hesaplar, `is_test` hariç.
  - Son 5 sipariş.
- **A1 · Siparişler:**
  - Durum sekmeleri sayaçlarıyla: Tümü, Onay bekliyor (`pending`), Hazırlanıyor (`confirmed`+`preparing`; ayrım sekme içinde filtre), Kargoda (`shipped`), Tamamlandı (`completed`), Ödeme bekleyen havale (`payment_method` havale ve `payment_status=unpaid`), İptal (`cancelled`).
  - Bugünkü `status`/`paymentStatus`/`from`/`to`/`card` URL filtreleri korunur. Sekmeler bunları kullanır.
  - **Yeni özellik:** arama (no, ad, telefon) — bugün yok; `q` URL parametresi, mağaza filtresiyle birlikte (`store_id`), telefon karşılaştırması Faz 13'teki son-10-hane kuralıyla. "+ Ödeme yöntemi", "+ Tarih" filtre çipleri bugünkü filtrelerin yeni görünümüdür.
  - "Test siparişlerini gizle" kutusu. Varsayılan: kapalı, test siparişleri TEST rozetiyle görünür. Tercih URL parametresiyle (`hideTest=1`) taşınır. *(Benim kararım.)*
  - Seçim yapılınca toplu işlem çubuğu çıkar. Bugünkü toplu işlemler ve `OrderBulkSubmitButton` mantığı korunur.
  - "Sütun" görünüm düğmesi Faz 7'ye kadar gizli kalır.
  - Bugünkü `OrdersTabs` (Siparişler · İptal & İade · Satış Raporu) kalkar; bunlar artık menüde.
  - "E-posta bağlı değil" uyarısı yalnız gerçekten bağlı değilken çıkar. Metni güncellenir: sipariş onay e-postası artık var (Faz 40).
- **A2 · Sipariş detayı:**
  - Sol sütun: ürünler ve toplamlar, ödeme kutusu (havale ise maskeli IBAN ••••son4 ve "Ödeme alındı" butonu), geçmiş, iç not.
  - Geçmiş kartı yalnız elde olan kayıtlardan çizilir, olay uydurulmaz: `order.create`, durum değişiklikleri (`order.status_update` — tekil işlemde `entity_id` siparişin kendisi, toplu işlemde `metadata.orderIds` içinde; Cowork DB'de 26 tekil + 31 toplu kayıt gördü), `order.payment_status_update`, `order.shipment_push`, `order.shipping_info_update`, `order.email_resend`, iade/iptal kayıtları ve `order_email_log` (mevcut `EmailLogList`). Eski toplu kayıtların bir kısmında `fromStatus` yok; o satırlarda yalnız yeni durum yazılır.
  - Sağ sütun: "Sıradaki adım" kartı (duruma göre tek ana buton), müşteri, teslimat adresi, fatura, kargo (Basit Kargo durumu, takip no).
  - Mevcut sipariş işlemlerinin hepsi korunur, sadece yerleri değişir. Bugün kodda olmayan bir işlem (ör. havale için "Ödeme alındı" butonu yoksa) bu projede eklenmez; tasarımda yeri ayrılır ve ayrı iş olarak not edilir.
- **A3 · Ürünler:**
  - Üstte uyarı kutusu (geçersiz barkod sayısı → filtreye gider).
  - Sekmeler: Tümü, Yayında, Taslak/pasif, Stokta azalan (`LOW_STOCK_THRESHOLD`), Eksik bilgili (görsel, açıklama ya da barkod eksik).
  - Arama ve kategori/marka çipleri.
  - Tablo: görsel, ad, varyant özeti, durum, stok, kategori, marka, fiyat ve üstü çizili fiyat.
  - Bugünkü toplu işlemler, kopyala ve sil korunur.
- **A4 · Ürün düzenle:**
  - Bugünkü bölümlü form korunur, iki sütuna yerleştirilir.
  - Sol: temel bilgiler, görseller, fiyat, varyantlar ve stok, ek alanlar, Google görünümü önizlemesi.
  - Sağ: durum, düzen (marka, kategoriler), "Hazır mı?" kontrol listesi (görsel var mı, fiyat var mı, barkod geçerli mi — mevcut doğrulamalardan).
  - Üstte yapışkan çubuk: geri, ad, "Kaydedilmemiş değişiklik var", Mağazada gör, Kaydet.
  - Kaydetme geri bildirimi (bugün düzeltildi) korunur.
- **A5 · Müşteriler (`B/buyers`):** §5'teki üç sekme ve boş durum mesajı. Müşteri kartı Faz 7'de gelir.
- **A6 · Pazarlama:**
  - İndirimler kartı. **v2 düzeltmesi:** indirimler genel kod değil, kişiye bağlı (`customer_discounts`: `store_customer_id` ya da `guest_email`/`guest_phone`, `discount_type` kod ya da otomatik). Kart tüm indirimleri listeler: alıcı, kod/otomatik, değer, kullanım, bitiş, durum.
  - Tek indirim formu, iki giriş noktası *(kullanıcı onayladı: "İki yerden, tek form")*: Pazarlama'daki "İndirim oluştur" formu alıcı seçiciyle açılır (aboneler arasında arama); Müşteriler › Ticari ileti onayı satırındaki "İndirim tanımla" aynı formu alıcısı dolu açar. Form ve sunucu işlemi tek; bugünkü kurallar (ticari ileti onayı, mağaza sahipliği, otomatik indirim yalnız kayıtlı üyeye) aynen korunur.
  - Abone listesi ve gönderim Müşteriler › Ticari ileti onayı'na gider.
  - Takip ve reklam kartı: Meta Pixel, GA4, Google Ads, çerez bandı; her biri durumuyla ve "Bağla" butonu `B/tracking`'e gider.
- **A7 · Raporlar:** Tarih ön ayarları (Bugün, 7 gün, 30 gün, Bu ay, Özel), "Testleri hariç tut" (varsayılan açık), 4 KPI, günlük satış grafiği ya da boş durum, en çok satanlar, ödeme yöntemine göre. Mevcut satış raporu hesapları ve Excel dışa aktarma (`sales-report/export`) korunur.
- **A8 · Mağaza vitrini:** Ana sayfa bölümleri (sırala, aç/kapat — bugünkü homepage işlemleriyle), menü ve metinler, logo ve renkler. "Yayınla/Önizle" butonları yalnız bugün gerçekten varsa konur; yoksa kaydetme davranışı aynen kalır.
- **A9 · Ayarlar:** §5'teki merkez liste.
- **A10 · Müşteri değiştir:** §6.

## 9. Fazlar

Her faz ayrı `[panel]` commit, test ve preview kontrolünden geçer. Canlıya alma kullanıcının "panele yayınla" onayıyla olur.

| Faz | Kapsam | Not |
|---|---|---|
| 1 | Tasarım değişkenleri, Inter (dosya + lisans), ortak bileşenler, yeni kabuk (üst çubuk, sol menü, değiştirici, mobil çekmece) ve kabuğun mağaza verisini alacağı layout yapısı (§6). Turuncu şerit kalkar. Menü §5'e göre. Üst çubuk araması yalnız ürüne gider. | Bütün sayfalar yeni kabukta açılır, içleri henüz eski. En riskli faz bu: her menü linki tek tek tıklanarak test edilir. |
| 2 | Siparişler ve sipariş detayı | Sipariş araması bu fazda **yeni özellik** olarak eklenir; üst çubuk araması siparişe bağlanır. |
| 3 | Ürünler ve ürün düzenle | |
| 4 | Ana sayfa ("Bugün yapılacaklar") | Ad/slug formu (`edit-store-form.tsx`) ana sayfadan Ayarlar'a taşınır. |
| 5 | Ayarlar merkez sayfası (kartlar alt sayfalara taşınır) ve Mağaza vitrini | Taşınan kartların kaydetme sonrası yönlendirmeleri (`?eposta=…#eposta` vb.) yeni adreslere güncellenir. |
| 6 | Pazarlama, Raporlar, Müşteriler (yeni) | |
| 7 *(opsiyonel)* | Ctrl K arama paleti, Siparişlerde Sütun görünümü, Müşteri kartı | Ayrı onayla |

## 10. Doğrulama (her fazda)

- `npm run lint`, `npm run build`, mevcut testler, `npm run check:isolation`.
- Yeni ya da taşınan her sayfa için:
  - Sayfanın kendi `require*` kontrolü yerinde mi (grep ile)?
  - Store viewer rolüyle yetkisiz işlem butonu çalışıyor mu (çalışmamalı)?
- **Link tablosu testi:** §5'teki her satır tıklanır, 200 dönmeli. Bugünkü menüdeki 16 linkin her biri yeni menüde bir yere düşmeli.
- 1280px ve 390px ekran görüntüsü.
- Sayfa süresi Faz 1 öncesiyle karşılaştırılır (dub1 ölçümleri).
- Canlıdan sonra Petra ve Taktikalp production SHA'larının değişmediği ve `check:live panel` sonucu raporlanır.

## 11. Uygulayana kalanlar

- İkon seti: bugünkü `lucide-react` korunur; tasarımdaki sembollerin lucide karşılığı seçilir.
- Bileşenlerin tam dosya düzeni ve isimleri.
- Mobil çekmecenin animasyonu.
- "Eksik bilgili ürün" tanımının kesin kuralı (görsel/açıklama/barkod). Mevcut doğrulama yardımcıları kullanılır.
- Ana sayfadaki selamlama saate göre değişir (Günaydın / İyi günler / İyi akşamlar), Türkiye saatiyle.

## 12. Benim kararlarım (kullanıcı kontrol etsin)

1. Yol 1, kademeli (§4).
2. URL'ler değişmez, sadece menü yeniden gruplanır.
3. Inter self-host, yalnız panelde.
4. Alt menüler yalnız aktif ana menüde açılır.
5. Test siparişleri listede varsayılan görünür (TEST rozetiyle). Raporlarda varsayılan hariç tutulur.
6. Yeni Müşteriler sayfasının rotası `buyers`.
7. Abone listesi Müşteriler'e taşınır; indirimler Pazarlama'da listelenir, tek form iki yerden açılır (Pazarlama alıcı seçiciyle, Müşteriler satırından alıcısı dolu). **Kullanıcı onayladı (2026-11-28).**
8. İki form iki satır: para birimi/dil/KDV → Ayarlar › Satış; ad/slug (yalnız platform admin) → Ayarlar › Mağaza, Faz 4'te taşınır.
11. Yeni kabuk ve admin bileşenleri `components/dashboard/` altına yazılır (zaten panel sahipli); eski ortak `dashboard-shell.tsx`/`dashboard-nav.tsx` kullanılmaz hale gelince silinir.
9. Petra CMS ekranlarının iç tasarımı bu projenin dışında.
10. Faz 7 (Ctrl K, Sütun, müşteri kartı) ayrı onayla.

## 13. v2 değişiklik kaydı (2026-11-28)

VS Code dokümanı kodla karşılaştırdı, hiçbir şey uygulamadı. Cowork her maddeyi kendisi kontrol etti:

| Madde | VS Code | Cowork kontrolü | Sonuç |
|---|---|---|---|
| `settings-form.tsx` ad/slug değil | Doğru | Dosya `currency`, `locale`, `taxMode` alanları içeriyor; `edit-store-form.tsx` mağaza ana sayfasında import ediliyor | §5 düzeltildi, karar 8 değişti |
| İndirimler kişiye bağlı | Doğru | `customer_discounts`: `store_customer_id`, `guest_email`, `guest_phone`, `discount_type`, `code`… | §8 A6 düzeltildi, karar 7 değişti (onay bekliyor) |
| Sipariş araması yok | Doğru | Siparişler sayfası yalnız `status`, `paymentStatus`, `from`, `to`, `card` tanıyor | Faz 2'ye yeni özellik olarak yazıldı; Faz 1'de üst arama yalnız ürün |
| Rozet kabuğa uymuyor | Doğru | Kabuk kök layout'ta, mağaza bağlamı alt layout'ta | §6'ya kabuk/layout yapısı şartı eklendi |
| "Yeni" rozeti 6 link | Doğru | Dashboard, Kargo, Ödeme, Yasal Metinler, İşletme Bilgileri, Takip ve Reklam | Düzeltildi |
| Sahiplik | Doğru | Haritada `app/dashboard/**` ve `components/dashboard/**` panel; kabuk/menü dosyaları listede yok (ortak) | Yeni bileşenler `components/dashboard/` altına; haritaya satır eklemeye gerek yok |
| Ayarlar yönlendirmeleri | Doğru | — | Faz 5 notuna eklendi |
| Inter dosyası yok | Doğru | — | §3'e eklendi |
| `dub1` repoda yok | Doğru | Vercel proje ayarı | §3'e açıklama eklendi |
| Düz durum değişikliği kaydı yok | **Kısmen yanlış** | `audit_logs`'ta `order.status_update` 57 kayıt: 26 tekil (`entity_id` = sipariş), 31 toplu (`metadata.orderIds`); bir kısmında `fromStatus`/`toStatus` var | §8 A2: geçmiş kartı bu kayıtlardan çizilir |
| "Yayınla/Önizle" yok | Doğru | — | Doküman zaten "yoksa konmaz" diyordu |
