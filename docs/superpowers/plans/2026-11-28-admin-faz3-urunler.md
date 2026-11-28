# [panel] Admin Yenileme Faz 3 — Ürünler ve Ürün Düzenleme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ürünler listesini ve ürün düzenleme sayfasını Faz 2'nin ortak admin bileşenleriyle "Yön A" düzenine taşımak (tuvalde A3 ve A4). Listeye durum sekmeleri, küçük görseller, varyant özeti ve "eksik bilgili ürün" uyarısı eklenir. Düzenleme sayfasına "Hazır mı?" kontrol listesi ve kaydedilmemiş değişiklik uyarısı gelir. Bugünkü hiçbir ürün işlemi kaybolmaz.

**Architecture:** İki sayfa da sunucu bileşeni olarak kalır. Sunucu işlemleri (`products/actions.ts`, görsel/varyant/ek ürün işlemleri) ve ürün formunun alan adları değişmez. Kararlar JSX'siz saf modüllerdedir ve `node --test` ile test edilir: sekme ↔ URL, eksik bilgi kuralları, barkod (GTIN) doğrulaması. Görünüm `components/dashboard/ui/` bileşenleriyle çizilir.

**Tech Stack:** Next.js 16.3 (RSC, server actions), React 19.2, Tailwind 4, Supabase (kullanıcı oturumlu istemci, RLS; özel `product-images` bucket'ı için imzalı adres), `lucide-react`, testler `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-28-admin-panel-yenileme-design.md` (onaylı v2) §8 A3–A4. Önceki fazlar canlıda: Faz 1 `db6102d`, Faz 2 `a3501ed`, kargo düzeltmesi `6f78b03`.

## Global Constraints

- Dal: `main`'den `panel-admin-faz3`.
- Her commit `[panel]` ile başlar. Ortak bir yardımcı ekleniyorsa yalnız ortak dosya + panel.
- Push'tan önce: `npm run check:isolation`, `npm test`, `npm run lint`, `npm run build`.
- Sunucu işlemlerinin imzası ve davranışı değişmez:
  - `products/actions.ts` (oluştur, güncelle, toplu işlem, kopyala, sil, taslak temizle)
  - `images/actions.ts`, `variants/*actions.ts`, `addons/actions.ts`
  - Excel içe aktarma
- Ürün formundaki alan adları (`name`, `slug`, `sku`, `barcode`, `models`, `price`, …) ve `productFormSchema` değişmez.
- `requireStore*` çağrıları sayfalarda yerinde kalır.
- Migration yok.
- Barkod uyarısı **yalnız uyarıdır**: kaydetmeyi engellemez, değeri değiştirmez.
- Vitrindeki JSON-LD (`gtin13`) bu fazda değişmez. O mağaza/ortak motor işidir, ayrı ele alınır (Faz 37 açık maddesi).
- Mevcut URL parametreleri geriye uyumludur:
  - `q`, `categoryId`, `brandId`, `active`, `stock`, `sort`, `page`
  - tek seferlik banner'lar: `bulkDeleted`, `bulkSkipped`, `taslakTemizlendi` ve sayfanın bugün okuduğu diğerleri
- Yeni parametre: `issues=1` (eksik bilgili).
- Görsel ve renk değerleri spec §7'den. Ürün formundaki sabit renkler (`#E4E4E7`, `#17171A`, `#B34C00`, `#A1A1AA`) `--admin-*` değişkenlerine geçer. `#B34C00` odak rengi `--admin-text` odak halkasıyla değiştirilir; panelde marka turuncusu kullanılmaz.
- Uydurma metin yok. "Hazır mı?" maddeleri yalnız veriden hesaplanır.
- Yayın kullanıcının **"panele yayınla"** onayıyla. Raporda Petra (`70abaab`) ve mağaza SHA'sı ile `check:live` sonucu yer alır.

## Review Focus

1. **Barkod kontrol hanesi.** Canik'in kayıtlı barkodu `8680000000018`'in EAN-13 kontrol hanesi geçersiz (doğrusu `…3`). Uyarı tam bu durumda çıkmalı. 8/12/13/14 haneli geçerli kodlarda çıkmamalı. Boş barkod "geçersiz" değil, "yok" sayılmalı. Rakam dışı karakterli değer geçersiz sayılmalı. Task 1 testi.
2. **Eksik bilgili sekmesi ve sayfalama.** Kontrol hanesi SQL'de hesaplanamadığı için eksik ürünler JS'te bulunur, sonra `id in (…)` ile listelenir. Ürünü olmayan mağazada ya da hiç eksik ürün yokken sorgu boş `in ()` ile hata vermemeli; "Eksik bilgili ürün yok" gösterilmeli. Task 2'de doğrulanır.
3. **Görsel imzası.** `product-images` özel bucket. Küçük görseller sunucuda tek toplu çağrıyla imzalanır. İmza alınamazsa satır görselsiz (gri kutu) çizilir, sayfa çökmez. Task 2.
4. **Kaydedilmemiş değişiklik uyarısı yanlış alarm vermemeli.** Sayfa açılır açılmaz ya da kaydettikten sonra "kaydedilmemiş" yazmamalı. Görsel/varyant/ek ürün kartlarındaki kendi formlarına dokunmak ana formu "kirli" yapmamalı, çünkü onlar kendi düğmeleriyle anında kaydediliyor. Task 3.
5. **Taslak ürünler.** Yeni ürün akışı (Faz 27) `is_active=false` taslak açar. "Taslak / pasif" sekmesi bunları gösterir. "Taslakları temizle" banner'ı ve işlemi aynen çalışır. Task 2.

---

## File Structure

| Dosya | Sorumluluk |
|---|---|
| `components/dashboard/products/product-checks.ts` (yeni, saf) | `isValidGtin`, `productIssues`, "Hazır mı?" maddeleri |
| `components/dashboard/products/products-filters.ts` (yeni, saf) | Sekmeler, URL ↔ sekme, href üretimi |
| `app/dashboard/customers/[customerId]/stores/[storeId]/products/page.tsx` (değişir) | Liste: başlık, eksik bilgi uyarısı, sekmeler, filtre satırı, toplu işlem, tablo |
| `.../products/product-form.tsx` (değişir) | Renkler `--admin-*`, `ProductCard` → `AdminCard` görünümü, kaydet çubuğuna kirli durumu |
| `.../products/[productId]/page.tsx` (değişir) | Başlık çubuğu, sağ sütuna "Hazır mı?" kartı, barkod uyarısı |
| `.../products/new/page.tsx` (değişir) | Aynı başlık düzeni |
| `tests/admin-product-checks.test.ts`, `tests/admin-products-filters.test.ts` (yeni) | Saf modüllerin testleri |

`images-tab.tsx`, `variants-tab.tsx`, `addons-tab.tsx` ve alt formları: yalnız renk sınıfları değişir (sabit renk → `--admin-*`). Mantığa dokunulmaz.

---

### Task 1: Saf modeller — barkod, eksik bilgi, sekmeler

**Files:**
- Create: `components/dashboard/products/product-checks.ts`, `components/dashboard/products/products-filters.ts`
- Test: `tests/admin-product-checks.test.ts`, `tests/admin-products-filters.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // product-checks.ts
  export type GtinStatus = "missing" | "valid" | "invalid";
  export function gtinStatus(code: string | null | undefined): GtinStatus;
  export type ProductIssue = "no-image" | "no-description" | "invalid-barcode" | "no-price";
  export interface ProductCheckInput { imageCount: number; description: string | null; shortDescription: string | null; barcode: string | null; price: number }
  export function productIssues(p: ProductCheckInput): ProductIssue[];
  export const PRODUCT_ISSUE_LABELS: Record<ProductIssue, string>;
  export interface ReadinessItem { key: string; label: string; ok: boolean; hint: string | null }
  export function productReadiness(p: ProductCheckInput & { isActive: boolean; hasVariantsWithoutStock: boolean }): ReadinessItem[];
  // products-filters.ts
  export type ProductsTabKey = "all" | "active" | "inactive" | "low" | "out" | "incomplete";
  export const PRODUCTS_TABS: readonly { key: ProductsTabKey; label: string; counted: boolean }[];
  export function activeProductsTab(sp: Record<string, string | undefined>): ProductsTabKey;
  export function productsTabHref(basePath: string, sp: Record<string, string | undefined>, tab: ProductsTabKey): string;
  ```

Kurallar:

- **`gtinStatus`:** Kırpılır. Boşsa `missing`. Rakam dışı karakter varsa ya da uzunluk 8/12/13/14 değilse `invalid`. Değilse GS1 kontrol hanesi hesaplanır: sağdan, kontrol hanesi hariç, 3-1-3… ağırlıklarla toplanır; `(10 − toplam mod 10) mod 10` son haneye eşitse `valid`, değilse `invalid`.
- **`productIssues`** (sıra sabit):
  - `no-image`: görsel sayısı 0
  - `no-description`: açıklama ve kısa açıklama ikisi de boş ya da yalnız boşluk
  - `invalid-barcode`: `gtinStatus === "invalid"`; barkodun hiç olmaması eksik sayılmaz
  - `no-price`: fiyat ≤ 0
- **`PRODUCT_ISSUE_LABELS`:** "Görsel yok", "Açıklama yok", "Barkod geçersiz", "Fiyat girilmemiş".
- **`productReadiness`** maddeleri (sıra ve etiket birebir):
  - "Görsel var"
  - "Açıklama var"
  - "Fiyat girildi"
  - "Barkod geçerli". Barkod yoksa `ok:true`, hint "Barkod girilmemiş (zorunlu değil)". Geçersizse `ok:false`, hint "Kontrol hanesi tutmuyor; Google Alışveriş'te hata verir."
  - "Renklerin stoğu var". `hasVariantsWithoutStock` ise `ok:false`.
  - "Yayında". `isActive` değilse `ok:false`, hint "Taslak — sitede görünmüyor."
- **Sekmeler** (bugünkü parametrelere eşlenir):

  | key | label | parametre | counted |
  |---|---|---|---|
  | `all` | Tümü | — | hayır |
  | `active` | Yayında | `active=true` | hayır |
  | `inactive` | Taslak / pasif | `active=false` | hayır |
  | `low` | Stokta azalan | `stock=low` | evet |
  | `out` | Tükendi | `stock=out` | evet |
  | `incomplete` | Eksik bilgili | `issues=1` | evet |

  - `activeProductsTab`: `issues=1` önce gelir, sonra `stock`, sonra `active`.
  - `productsTabHref`: sekmeye geçerken `q`, `categoryId`, `brandId` ve `sort` korunur. Sekme parametreleri (`active`, `stock`, `issues`) sekmeninkiyle değişir. `page` ve banner parametreleri atılır.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/admin-product-checks.test.ts
test("GTIN", () => {
  assert.equal(gtinStatus("8680000000018"), "invalid");   // Canik'in kayıtlı değeri
  assert.equal(gtinStatus("8680000000013"), "valid");
  assert.equal(gtinStatus("4006381333931"), "valid");     // EAN-13
  assert.equal(gtinStatus("96385074"), "valid");          // EAN-8
  assert.equal(gtinStatus("036000291452"), "valid");      // UPC-A
  assert.equal(gtinStatus("  "), "missing");
  assert.equal(gtinStatus(null), "missing");
  assert.equal(gtinStatus("86800-0000001"), "invalid");
  assert.equal(gtinStatus("12345"), "invalid");
});
test("eksik bilgi", () => {
  const ok = { imageCount: 3, description: "x", shortDescription: null, barcode: null, price: 1000 };
  assert.deepEqual(productIssues(ok), []);
  assert.deepEqual(productIssues({ ...ok, imageCount: 0, description: " ", barcode: "8680000000018", price: 0 }),
    ["no-image", "no-description", "invalid-barcode", "no-price"]);
});
test("hazır mı", () => {
  const r = productReadiness({ imageCount: 3, description: "x", shortDescription: null, barcode: "8680000000018", price: 1000, isActive: true, hasVariantsWithoutStock: false });
  assert.deepEqual(r.map((i) => [i.label, i.ok]), [["Görsel var", true], ["Açıklama var", true], ["Fiyat girildi", true], ["Barkod geçerli", false], ["Renklerin stoğu var", true], ["Yayında", true]]);
});

// tests/admin-products-filters.test.ts
test("sekme eşlemesi", () => {
  assert.equal(activeProductsTab({ active: "false" }), "inactive");
  assert.equal(activeProductsTab({ stock: "low", active: "true" }), "low");
  assert.equal(activeProductsTab({ issues: "1", stock: "out" }), "incomplete");
  assert.equal(activeProductsTab({}), "all");
});
test("sekme linki filtreleri korur, sayfa ve banner'ı atar", () => {
  assert.equal(productsTabHref("/p", { q: "kılıf", brandId: "b1", active: "true", page: "2", bulkDeleted: "1" }, "out"),
    "/p?q=k%C4%B1l%C4%B1f&brandId=b1&stock=out");
  assert.equal(productsTabHref("/p", { stock: "low" }, "all"), "/p");
});
```

- [ ] **Step 2:** `node --test tests/admin-product-checks.test.ts tests/admin-products-filters.test.ts` → FAIL.
- [ ] **Step 3:** İki modülü yaz.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit — `[panel] Admin Faz 3: ürün kontrol (GTIN, eksik bilgi) ve sekme modeli`.

---

### Task 2: Ürünler listesi (A3)

**Files:**
- Modify: `app/dashboard/customers/[customerId]/stores/[storeId]/products/page.tsx`. `bulk-action-controls.tsx`, `product-search-input.tsx`, `new-product-button.tsx`, `duplicate-product-button.tsx` ve `delete-product-button.tsx` için yalnız stil değişir.

**Interfaces:**
- Consumes: Task 1; Faz 2 bileşenleri (`AdminPageHeader`, `AdminCard`, `AdminTabs`, `StatusPill`, `NoticeBox`, `adminButtonClasses`); mevcut imzalı adres yardımcısı (`lib/commerce/get-product-image-signed-url.ts` ya da sayfanın bugün kullandığı yol). Tek tek imza yerine toplu `createSignedUrls` tercih edilir.

Sayfa:

- **Başlık:** `AdminPageHeader` "Ürünler" ("Products" yazısı ve açıklama paragrafı kalkar). Sağda üç işlem: "Excel ile yükle" (`/products/import`), "Dışa aktar" (bugün varsa) ve birincil "+ Ürün ekle" (mevcut `NewProductButton`).
- **Eksik bilgi uyarısı:** Eksik bilgili ürün varsa `NoticeBox tone="warning"` çıkar: "{n} üründe eksik bilgi var" ve ilk iki sorunun etiket özeti, ör. "1 barkod geçersiz". Yanında "Göster →" linki eksik bilgili sekmeye gider.
- **Eksik ürün hesabı:** Mağazanın bütün ürünleri için `id, description, short_description, barcode, price` ve ürün başına görsel sayısı okunur, `productIssues` JS'te uygulanır. Bu iki hafif sorgu hem uyarıyı hem `incomplete` sekmesini besler. Ürün sayısı 1.000'i aşarsa bu yaklaşım yeniden değerlendirilir; koda yorum olarak yazılır.
- **Sekmeler:** `AdminTabs` + `PRODUCTS_TABS`, linkler `productsTabHref` ile. Sayaçlar:
  - `low` ve `out`: mevcut stok kurallarıyla `count/head`.
  - `incomplete`: JS hesabından.
  - Sayaç 0 ise çizilmez.
- **Filtre satırı:** bugünkü GET formu aynen; arama, kategori, marka, sıralama. Durum ve stok seçimleri artık sekmelerde olduğu için gizli alan olarak taşınır.
- **`incomplete` sekmesi:** `.in("id", ids)`. Liste boşsa sorgu atılmaz, boş durum mesajı "Eksik bilgili ürün yok." gösterilir.
- **Toplu işlem çubuğu:** mevcut `BulkActionControls` aynen.
- **Tablo** (sütunlar sırayla):
  - Seçim
  - Ürün: 40px küçük görsel + ad (detay linki) + altında küçük gri satır "{n} varyant · {ilk 3 varyant adı}" ve sorun etiketleri (`StatusPill neutral`/`warning`)
  - Durum: `StatusPill`; aktif → `success` "Yayında", pasif → `neutral` "Taslak / pasif"
  - Stok: stok takibi kapalıysa "—"; varyantlıysa toplam ve altında "(10 + 10)"
  - Kategori: bugünkü ana kategori adı
  - Marka
  - Fiyat: sağa yaslı; `compare_at_price` varsa altında üstü çizili
  - İşlemler: mevcut Kopyala ve koşullu Sil
- **Veri:** Varyantlar listelenen ürünler için tek sorguyla (`product_id, name, stock, is_active`), aktif olanlar sayılır. Küçük görsel `is_primary` ya da en küçük `sort_order`'lı görsel; tek toplu imza çağrısı, hata olursa gri kutu.
- **Banner'lar:** bugünkü tüm banner'lar `NoticeBox` ile, aynı koşul ve metinlerle.

- [ ] **Step 1:** Sayfayı yaz.
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation` → temiz.
- [ ] **Step 3:** Commit — `[panel] Admin Faz 3: Ürünler listesi (sekmeler, eksik bilgi uyarısı, görsel, varyant özeti)`.

---

### Task 3: Ürün düzenleme (A4) + yeni ürün sayfası

**Files:**
- Modify: `products/product-form.tsx`, `products/[productId]/page.tsx`, `products/new/page.tsx`; `[productId]/images-tab.tsx`, `variants-tab.tsx`, `addons-tab.tsx` ve alt bileşenlerde yalnız renk sınıfları.

**Interfaces:**
- Consumes: `productReadiness`, `gtinStatus`, `PRODUCT_ISSUE_LABELS` (Task 1); Faz 2 bileşenleri.
- Produces: `ProductFormRoot`'un dışa aktarılan adları değişmez. İçeride `useFormDirty(formId)` adlı yerel bir hook eklenir.

Düzen:

- **Başlık çubuğu:** sayfanın üstüne yapışık (`sticky top-0`, beyaz zemin, alt çizgi).
  - Sol: "← Ürünler" (listeye, mevcut filtre parametreleri korunmaz), ürün adı, `StatusPill` (Yayında / Taslak).
  - Sağ: kirliyse "Kaydedilmemiş değişiklik var" (gri metin), "Mağazada gör ↗" (yalnız aktif ürün; adres `storefront` yardımcısıyla, bugün sayfada varsa onu kullan) ve formun mevcut Kaydet/Yayınla düğmesi.
  - Bugünkü alttaki sabit Kaydet çubuğu kaldırılır. Başlıktaki düğme aynı `form={formId}` submit'i olur.
- **Kirli durum (`useFormDirty`):**
  - Yalnız ana formun (`form={formId}`) alanlarındaki `input`/`change` olaylarını dinler.
  - Kaydetme başarıyla döndüğünde (`state` başarı) sıfırlanır.
  - Diğer kartların kendi formları dinlenmez.
  - `beforeunload` uyarısı **eklenmez** (kapsam dışı, tarayıcı uyarıları kullanıcıyı şaşırtıyor).
- **Sağ sütun:**
  - Durum
  - Ürün organizasyonu
  - Kargo (mevcut)
  - En üste yeni "Hazır mı?" kartı: `productReadiness` maddeleri ✓ / ! ile, hint varsa altında küçük gri metin.
  - Veriler sayfanın zaten okuduğu üründen, görsel sayısından ve varyantlardan gelir. Gerekirse yalnız görsel sayısı için tek `count` eklenir.
- **Barkod alanı:** alanın altında `gtinStatus` sonucuna göre `invalid` → turuncu küçük metin "Kontrol hanesi tutmuyor — barkodu ürün etiketinden kontrol edin." Sunucu render'ında hesaplanır; istemcide yazarken anlık kontrol isteğe bağlıdır, yapılırsa aynı `gtinStatus` ile.
- **Kartlar:** `ProductCard` görünümü `AdminCard` ile aynı stile çekilir (beyaz, `--admin-border`, 12px). Bileşen adı ve dışa aktarımı korunur, içerdeki sabit renkler değişkene geçer.
- **Yeni ürün sayfası** (`new/page.tsx`): aynı başlık düzeni, "Yeni ürün", `StatusPill neutral` "Taslak".

- [ ] **Step 1:** Değişiklikleri yap.
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation` → temiz.
- [ ] **Step 3:** Commit — `[panel] Admin Faz 3: ürün düzenleme (başlık çubuğu, Hazır mı, barkod uyarısı, admin renkleri)`.

---

### Task 4: Push, rapor, yayın

- [ ] **Step 1:** Rapor:
  - `git diff --stat main..HEAD`, sahiplik özeti, `check:isolation`.
  - Görsel, varyant ve ek ürün kartlarında yalnız sınıf değiştiğinin teyidi (diff'te mantık satırı yok).
  - Bugünkü düzenleme sayfasındaki her bölümün yeni yeri: temel bilgiler, görseller, fiyat, stok, renk ve seçenekler (gelişmiş dahil), ek ürün alanları, arama motoru görünümü, durum, ürün organizasyonu, kargo, kopyala, kalıcı sil, taslağa al, kaydet.
- [ ] **Step 2:** `panel-admin-faz3` push, önizleme bağlantısı. Main'e alınmaz.
- [ ] **Step 3:** Kullanıcının **"panele yayınla"** onayıyla main'e ileri sarma. Yayın raporu: panel + mağaza SHA, Petra `70abaab`, `check:live`, son 1 saatte runtime hatası.
- [ ] **Step 4:** Cowork canlıda yalnız okuyarak doğrular; hiçbir kaydet/sil/kopyala düğmesine basılmaz:
  - Sekme sayaçları DB ile eşleşiyor.
  - Canik "Barkod geçersiz" etiketiyle eksik bilgili sekmesinde.
  - Küçük görseller açılıyor.
  - Varyant özeti "2 varyant · Siyah, Çöl".
  - Düzenleme sayfası açılışta "kaydedilmemiş" demiyor.
  - "Hazır mı?" maddeleri DB ile tutarlı.
