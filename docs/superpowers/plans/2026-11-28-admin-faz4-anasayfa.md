# [panel] Admin Yenileme Faz 4 — Mağaza Ana Sayfası ("Bugün yapılacaklar") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mağaza ana sayfasını (`B`) "Yön A" ana ekranına çevirmek: selamlama, "Bugün yapılacaklar" listesi, test siparişleri hariç 4 özet kutusu, son siparişler ve katalog özeti. Ana sayfadaki iki yönetici formu (mağaza adı/adresi ve pasifleştir) Ayarlar sayfasına taşınır. Ayrıca Faz 3'ten kalan küçük bir temizlik yapılır: ürün Görseller kartında ham dosya yolu ve geliştirici metni kaldırılır.

**Architecture:**
- Ana sayfa sunucu bileşeni olarak kalır.
- Yapılacaklar listesi saf bir modelden üretilir (`buildTodayTasks`), girdisi sayılar ve bayraklardır. Sayılar sayfada paralel `count`/`head` sorgularıyla okunur.
- Selamlama saati saf fonksiyondan gelir ve Türkiye saatine göre hesaplanır.
- Sunucu işlemleri (`updateStoreAction`, `setStoreStatusAction`) değişmez; yalnız çağrıldıkları sayfa değişir.

**Tech Stack:** Next.js 16.3 (RSC), Tailwind 4, Supabase (kullanıcı oturumlu istemci, RLS), `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-28-admin-panel-yenileme-design.md` (v2) §8 A0 ve §5 (ad/slug formu: "Faz 4'te taşınır"). Önceki fazlar canlıda: `3a43ec4`.

## Global Constraints

- **Dal ve commit:**
  - Dal: `main`'den `panel-admin-faz4`.
  - Her commit `[panel]` ile başlar.
  - Push'tan önce `npm run check:isolation`, `npm test`, `npm run lint` ve `npm run build` çalıştırılır.
- **Erişim:**
  - Ana sayfa `requireStoreAccess` ile açılır (viewer dahil), bu değişmez.
  - Sipariş içeren kutu ve satırlar bugün olduğu gibi her store üyesine görünür. Sayfa bugün de bunları gösteriyor, yetki genişlemiyor.
- **Mağaza formları:**
  - Ad/slug formu ve pasifleştir işlemi yalnız platform admine görünür (`isAdmin`), bugünkü gibi.
  - Sunucu işlemlerindeki `requireAdmin` kontrolleri değişmez.
- **Veri kuralları:**
  - Migration yok.
  - Uydurma metin yok: yapılacaklar ve sayılar yalnız veriden gelir.
  - Özet kutularında test siparişleri hariç tutulur (`is_test = false`); kutu altında küçük "Test siparişleri hariç" notu yer alır.
  - Yapılacaklarda sipariş satırları test siparişlerini de sayar, çünkü menü rozetiyle tutarlı olmalı. Hepsi test ise satıra "(hepsi test)" eklenir.
- **Yayın:**
  - Yayın kullanıcının **"panele yayınla"** onayıyla yapılır.
  - Raporda Petra (`70abaab`) ve mağaza SHA'sı ile `check:live` sonucu yer alır.

## Review Focus

1. **Gece yarısı ve saat dilimi.** Selamlama Türkiye saatine göre olmalı. UTC 21:30 Türkiye'de 00:30'dur, "İyi akşamlar" kalmalı. UTC 03:00 Türkiye'de 06:00'dır, "Günaydın" olmalı. Task 1 testi.
2. **Hiç iş yokken.** Bütün sayılar 0 ise liste "Her şey yolunda — bekleyen iş yok." göstermeli, boş kart göstermemeli. Task 1 testi.
3. **Yalnız test siparişleri.** Bugün bekleyen 3 siparişin üçü de test. Satır "3 sipariş onay bekliyor (hepsi test)" olmalı. Gerçek ve test karışıksa not çıkmamalı. Task 1 testi.
4. **Görüntüleyici rolü.** `store_viewer` bir kullanıcı ana sayfayı açtığında yönetici formları görünmemeli. Sayfa çökmemeli; sayımların RLS'e takıldığı yerlerde 0'a düşmeli. Task 2'de kod incelemesiyle doğrulanır.
5. **Pasifleştir tek tıkla olmamalı.** Bugün ana sayfada tek tıkla mağazayı kapatan bir düğme var. Ayarlar'a taşınırken açıklamalı, açılır bir "Tehlikeli bölge" kartının içine konur. İşlem aynı kalır, yalnız iki adımlı hale gelir. Task 2.

---

## File Structure

| Dosya | Sorumluluk |
|---|---|
| `components/dashboard/home/today-tasks.ts` (yeni, saf) | `buildTodayTasks`, `greetingFor` |
| `app/dashboard/customers/[customerId]/stores/[storeId]/page.tsx` (değişir) | Ana sayfa A0 |
| `.../settings/page.tsx` (değişir) | En üste "Mağaza adı ve adresi" (yalnız admin), en alta "Tehlikeli bölge" (yalnız admin); diğer kartlar Faz 5'e kadar aynen |
| `app/dashboard/stores/actions.ts` (gerekirse) | Yalnız `revalidatePath` listesine ayarlar sayfası eklenir; davranış aynı |
| `.../products/[productId]/images-tab.tsx` (+ gerekiyorsa `images/image-form.tsx`) | Görsel satırında ham depolama yolu yerine alt metin ya da "Görsel {sıra}"; geliştirici metni kalkar |
| `tests/admin-today-tasks.test.ts` (yeni) | Saf model testleri |

---

### Task 1: Yapılacaklar ve selamlama modeli (saf)

**Files:**
- Create: `components/dashboard/home/today-tasks.ts`
- Test: `tests/admin-today-tasks.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface TodayCounts {
    pendingOrders: number; pendingTestOrders: number;
    unpaidTransfers: number;
    openReturns: number;              // order_returns status in ('requested','received')
    failedShipments: number;          // shipping_sync_status='failed' ve status not in ('cancelled','completed')
    incompleteProducts: number;       // Faz 3 productIssues ile
    invalidBarcodes: number;          // incompleteProducts içinden 'invalid-barcode'
    lowStock: number; outOfStock: number;
    unreviewedLegalDocs: number;      // her türün son sürümü, reviewed_by_lawyer=false
  }
  export interface TodayTask { key: string; tone: "warning" | "danger" | "info"; text: string; href: string; cta: string }
  export function buildTodayTasks(c: TodayCounts, base: string): TodayTask[];
  export function greetingFor(now: Date): "Günaydın" | "İyi günler" | "İyi akşamlar";
  ```

Satırlar sırayla gelir; sayısı 0 olan satır eklenmez. Metinler birebir:

| key | koşul | text | href | cta | tone |
|---|---|---|---|---|---|
| `pending` | >0 | "{n} sipariş onay bekliyor" + (`pendingTestOrders === n` ise " (hepsi test)") | `B/orders?status=pending` | "Siparişlere git" | warning |
| `transfer` | >0 | "{n} havale ödemesi bekleniyor" | `B/orders?transfer=unpaid` | "Kontrol et" | warning |
| `returns` | >0 | "{n} iptal/iade talebi yanıt bekliyor" | `B/returns` | "Taleplere git" | warning |
| `shipping` | >0 | "{n} sipariş Basit Kargo'ya gönderilemedi" | `B/orders?status=confirmed` | "Tekrar dene" | danger |
| `products` | >0 | "{n} üründe eksik bilgi var" + (`invalidBarcodes > 0` ise " ({k} barkod geçersiz)") | `B/products?issues=1` | "Ürünlere git" | info |
| `stock` | `out + low > 0` | "{out} ürün tükendi, {low} ürün azaldı"; biri 0 ise yalnız diğer yarısı | `B/products?stock=out` (out>0) yoksa `?stock=low` | "Stoğa bak" | warning |
| `legal` | >0 | "{n} yasal metin hukukçu kontrolü bekliyor" | `B/legal` | "Metinlere git" | info |

`greetingFor`: Türkiye saati `Europe/Istanbul` ile hesaplanır (`Intl.DateTimeFormat`, `hour12:false`):
- 05:00–11:59 → "Günaydın"
- 12:00–17:59 → "İyi günler"
- diğer saatler → "İyi akşamlar"

- [ ] **Step 1: Write the failing tests**

```ts
const B = "/b";
const zero: TodayCounts = { pendingOrders: 0, pendingTestOrders: 0, unpaidTransfers: 0, openReturns: 0, failedShipments: 0, incompleteProducts: 0, invalidBarcodes: 0, lowStock: 0, outOfStock: 0, unreviewedLegalDocs: 0 };
test("iş yoksa boş liste", () => { assert.deepEqual(buildTodayTasks(zero, B), []); });
test("bugünkü Taktikalp verisi", () => {
  const t = buildTodayTasks({ ...zero, pendingOrders: 3, pendingTestOrders: 3, unpaidTransfers: 3, incompleteProducts: 2, invalidBarcodes: 1, unreviewedLegalDocs: 6 }, B);
  assert.deepEqual(t.map((x) => x.text), [
    "3 sipariş onay bekliyor (hepsi test)",
    "3 havale ödemesi bekleniyor",
    "2 üründe eksik bilgi var (1 barkod geçersiz)",
    "6 yasal metin hukukçu kontrolü bekliyor",
  ]);
  assert.equal(t[0].href, "/b/orders?status=pending");
});
test("karışık test notu yok; stok metni", () => {
  const t = buildTodayTasks({ ...zero, pendingOrders: 4, pendingTestOrders: 1, outOfStock: 2, lowStock: 0 }, B);
  assert.equal(t[0].text, "4 sipariş onay bekliyor");
  assert.equal(t[1].text, "2 ürün tükendi");
  assert.equal(t[1].href, "/b/products?stock=out");
});
test("selamlama Türkiye saatiyle", () => {
  assert.equal(greetingFor(new Date("2026-11-28T03:00:00Z")), "Günaydın");     // 06:00 TR
  assert.equal(greetingFor(new Date("2026-11-28T10:00:00Z")), "İyi günler");   // 13:00 TR
  assert.equal(greetingFor(new Date("2026-11-28T21:30:00Z")), "İyi akşamlar"); // 00:30 TR
  assert.equal(greetingFor(new Date("2026-11-28T01:59:00Z")), "İyi akşamlar"); // 04:59 TR
});
```

- [ ] **Step 2:** `node --test tests/admin-today-tasks.test.ts` → FAIL.
- [ ] **Step 3:** Modülü yaz.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit — `[panel] Admin Faz 4: yapılacaklar ve selamlama modeli`.

---

### Task 2: Ana sayfa (A0) ve formların Ayarlar'a taşınması

**Files:**
- Modify: `.../stores/[storeId]/page.tsx`, `.../stores/[storeId]/settings/page.tsx`, gerekiyorsa `app/dashboard/stores/actions.ts` (yalnız `revalidatePath`)

**Interfaces:**
- Consumes: Task 1; Faz 2 bileşenleri (`AdminPageHeader`, `AdminCard`, `StatusPill`, `TestBadge`, `NoticeBox`, `adminButtonClasses`); Faz 3 `productIssues` (eksik ürün sayısı için, Faz 3 listesiyle aynı hesap); `orderNetAmount`; `LOW_STOCK_THRESHOLD`.

**Ana sayfa** (yukarıdan aşağı):

1. **Başlık:** "{greetingFor(now)}" büyük başlık, altında "{mağaza adı} · {bugünün tarihi, tr-TR uzun biçim}". Durum `StatusPill` (Aktif / Pasif). Eski "← Müşteri · Mağazalar" linki ve `/{slug}` satırı kalkar.
2. **"Bugün yapılacaklar" kartı:**
   - Her satır: ton renginde küçük nokta, metin ve sağda `cta` linki.
   - Liste boşsa yeşil tik ile "Her şey yolunda — bekleyen iş yok."
   - Sayılar tek `Promise.all` ile okunur, hepsi `store_id` filtreli.
   - Eksik ürün sayısı Faz 3'teki hesapla aynıdır: ürünlerin `description, short_description, barcode, price` alanları ve görsel sayısı. Mümkünse hesap Faz 3 listesindeki koddan ortak bir sunucu yardımcısına (`components/dashboard/products/load-product-issues.ts`, `server-only`) çıkarılır ve iki sayfa onu kullanır.
   - Yasal metin sayısı: `store_legal_documents` içinde, her `kind` için en yüksek `version`, `reviewed_by_lawyer = false`.
3. **Dört özet kutusu:** bugünkü dört kutu, aynı tanım ve hedef linklerle. Değişen tek şey: sipariş sorgularına `.eq("is_test", false)` eklenir. Altta tek satır gri "Test siparişleri hariç." Ton renkleri spec §7: bekleyen > 0 → amber kenar, tamamlanan → yeşil kenar.
4. **Alt satır, iki sütun:**
   - "Son siparişler": bugünkü 5 sipariş, test dahil, `TestBadge` ve `StatusPill` ile. "Tümünü gör →".
   - "Katalog özeti": bugünkü dört satır.

**Ayarlar sayfası** (yalnız ekleme; mevcut kartlar Faz 5'e kadar aynen kalır):
- **Başlık:** "Store Settings" → "Ayarlar". Açıklama: "Mağazanın genel ayarları."
- **En üstte, yalnız `isAdmin`:** `AdminCard` "Mağaza adı ve adresi". İçinde mevcut `EditStoreForm` (import yolu düzeltilir, bileşen değişmez). Altında gri not: "Adres (slug) değişirse mağaza linkleri değişir."
- **En altta, yalnız `isAdmin`:** `AdminCard tone="warning"` "Tehlikeli bölge". İçinde kapalı bir `<details>`:
  - Başlığı: mağaza aktifse "Mağazayı pasifleştir", pasifse "Mağazayı yeniden aktifleştir".
  - Açılınca açıklama: "Pasif mağaza ziyaretçilere kapanır; siparişler ve veriler silinmez."
  - Mevcut `setStoreStatusAction` formu, kırmızı düğme.
- **Erişim:** `isAdmin` için sayfa `requireStoreAccess` dönüşünü kullanır (bugün değişken alınmıyorsa alınır).
- **`revalidatePath`:** `updateStoreAction` ve `setStoreStatusAction` ana sayfayı yeniliyorsa ayarlar sayfası da listeye eklenir. Yönlendirme varsa hedefi ayarlar sayfası olur. Değişiklik bu kadarla sınırlıdır.

- [ ] **Step 1:** Sayfaları yaz. `store_viewer` için kod incelemesi yap ve sonucu rapora yaz: yönetici formları gizli mi, sayımlar RLS'e takılınca 0'a düşüyor mu?
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation` → temiz.
- [ ] **Step 3:** Commit — `[panel] Admin Faz 4: mağaza ana sayfası (bugün yapılacaklar), ad/adres ve pasifleştir Ayarlar'a`.

---

### Task 3: Görseller kartı temizliği (Faz 3'ten kalan)

**Files:**
- Modify: `.../products/[productId]/images-tab.tsx` (gerekiyorsa `images/image-form.tsx`)

Değişiklikler, yalnız görünüm (işlemler, alan adları ve gizli `storagePath` alanı değişmez):
- Satır başlığı: ham `stores/…/img_….jpg` yolu yerine alt metin varsa o, yoksa "Görsel {sıra+1}". Depolama yolu ekranda gösterilmez; formdaki gizli alan olarak kalır.
- Açıklama satırı ("Ürün görselleri. store_editor+ ekleyip düzenleyebilir; kalıcı silme store_admin+'e ayrılmış.") kalkar. Kartın kendi alt başlığı kalır.
- Renkler `--admin-*` değişkenlerine geçer.

- [ ] **Step 1:** Değişikliği yap; diff'te mantık satırı olmadığını kontrol et.
- [ ] **Step 2:** `npm run lint`, `npm run build` → temiz.
- [ ] **Step 3:** Commit — `[panel] Admin Faz 4: ürün görselleri kartında dosya yolu ve geliştirici metni kaldırıldı`.

---

### Task 4: Push, rapor, yayın

- [ ] **Step 1:** Rapor: `git diff --stat main..HEAD`, sahiplik, `check:isolation`, Task 2'deki `store_viewer` inceleme sonucu, `revalidatePath` değişikliği (varsa satır numarasıyla).
- [ ] **Step 2:** `panel-admin-faz4` push, önizleme bağlantısı. Main'e alınmaz.
- [ ] **Step 3:** Kullanıcının **"panele yayınla"** onayıyla main'e ileri sarma; yayın raporu (panel + mağaza SHA, Petra `70abaab`, `check:live`, son 1 saat runtime).
- [ ] **Step 4:** Cowork canlıda yalnız okuyarak doğrular:
  - Bugünkü verilerle yapılacaklar listesi Task 1'deki "bugünkü Taktikalp verisi" testinin dört satırıyla aynı mı.
  - Özet kutuları test hariç mi (bugün hepsi 0 / ₺0 olmalı).
  - Ayarlar'da iki yeni kart duruyor mu.
  - Görseller kartında dosya yolu kalmamış mı.
  - Pasifleştir ve Kaydet düğmelerine basılmaz.
