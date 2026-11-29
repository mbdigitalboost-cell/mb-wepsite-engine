# [panel] Admin Yenileme Faz 6 — Müşteriler, Pazarlama ve Raporlar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Panel yenilemesinin son fazı.

- **"Aboneler" → "Müşteriler":** sekmeli, test alıcılarını gizleyebilen bir müşteri listesine dönüşür.
- **Yeni "Pazarlama" sayfası:** bütün indirimleri tek listede gösterir, alıcı seçiciyle indirim oluşturur, takip/reklam araçlarının durumunu özetler.
- **"Satış Raporu" ve "Takip ve Reklam":** "Yön A" görünümüne alınır.
- **İndirim formu:** kullanıcı kararıyla tek form, iki giriş noktası: Pazarlama'da alıcı seçiciyle, Müşteriler satırında alıcısı dolu.

**Architecture:**
- **Sunucu işlemleri** (`createDiscountAction`, `deactivateDiscountAction`, `sendSubscriberEmailAction`, `sendSubscriberWhatsappAction`) doğrulama, yetki ve ticari ileti kuralları dahil değişmez. Tek ek: işlem sonunda nereye dönüleceğini belirleyen, beyaz listeyle doğrulanan bir `returnTo` alanı.
- **Abone listesi** `getStoreSubscribers` yardımcısından gelir. Yardımcıya varsayılanı kapalı bir `excludeTest` seçeneği eklenir; mesaj gönderme işlemlerinin alıcı doğrulaması aynen tüm listeyi kullanır.
- **Kararlar** JSX'siz saf modüllerde tutulur ve `node --test` ile test edilir: sekmeler, indirim durumu, `returnTo` doğrulaması.

**Tech Stack:** Next.js 16.3 (RSC, server actions), Tailwind 4, Supabase (RLS, kullanıcı oturumlu), `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-28-admin-panel-yenileme-design.md` (v2) §5 (Müşteriler, Pazarlama), §8 A5–A7, karar 7 (kullanıcı onaylı: "İki yerden, tek form"). Önceki faz canlıda: `a8a49be`.

## Global Constraints

- Dal: `main`'den `panel-admin-faz6`.
- Commit etiketi: `[panel]`. Tek istisna `lib/commerce/subscribers.ts`'teki opsiyonel parametre; o commit ortak dosya + panel olarak `[panel]` etiketi alır.
- Push'tan önce: `npm run check:isolation`, `npm test`, `npm run lint`, `npm run build`.
- **URL ve menü:**
  - Müşteriler için yeni `buyers` rotası açılmaz. Menü zaten `B/subscribers`'a gidiyor ve e-posta/indirim akışları bu adrese bağlı.
  - Sayfa başlığı "Müşteriler" olur. Bu, spec'teki `buyers` kararından bilinçli sapmadır.
  - Pazarlama yeni rotası: `B/marketing`.
- **Yasal kurallar aynen kalır:**
  - Ticari ileti onayı olmayan kişiye kampanya mesajı gitmez.
  - "Ticari ileti değildir" kutusu korunur.
  - Otomatik indirim yalnız kayıtlı üyeye tanımlanır.
  - Kod mağaza içinde tekildir.
  - Bu kurallar sunucu işlemlerinde zaten var; değiştirilmez.
- **`returnTo`:**
  - Yalnız `B/subscribers` ve `B/marketing` (sorgu parametresi dahil, aynı mağaza kökü) kabul edilir.
  - Diğer her değerde bugünkü varsayılan `B/subscribers` kullanılır.
  - Dış adres, `//` ve başka mağaza reddedilir.
- **Test alıcıları:**
  - Müşteriler listesinde test siparişlerinden türeyen alıcılar varsayılan olarak **gizlidir** (`hideTest` varsayılan açık; `?hideTest=0` ile gösterilir).
  - Satış raporu bugün zaten test siparişlerini hariç tutuyor; değişmez.
  - Bugün 27 siparişin hepsi test olduğu için Müşteriler listesi varsayılan olarak boş görünecek. Bu doğru davranıştır; boş durum metni açıklar.
- Migration yok.
- Uydurma metin yok.
- **Yayın:** kullanıcının **"panele yayınla"** onayıyla. Raporda Petra (`70abaab`) ve mağaza SHA'sı ile `check:live` sonucu yer alır.

## Review Focus

1. **`returnTo` ile dışarı yönlendirme.** Form alanı istemciden gelir. `https://evil.test`, `//evil.test`, başka mağazanın paneli ve `B/../..` gibi değerler varsayılana düşmeli. Task 1 testi.
2. **Alıcı seçicide yanlış kişiye indirim.** Seçici iki tür değer taşır: kayıtlı üye (`sc:<store_customers.id>`) ve misafir (e-posta/telefon). Seçilen değer forma doğru alanlara (`targetKind`, `storeCustomerId`, `guestEmail`, `guestPhone`) çevrilmeli. Sunucu işlemi zaten mağaza sahipliğini kontrol ediyor (Faz 29). Task 1 testi + Task 3 incelemesi.
3. **Test gizleme mesaj alıcılarını daraltmamalı.** `excludeTest` yalnız listeyi süzer. `sendSubscriberEmailAction`'ın "alıcı bu mağazanın abonesi mi" kontrolü bugünkü tam listeyle çalışmaya devam etmeli; aksi halde test alıcısına bilgi e-postası bile gönderilemez. Task 2 incelemesi.
4. **İndirim durumu tutarlılığı.** "Süresi doldu" kararı checkout'la aynı kuraldan (`isDiscountExpired`) gelmeli. Ayrı tarih hesabı yazılmaz. Bugünkü iki kod (`AVUEDPXD`, `6C5H6EZR`) süresi dolmuş görünmeli. Task 1 testi + Cowork canlı kontrol.
5. **Devre dışı bırakma tek tık olmamalı.** Listede "Devre dışı bırak" açılır `<details>` içinde, açıklamayla birlikte olmalı (Faz 4 kuralı). Task 3.

---

## File Structure

| Dosya | Sorumluluk |
|---|---|
| `components/dashboard/marketing/discounts-view.ts` (yeni, saf) | İndirim durumu, değer etiketi, alıcı etiketi, `safeReturnTo`, alıcı seçici değeri ↔ form alanları |
| `components/dashboard/customers/customers-filters.ts` (yeni, saf) | Müşteriler sekmeleri ve süzme |
| `lib/commerce/subscribers.ts` (değişir, ortak) | `getStoreSubscribers(supabase, storeId, opts?: { excludeTest?: boolean })` |
| `.../subscribers/actions.ts` (değişir) | `createDiscountAction` ve `deactivateDiscountAction`'da `returnTo`; başka değişiklik yok |
| `.../subscribers/page.tsx` (değişir) | "Müşteriler" sayfası |
| `.../marketing/page.tsx` (yeni) + `marketing/discount-create-form.tsx` (yeni, istemci) | Pazarlama sayfası |
| `.../sales-report/page.tsx`, `.../tracking/page.tsx` (değişir) | Yalnız görünüm |
| `components/dashboard/shell/nav-model.ts` + `tests/admin-nav.test.ts` (değişir) | Pazarlama menüsü |
| `tests/admin-discounts-view.test.ts`, `tests/admin-customers-filters.test.ts` (yeni) | Testler |

---

### Task 1: Saf modeller + menü

**Files:**
- Create: `components/dashboard/marketing/discounts-view.ts`, `components/dashboard/customers/customers-filters.ts`
- Modify: `components/dashboard/shell/nav-model.ts`, `tests/admin-nav.test.ts`
- Test: `tests/admin-discounts-view.test.ts`, `tests/admin-customers-filters.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // discounts-view.ts
  export interface DiscountRowLike { is_active: boolean; expires_at: string | null; value_type: "percentage" | "fixed"; value: number; discount_type: "code" | "auto"; code: string | null }
  export type DiscountState = "active" | "expired" | "inactive";
  export function discountState(d: DiscountRowLike, now: Date): DiscountState;   // isDiscountExpired'ı kullanır
  export const DISCOUNT_STATE_LABELS: Record<DiscountState, string>;            // "Aktif", "Süresi doldu", "Devre dışı"
  export function discountValueLabel(d: Pick<DiscountRowLike, "value_type" | "value">): string; // "%5" | "₺100"
  export function safeReturnTo(base: string, raw: unknown): string;            // base = B
  export type RecipientValue = string;                                         // "sc:<uuid>" | "guest:<email|phone>"
  export function recipientToFormFields(v: RecipientValue): { targetKind: "registered" | "guest"; storeCustomerId: string; guestEmail: string; guestPhone: string } | null;
  // customers-filters.ts
  export type CustomersTabKey = "all" | "registered" | "guest" | "consent" | "expired-discount";
  export const CUSTOMERS_TABS: readonly { key: CustomersTabKey; label: string }[]; // Tümü, Kayıtlı üyeler, Misafir alıcılar, Ticari ileti onayı verenler, Süresi dolmuş indirimi olanlar
  export function activeCustomersTab(sp: Record<string, string | undefined>): CustomersTabKey; // eski ?indirim=suresi-dolmus → "expired-discount"
  ```

**Kurallar:**
- **`safeReturnTo`:** Kırpılmış değer tam olarak `${base}/subscribers` ya da `${base}/marketing` ise kabul edilir. Arkasından `?…` gelebilir. `..`, `\`, `//` ya da şema içeren değer kabul edilmez. Diğer her durumda `${base}/subscribers` döner.
- **`recipientToFormFields`:**
  - `sc:` önekinde uuid biçimi doğrulanır.
  - `guest:` öneki `@` içeriyorsa e-postadır, yoksa yalnız rakam/`+` içeren telefondur.
  - Geçersiz değer `null` döner; form gönderilmez.
- **Menü:** `marketing` öğesi `href: B/marketing` olur. Alt öğeler sırasıyla: "İndirimler" → `B/marketing`, "Meta ve Google reklam kodları" → `B/tracking`. `matchPrefixes`: `B/marketing` ve `B/tracking`.

- [ ] **Step 1: Write the failing tests**

```ts
const B = "/dashboard/customers/c1/stores/s1";
test("returnTo beyaz liste", () => {
  assert.equal(safeReturnTo(B, `${B}/marketing?success=discount-created`), `${B}/marketing?success=discount-created`);
  assert.equal(safeReturnTo(B, `${B}/subscribers`), `${B}/subscribers`);
  for (const bad of ["https://evil.test", "//evil.test", `${B}/../../x`, "/dashboard/customers/c2/stores/s2/marketing", "", null, `${B}/orders`])
    assert.equal(safeReturnTo(B, bad), `${B}/subscribers`);
});
test("alıcı seçici", () => {
  assert.deepEqual(recipientToFormFields("sc:3f1e2d4c-1111-4222-8333-444455556666"),
    { targetKind: "registered", storeCustomerId: "3f1e2d4c-1111-4222-8333-444455556666", guestEmail: "", guestPhone: "" });
  assert.deepEqual(recipientToFormFields("guest:ali@example.com"), { targetKind: "guest", storeCustomerId: "", guestEmail: "ali@example.com", guestPhone: "" });
  assert.deepEqual(recipientToFormFields("guest:05551234567"), { targetKind: "guest", storeCustomerId: "", guestEmail: "", guestPhone: "05551234567" });
  assert.equal(recipientToFormFields("sc:abc"), null);
  assert.equal(recipientToFormFields("x:1"), null);
});
test("indirim durumu ve etiketi", () => {
  const now = new Date("2026-11-29T12:00:00Z");
  const base = { is_active: true, value_type: "percentage" as const, value: 5, discount_type: "code" as const, code: "AVUEDPXD" };
  assert.equal(discountState({ ...base, expires_at: "2026-11-01" }, now), "expired");
  assert.equal(discountState({ ...base, expires_at: null }, now), "active");
  assert.equal(discountState({ ...base, is_active: false, expires_at: null }, now), "inactive");
  assert.equal(discountValueLabel({ value_type: "percentage", value: 5 }), "%5");
  assert.equal(discountValueLabel({ value_type: "fixed", value: 100 }), "₺100");
});
test("müşteri sekmeleri ve eski parametre", () => {
  assert.equal(activeCustomersTab({ indirim: "suresi-dolmus" }), "expired-discount");
  assert.equal(activeCustomersTab({ tab: "consent" }), "consent");
  assert.equal(activeCustomersTab({}), "all");
});
// admin-nav.test.ts: Pazarlama href ve iki alt öğe birebir; eski 17 hedef testi geçmeye devam eder.
```

- [ ] **Step 2:** `npm test` → yeni testler FAIL.
- [ ] **Step 3:** Modülleri ve menüyü yaz. `expires_at` tarih biçimi `customer_discounts`'taki gerçek tipe göre `isDiscountExpired`'a verilir; o yardımcı ne istiyorsa o.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit — `[panel] Admin Faz 6: indirim ve müşteri modelleri, Pazarlama menüsü`.

---

### Task 2: Müşteriler sayfası (`B/subscribers`)

**Files:**
- Modify: `lib/commerce/subscribers.ts`, `.../subscribers/page.tsx`, `.../subscribers/actions.ts`

**Değişiklikler:**

- **`getStoreSubscribers`:**
  - Üçüncü parametre `opts?: { excludeTest?: boolean }`.
  - Doğruysa `orders` sorgusuna `.eq("is_test", false)` eklenir. Kayıtlı üyeler (`store_customers`) her durumda listelenir.
  - Varsayılan davranış birebir aynıdır. Mesaj işlemlerinin çağrıları parametre almaz.
- **İşlemler:**
  - `createDiscountAction` ve `deactivateDiscountAction` formdaki `returnTo` değerini `safeReturnTo` ile okur.
  - Bugün `basePath(...)` olan **bütün** `redirect` hedefleri, hata dalları dahil, bu değere döner. Sorgu parametresi zaten varsa `&`, yoksa `?` ile eklenir.
  - `revalidatePath` hem `B/subscribers` hem `B/marketing` için çağrılır.
  - Mesaj işlemleri değişmez.
- **Sayfa:**
  - `AdminPageHeader` "Müşteriler".
  - Altında gri açıklama: "Mağazanızdan alışveriş yapan ve üye olan kişiler. İndirim tanımlayabilir, bilgi ya da (izin verenlere) kampanya mesajı gönderebilirsiniz."
  - `AdminTabs` + `CUSTOMERS_TABS`.
  - Sağda "Test alıcılarını göster" kutusu: `hideTest=0`. Varsayılanda test gizli.
  - **Tablo sütunları:** Ad; İletişim (e-posta, altında telefon); Tür (`StatusPill neutral` "Üye" / "Misafir"); Sipariş; Harcama; Ticari ileti (`StatusPill`: onaylı → success, yok → warning, bugünkü etiketler); İndirim (varsa `discountValueLabel` + durum pill'i).
  - **Son sütun "İşlemler":** bugünkü üç açılır form (İndirim Tanımla / E-posta / WhatsApp) aynen.
  - İndirim formuna `returnTo = B/subscribers` gizli alanı eklenir.
  - Formların içeriği, alan adları ve ticari ileti uyarıları değişmez; yalnız sınıflar `--admin-*` olur.
- **Boş durum:**
  - Test gizliyken ve gerçek alıcı yoksa: "Henüz gerçek müşteri yok. Test siparişlerinden gelen alıcıları görmek için 'Test alıcılarını göster'i açın."
  - Diğer sekmelerde: "Bu sekmede kimse yok."
- **Banner'lar:** bugünkü başarı/hata mesajları `NoticeBox` ile, aynı metinler.
- **Ek kural:** E-posta ve WhatsApp bağlı değil uyarıları (`serverEnv`) aynen kalır.

- [ ] **Step 1:** Değişiklikleri yap. Raporda Review Focus 3 için mesaj işlemlerinin `getStoreSubscribers` çağrısını satır numarasıyla göster.
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation` → temiz.
- [ ] **Step 3:** Commit — `[panel] Admin Faz 6: Müşteriler sayfası (sekmeler, test gizleme), indirim işlemlerine güvenli dönüş adresi`.

---

### Task 3: Pazarlama sayfası (`B/marketing`) + Raporlar ve Takip görünümü

**Files:**
- Create: `.../marketing/page.tsx`, `.../marketing/discount-create-form.tsx`
- Modify: `.../sales-report/page.tsx`, `.../tracking/page.tsx` (yalnız görünüm)

**Pazarlama sayfası** (`requireStoreEditorAccess`; abone sayfasıyla aynı katman):

- **Başlık:** `AdminPageHeader` "Pazarlama". Sağda birincil düğme "+ İndirim oluştur". Yalnız `store_admin+` için görünür; işlem zaten `requireStoreAdminAccess`.
- **"İndirimler" kartı:**
  - Mağazanın **bütün** `customer_discounts` satırları, en yeni üstte.
  - Sütunlar:
    - Kod: kod ise monospace kod, otomatikse "Otomatik".
    - Değer: `discountValueLabel`.
    - Alıcı: kayıtlı üyeyse ad/e-posta; misafirse e-posta ya da telefon. Ad, abone listesinden eşlenir.
    - Kullanım: mevcut `countDiscountUsageForAdmin` ile "{kullanılan} / {sınır ya da ∞}".
    - Min. sepet.
    - Bitiş.
    - Durum: `discountState` pill'i.
  - Aktif satırda "Devre dışı bırak" kapalı `<details>` içindedir. Açılınca "Bu kod artık kullanılamaz; geçmiş siparişler etkilenmez." metni ve kırmızı düğme çıkar. İşlem `deactivateDiscountAction` olur, `returnTo = B/marketing`.
  - Boş durum: "Henüz indirim yok."
- **"+ İndirim oluştur" formu** (sayfada açılır bölüm ya da `?yeni=1` ile görünen kart):
  - **Alıcı seçici:** abone listesinden `<select>`. Seçenek metni "Ad · e-posta/telefon · Üye/Misafir", değeri `sc:…` ya da `guest:…`. Test alıcıları listede yer alır ama etiketlerinin sonunda "(test)" yazar.
  - `discount-create-form.tsx` istemci bileşenidir. Seçimi `recipientToFormFields` ile gizli alanlara (`targetKind`, `storeCustomerId`, `guestEmail`, `guestPhone`) çevirir.
  - **Diğer alanlar:** bugünkü abone sayfasındaki indirim formunun alanlarıyla birebir aynıdır. Mevcut `DiscountValueFields` ve `DiscountMinOrderField` yeniden kullanılır. Alan adları aynıdır.
  - `returnTo = B/marketing`.
  - Misafir seçiliyken "Otomatik" türü devre dışı bırakılır ve şu ipucu gösterilir: "Otomatik indirim yalnız kayıtlı üyeye tanımlanabilir." Sunucu kuralı zaten var; bu yalnız arayüz.
- **"Takip ve reklam" kartı:**
  - Meta Pixel, Google Analytics 4 ve Google Ads için birer satır, her satırda durum (`StatusPill`: "Açık" / "Kapalı"). Durum `store_tracking_settings`'teki `*_enabled` ve ID'nin dolu olmasına bakar.
  - Çerez bandı satırı: herhangi bir araç açıksa "Gösteriliyor", değilse "Gizli".
  - Kartın altında "Kodları düzenle →" linki `B/tracking`'e gider.
  - ID'ler bu kartta gösterilmez.
- **Banner'lar:** `success=discount-created` / `discount-deactivated` ve hata kodları için abone sayfasıyla aynı metinler kullanılır. Metin haritası iki sayfada ortak bir dosyaya taşınır.

**Raporlar** (`sales-report`):
- `AdminPageHeader` "Raporlar". Hazır aralıklar ve "Excel'e aktar" düğmesi `adminButtonClasses` ile çizilir.
- Özet kutuları `AdminCard` olur.
- Grafik, tablolar, hesaplar ve dışa aktarma aynen kalır.
- Veri yoksa grafik yerine "Bu dönemde gerçek satış yok." boş durumu gösterilir.
- Mevcut "tarih = sipariş oluşturma tarihi · Europe/Istanbul" açıklaması kalır.

**Takip ve reklam** (`tracking`):
- `AdminPageHeader` "Takip ve reklam", geri linki "← Pazarlama".
- Form ve işlemler aynen kalır; yalnız renk sınıfları değişir.

- [ ] **Step 1:** Sayfaları yaz.
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation` → temiz.
- [ ] **Step 3:** Commit — `[panel] Admin Faz 6: Pazarlama sayfası (indirimler, alıcı seçici, takip özeti), Raporlar ve Takip görünümü`.

---

### Task 4: Push, rapor, yayın

- [ ] **Step 1:** Rapor: `git diff --stat main..HEAD`, sahiplik (ortak dosya: `lib/commerce/subscribers.ts`), `check:isolation`, `returnTo` uygulanan bütün `redirect` satırları (eski/yeni), Review Focus 3 satırları.
- [ ] **Step 2:** `panel-admin-faz6` push edilir, önizleme bağlantısı rapora eklenir. Main'e alınmaz.
- [ ] **Step 3:** Kullanıcının **"panele yayınla"** onayıyla main'e ileri sarma. Yayın raporu: panel + mağaza SHA, Petra `70abaab`, `check:live`, son 1 saatte runtime hatası.
- [ ] **Step 4:** Cowork canlıda yalnız okuyarak doğrular (hiçbir oluştur, gönder ya da devre dışı bırak düğmesine basılmaz):
  - Müşteriler varsayılanda boş durum gösteriyor; `?hideTest=0` ile test alıcıları geliyor. Sayılar DB ile tutuyor.
  - Pazarlama'da iki kod "Süresi doldu" olarak görünüyor.
  - Alıcı seçici seçenekleri DB'deki abone listesiyle tutuyor.
  - Takip kartında üç araç "Kapalı", çerez bandı "Gizli".
  - Raporlar boş durumu gösteriyor.
  - Menüde Pazarlama'nın iki alt öğesi var.
