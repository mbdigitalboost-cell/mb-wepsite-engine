# [panel] Admin Yenileme Faz 2 — Siparişler ve Sipariş Detayı Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Siparişler listesini ve sipariş detayını "Yön A" düzenine taşımak (tuvaldeki A1 ve A2), sipariş aramasını yeni özellik olarak eklemek ve sonraki fazların kullanacağı ortak admin bileşenlerini yazmak. Bugünkü hiçbir sipariş işlemi kaybolmaz.

**Architecture:** İki sayfa da sunucu bileşeni olarak kalır, veri akışı ve sunucu işlemleri (`actions.ts`) değişmez. Kararlar JSX'siz saf modüllere taşınır ve `node --test` ile test edilir:
- URL filtresi ↔ sekme
- arama ayrıştırma
- sıradaki adım
- geçmiş akışı

Görünüm yeni `components/dashboard/ui/` bileşenleriyle çizilir. Eski "Siparişler · İptal & İade · Satış Raporu" sekme şeridi kalkar; o sayfalara artık menüden gidiliyor.

**Tech Stack:** Next.js 16.3 (RSC, server actions), React 19.2, Tailwind 4, Supabase (kullanıcı oturumlu istemci, RLS), `lucide-react`, testler `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-28-admin-panel-yenileme-design.md` (onaylı v2) §8 A1–A2 ve §9 Faz 2. Önceki faz: `docs/superpowers/plans/2026-11-28-admin-faz1-kabuk.md` (canlıda, `db6102d`).

## Global Constraints

- Dal `main`'den `panel-admin-faz2`. Her commit `[panel]` etiketi alır (ortak bir yardımcı taşınıyorsa ortak dosya + panel). Push'tan önce `npm run check:isolation`, `npm test`, `npm run lint`, `npm run build`.
- **Sunucu işlemlerinin imzası ve davranışı değişmez:** `bulkUpdateOrdersAction`, `bulkAdvanceOrderStatusAction`, `bulkPrepareForShipmentAction`, `retryShipmentPushAction`, detaydaki durum ve ödeme güncelleme işlemleri, test işareti, e-posta yeniden gönderme, etiket rotası. Onaylanınca Basit Kargo'ya otomatik gönderim de aynı kalır. Yalnız çağrıldıkları yer ve görünüm değişir.
- `requireStoreEditorAccess` iki sayfada da yerinde kalır.
- Migration yok. İç not alanı (tuvalde vardı) veritabanında olmadığı için **eklenmez**. Müşterinin kendi sipariş notu (`orders.note`) varsa Teslimat kartında gösterilir.
- Mevcut URL parametreleri geriye uyumlu kalır: `status`, `paymentStatus`, `from`, `to`, `card`, `page` ve tek seferlik banner parametreleri (`bulkUpdated`, `bulkSkipped`, `cardUnpaidConfirmed`, `shipmentCreated`, `shipmentSkipped`, `shipmentErrors`). Menüdeki "Kargo takibi" linki `?status=shipped` ile çalışmaya devam eder.
- Yeni parametreler: `q` (arama), `hideTest=1`, `transfer=unpaid`.
- Durum etiketleri `lib/commerce/order-status-labels.ts`'ten gelir; metin uydurulmaz.
- Renkler spec §7: `StatusPill` varyantları `warning` → `#fef3c7`/`#92400e`, `success` → `#dcfce7`/`#166534`, `danger` → `#fee2e2`/`#991b1b`, `info` → `#dbeafe`/`#1e40af`, `neutral` → `#f3f4f6`/`#4b5563`. Kart: beyaz zemin, `--admin-border`, 12px radius. Birincil buton `--admin-text` zemin, beyaz yazı, 8px radius, ≥40px.
- Yayın kullanıcının **"panele yayınla"** onayıyla. Raporda Petra (`70abaab`) ve mağaza SHA'sı, `check:live` sonucu yer alır.

## Review Focus

1. **Test siparişinde düğmeye basmak gerçek kargo kaydı açabilir.** Onaylanınca otomatik Basit Kargo gönderimi tetikleniyor. Uygulayıcı, gönderimin `is_test` siparişleri atlayıp atlamadığını kodda kontrol edip raporlar. Atlamıyorsa canlı testte hiçbir sipariş "onayla"ya basılmaz. Davranış değiştirilmez; yalnız raporlanır.
2. **Aramada özel karakter.** `%`, `_`, `,`, `(`, `"` içeren terim filtreyi bozmamalı ve aramayı genişletmemeli. Task 1 testi; ürün sayfasındaki kaçış yardımcıları ortak dosyaya taşınıp ikisi de onu kullanır.
3. **Telefonla arama.** Veritabanında telefonlar 7–11 hanelik yalnız rakam olarak duruyor. Kullanıcı "0555 123 45 67" ya da "+90 555…" yazsa da bulunmalı. Task 1 testi.
4. **Eski bağlantılar.** `?status=confirmed`, `?status=preparing`, `?card=pending` ve banner parametreleriyle gelen adresler doğru sekmeyi ve doğru hızlı işlemi göstermeli. Task 1 testi.
5. **Toplu güncellemede sipariş geçmişi.** Toplu kayıtların `entity_id`'si yok; sipariş `metadata.orderIds` içinde. Bazı eski kayıtlarda `fromStatus` yok. Geçmiş kartı ikisini de doğru göstermeli, bilinmeyen bir işlem türünü gizlememeli. Task 3 testi.

---

## File Structure

| Dosya | Sorumluluk |
|---|---|
| `lib/utils/postgrest-search.ts` (yeni, ortak) | `toIlikePattern`, `toSafeOrValue` — ürünler sayfasındaki yerel kopyaların yerine |
| `components/dashboard/orders/orders-filters.ts` (yeni, saf) | Sekmeler, URL ↔ filtre, arama ayrıştırma, üst çubuk arama hedefi |
| `components/dashboard/orders/order-next-step.ts` (yeni, saf) | Sıradaki adım ve ödeme uyarısı |
| `components/dashboard/orders/order-timeline.ts` (yeni, saf) | Denetim kayıtlarından geçmiş satırları |
| `components/dashboard/ui/{admin-page-header,admin-card,admin-tabs,status-pill,test-badge,notice-box}.tsx` + `button-classes.ts` (yeni) | Ortak görünüm parçaları (spec §7) |
| `app/dashboard/customers/[customerId]/stores/[storeId]/orders/page.tsx` (değişir) | Liste: başlık, sekmeler, filtre satırı, toplu işlem çubuğu, tablo |
| `app/dashboard/customers/[customerId]/stores/[storeId]/orders/[orderId]/page.tsx` (değişir) | Detay: iki sütun |
| `.../returns/page.tsx`, `.../sales-report/page.tsx` (değişir) | Yalnız `OrdersTabs` kaldırılır |
| `components/dashboard/orders-tabs.tsx` (silinir) | Kullanılmıyorsa |
| `app/dashboard/customers/[customerId]/stores/[storeId]/products/page.tsx` (değişir) | Yerel kaçış yardımcıları yerine ortak dosya |
| `components/dashboard/shell/top-bar.tsx` (değişir) | Arama hedefi `topBarSearchHref` ile |
| `tests/admin-orders-filters.test.ts`, `tests/admin-order-detail.test.ts`, `tests/postgrest-search.test.ts` (yeni) | Saf modüllerin testleri |

---

### Task 1: Filtre, sekme ve arama modeli (saf) + ortak kaçış yardımcıları

**Files:**
- Create: `lib/utils/postgrest-search.ts`, `components/dashboard/orders/orders-filters.ts`
- Modify: `app/dashboard/customers/[customerId]/stores/[storeId]/products/page.tsx` (yerel `toSafeOrValue`/`toIlikePattern` silinir, ortak dosyadan import edilir; davranış aynı)
- Modify: `components/dashboard/shell/nav-model.ts` — kullanıcı geri bildirimi (2026-11-28): "Meta, Google API girme yerleri yok". Alanlar `B/tracking`'te duruyor ama menüde "Pazarlama" adı altında saklı kaldığı için bulunamadı. `marketing` öğesine tek alt öğe eklenir: "Meta ve Google reklam kodları" → `B/tracking`. Ana öğe yine `B/tracking`'e gider.
- Test: `tests/postgrest-search.test.ts`, `tests/admin-orders-filters.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // lib/utils/postgrest-search.ts
  export function toIlikePattern(term: string): string;     // "%…%", % ve _ kaçışlı
  export function toSafeOrValue(pattern: string): string;   // çift tırnaklı, \ ve " kaçışlı
  // orders-filters.ts
  export type OrdersTabKey = "all" | "pending" | "confirmed" | "preparing" | "shipped" | "completed" | "transfer" | "cancelled";
  export interface OrdersTab { key: OrdersTabKey; label: string; status?: OrderStatus; transfer?: true; counted: boolean }
  export const ORDERS_TABS: readonly OrdersTab[];
  export const BANK_TRANSFER_METHOD = "Havale-EFT";
  export interface OrdersFilters { status?: OrderStatus; transfer?: "unpaid"; paymentStatus?: PaymentStatus; from?: string; to?: string; card?: "pending"; q?: string; hideTest: boolean; page: number }
  export function parseOrdersFilters(sp: Record<string, string | undefined>): OrdersFilters;
  export function activeOrdersTab(f: OrdersFilters): OrdersTabKey;
  export function ordersHref(basePath: string, f: OrdersFilters, overrides?: Partial<OrdersFilters>): string; // banner parametrelerini ASLA taşımaz
  export type OrderSearch = { kind: "digits"; orderNumber: number | null; phoneFragment: string | null } | { kind: "text"; term: string };
  export function parseOrderSearch(q: string | undefined): OrderSearch | null;
  export function topBarSearchHref(storeBase: string, term: string): string;
  ```

Sekmeler (sıra ve etiket birebir; `counted` olanlarda sayaç):

| key | label | filtre | counted |
|---|---|---|---|
| `all` | Tümü | — | hayır |
| `pending` | Onay bekliyor | `status=pending` | evet |
| `confirmed` | Onaylandı | `status=confirmed` | evet |
| `preparing` | Hazırlanıyor | `status=preparing` | evet |
| `shipped` | Kargoda | `status=shipped` | evet |
| `completed` | Tamamlandı | `status=completed` | hayır |
| `transfer` | Havale bekleyen | `payment_method = 'Havale-EFT'`, `payment_status = 'unpaid'`, `status <> 'cancelled'` | evet |
| `cancelled` | İptal | `status=cancelled` | hayır |

Spec'ten bilinçli sapma: "Onaylandı" ve "Hazırlanıyor" ayrı sekme kaldı, çünkü bugünkü hızlı toplu işlemler (Toplu Hazırlanıyor Yap / Kargoya Hazırla) duruma özel.

Arama kuralları:
- Terim kırpılır, boşsa `null`.
- Yalnız rakam, boşluk, `+`, `#`, `-`, `(`, `)` içeriyorsa `digits` türündedir:
  - Rakamlar ayıklanır.
  - `orderNumber`: rakam sayısı ≤ 9 ise sayı, değilse `null`.
  - `phoneFragment`: 4 ve üzeri rakamda dolu. Başta `90` olan 12 hane ve başta `0` olan 11 hane son 10 haneye indirilir. 4'ten az rakamda `null`.
- Diğer her şey `text` türündedir; 2 karakterden kısaysa `null`.
- `topBarSearchHref`: `digits` türü ve `orderNumber`'ı olan terim → `${base}/orders?q=<terim>`; diğerleri → `${base}/products?q=<terim>`; boş terim → `${base}/products`. Terim `encodeURIComponent` ile yazılır.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/postgrest-search.test.ts
test("ilike kaçışı", () => { assert.equal(toIlikePattern("50%_x"), "%50\\%\\_x%"); });
test("or değeri tırnaklı", () => { assert.equal(toSafeOrValue('%a,"b"(c)%'), '"%a,\\"b\\"(c)%"'); });

// tests/admin-orders-filters.test.ts
test("eski status bağlantıları doğru sekme", () => {
  assert.equal(activeOrdersTab(parseOrdersFilters({ status: "confirmed" })), "confirmed");
  assert.equal(activeOrdersTab(parseOrdersFilters({ status: "shipped" })), "shipped");
  assert.equal(activeOrdersTab(parseOrdersFilters({ status: "bogus" })), "all");
  assert.equal(activeOrdersTab(parseOrdersFilters({ transfer: "unpaid" })), "transfer");
  assert.equal(parseOrdersFilters({ card: "pending" }).card, "pending");
});
test("href banner taşımaz, sayfa 1 yazılmaz, hideTest ve q taşınır", () => {
  const f = parseOrdersFilters({ status: "pending", q: "ali", hideTest: "1", page: "1", bulkUpdated: "3" });
  assert.equal(ordersHref("/o", f), "/o?status=pending&q=ali&hideTest=1");
  assert.equal(ordersHref("/o", f, { status: undefined, page: 2 }), "/o?q=ali&hideTest=1&page=2");
});
test("arama: sipariş no ve telefon", () => {
  assert.deepEqual(parseOrderSearch("#27"), { kind: "digits", orderNumber: 27, phoneFragment: null });
  assert.deepEqual(parseOrderSearch("0555 123 45 67"), { kind: "digits", orderNumber: null, phoneFragment: "5551234567" });
  assert.deepEqual(parseOrderSearch("+90 555 123 45 67"), { kind: "digits", orderNumber: null, phoneFragment: "5551234567" });
  assert.deepEqual(parseOrderSearch("4567"), { kind: "digits", orderNumber: 4567, phoneFragment: "4567" });
});
test("arama: metin ve boş", () => {
  assert.deepEqual(parseOrderSearch("  Ayşe "), { kind: "text", term: "Ayşe" });
  assert.equal(parseOrderSearch("a"), null);
  assert.equal(parseOrderSearch("   "), null);
});
// tests/admin-nav.test.ts'e eklenir:
test("Meta/Google kodları menüde adıyla görünür", () => {
  const m = buildStoreNav("/b").find((i) => i.key === "marketing")!;
  assert.deepEqual(m.subs, [{ label: "Meta ve Google reklam kodları", href: "/b/tracking" }]);
});
test("üst çubuk araması", () => {
  assert.equal(topBarSearchHref("/b", "27"), "/b/orders?q=27");
  assert.equal(topBarSearchHref("/b", "kılıf"), "/b/products?q=k%C4%B1l%C4%B1f");
  assert.equal(topBarSearchHref("/b", " "), "/b/products");
});
```

- [ ] **Step 2:** `node --test tests/postgrest-search.test.ts tests/admin-orders-filters.test.ts` → FAIL.
- [ ] **Step 3:** İki modülü yaz, ürün sayfasını ortak yardımcıya geçir, `top-bar.tsx`'te arama hedefini `topBarSearchHref` yap ve yer tutucuyu "Sipariş no veya ürün ara…" olarak değiştir.
- [ ] **Step 4:** `npm test` → PASS. Ürün aramasını yerelde dene (aynı sonuç).
- [ ] **Step 5:** Commit — `[panel] Admin Faz 2: sipariş filtre/arama modeli, ortak arama kaçışı`.

---

### Task 2: Ortak admin bileşenleri + Siparişler listesi (A1)

**Files:**
- Create: `components/dashboard/ui/admin-page-header.tsx`, `admin-card.tsx`, `admin-tabs.tsx`, `status-pill.tsx`, `test-badge.tsx`, `notice-box.tsx`, `button-classes.ts`
- Modify: `orders/page.tsx`, `returns/page.tsx`, `sales-report/page.tsx`
- Delete: `components/dashboard/orders-tabs.tsx` (grep boş dönerse)

**Interfaces:**
- Consumes: Task 1'in bütün dışa aktarımları.
- Produces:
  ```ts
  export function AdminPageHeader(p: { title: string; back?: { href: string; label: string }; meta?: React.ReactNode; actions?: React.ReactNode }): JSX.Element;
  export function AdminCard(p: { title?: string; actions?: React.ReactNode; padded?: boolean; tone?: "default" | "warning"; children: React.ReactNode }): JSX.Element;
  export function AdminTabs(p: { label: string; tabs: { key: string; label: string; href: string; count?: number }[]; activeKey: string }): JSX.Element; // link tabanlı, aria-current
  export function StatusPill(p: { variant: "warning" | "success" | "danger" | "info" | "neutral"; children: React.ReactNode }): JSX.Element;
  export function TestBadge(): JSX.Element; // "TEST"
  export function NoticeBox(p: { tone: "info" | "warning" | "danger" | "success"; children: React.ReactNode }): JSX.Element;
  export function adminButtonClasses(variant: "primary" | "secondary" | "danger"): string;
  ```

Liste sayfası (tuvalde A1):
- **Başlık:** `AdminPageHeader` "Siparişler"; eski "← mağaza" geri linki ve "Ödeme entegrasyonu yok…" açıklaması kalkar (artık doğru değil).
- **Banner'lar:** bugünkü dört banner `NoticeBox` ile aynı koşul ve metinlerle.
- **E-posta uyarısı:** `OrdersTabs`'tan gelen e-posta uyarısı yalnız bu sayfada `NoticeBox tone="warning"` olarak kalır, metni: "E-posta bağlı değil. Müşterilere sipariş, kargo ve iptal/iade e-postaları gitmiyor." (koşul aynı: `serverEnv.resendApiKey` yoksa).
- **Sekmeler:** `AdminTabs` + `ORDERS_TABS`. Sayaçlar paralel `count`/`head` sorgularıyla, mağaza filtresi ve `hideTest` uygulanarak; 0 ise sayaç çizilmez. Eski ayrı bekleyen sorgusu "Onay bekliyor" sayacı olur.
- **Filtre satırı:** tek GET formu.
  - Arama kutusu `q` (yer tutucu "Sipariş no, ad, telefon, e-posta…").
  - Ödeme durumu seçimi ve iki tarih alanı (bugünkü filtrelerin aynısı).
  - "Test siparişlerini gizle" onay kutusu (`hideTest=1`).
  - Filtrele düğmesi ve filtre varken "Temizle" linki.
  - Etkin sekme gizli alanla korunur.
- **Arama sorgusu:**
  - `digits`: `.or()` içinde `order_number.eq.N` (varsa) ve `customer_phone.ilike.<toSafeOrValue(toIlikePattern(fragment))>` (varsa).
  - `text`: `customer_name.ilike` ve `customer_email.ilike` aynı kaçışla.
  - `transfer` sekmesi: `.eq("payment_method", BANK_TRANSFER_METHOD).eq("payment_status","unpaid").neq("status","cancelled")`.
  - `hideTest`: `.eq("is_test", false)`.
- **Toplu işlem çubuğu:** bugünkü form yapısı aynen (tümünü seç, "Durumu değiştir" seçimi + Uygula, duruma özel hızlı işlem, `preparing`'de kargo firması/desi seçici ve uyarıları). Yalnız stil `button-classes` ile.
- **Tablo** (sütunlar sırayla):
  - Seçim
  - Sipariş (`#no` detay linki + `TestBadge`)
  - Tarih (`tr-TR`, gün ay saat)
  - Müşteri (ad, altında telefon)
  - Ürünler (mevcut `summarizeOrderItems`)
  - Ödeme (yöntem; kart ödenmemişse mevcut uyarı rozeti; ödeme durumu `StatusPill`)
  - Kargo (mevcut senkron durumu/takip no, "Tekrar gönder" formu aynen)
  - Durum (`StatusPill` + `ORDER_STATUS_BADGE_VARIANT`)
  - Tutar (sağa yaslı, `orderGrandTotal`)
- **Boş durum:** filtre yoksa "Henüz sipariş yok.", varsa "Bu filtreyle sipariş bulunamadı." + Temizle.
- **Sayfalama** aynı (`PAGE_SIZE` 20), linkler `ordersHref` ile.
- **Diğer sayfalar:** `returns` ve `sales-report` sayfalarında yalnız `<OrdersTabs … />` satırı kaldırılır; başka değişiklik yok (Faz 6).

- [ ] **Step 1:** Bileşenleri ve listeyi yaz; `OrdersTabs` kullanımını üç sayfadan kaldır, dosyayı sil.
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation` → temiz.
- [ ] **Step 3:** Commit — `[panel] Admin Faz 2: ortak admin bileşenleri, Siparişler listesi (sekmeler, arama, test gizle)`.

---

### Task 3: Sipariş detayı (A2) — sıradaki adım ve geçmiş

**Files:**
- Create: `components/dashboard/orders/order-next-step.ts`, `components/dashboard/orders/order-timeline.ts`
- Modify: `orders/[orderId]/page.tsx`
- Test: `tests/admin-order-detail.test.ts`

**Interfaces:**
- Consumes: Task 2 bileşenleri; `CARD_PAYMENT_METHOD` (`lib/validation/order`); `BANK_TRANSFER_METHOD` (Task 1); durum etiketleri.
- Produces:
  ```ts
  export type NextStep =
    | { kind: "status"; label: string; toStatus: OrderStatus }
    | { kind: "link"; label: string; href: string; hint: string };
  export function nextOrderStep(o: { status: OrderStatus }, listBase: string): NextStep | null;
  export type PaymentNotice = { kind: "bank-transfer-unpaid" } | { kind: "card-unpaid" } | null;
  export function paymentNotice(o: { status: OrderStatus; payment_method: string | null; payment_status: PaymentStatus }): PaymentNotice;
  export interface AuditRow { id: string; action: string; entity_id: string | null; metadata: Record<string, unknown> | null; created_at: string }
  export interface TimelineEvent { id: string; at: string; title: string; detail: string | null; tone: "neutral" | "success" | "danger" }
  export function buildOrderTimeline(orderId: string, rows: readonly AuditRow[]): TimelineEvent[];
  ```

`nextOrderStep` (etiketler birebir):

| durum | sonuç |
|---|---|
| `pending` | `status` "Siparişi onayla" → `confirmed` |
| `confirmed` | `status` "Hazırlanmaya başla" → `preparing` |
| `preparing` | `link` "Kargoya hazırla" → `${listBase}?status=preparing`, hint "Kargo firması ve desi Siparişler › Hazırlanıyor sekmesinde seçilir." |
| `shipped` | `status` "Teslim edildi olarak işaretle" → `completed` |
| `completed` | `null` |
| `cancelled` | `null` |

`paymentNotice`: iptal siparişte `null`. `payment_method === "Havale-EFT"` ve `unpaid` → `bank-transfer-unpaid`. `payment_method === CARD_PAYMENT_METHOD` ve `unpaid` → `card-unpaid`. Diğer durumlarda `null`.

`buildOrderTimeline`:
- **Alınan kayıtlar:** `entity_id === orderId` olanlar ya da `metadata.orderIds` dizisinde `orderId` geçenler. Kayıt `id`'sine göre tekilleştirilir, yeniden eskiye sıralanır.
- **Başlıklar:**

| action | başlık | ton |
|---|---|---|
| `order.create` | "Sipariş oluşturuldu"; detay `metadata.paymentMethod` | — |
| `order.status_update` | `metadata.fromStatus` varsa "Durum: {from} → {to}", yoksa "Durum: {to}" (`to = metadata.toStatus ?? metadata.status`, etiketle); toplu kayıtta detay "Toplu işlem" | `cancelled` → `danger` |
| `order.payment_status_update` | "Ödeme durumu: {etiket}" (`metadata.paymentStatus ?? metadata.status`) | `paid` → `success` |
| `order.shipment_push` | "Basit Kargo'ya gönderildi"; `failedCount > 0` ise "Basit Kargo'ya gönderilemedi" | hatada `danger` |
| `order.shipment_prepare` | "Kargo barkodu oluşturuldu" | — |
| `order.shipping_info_update` | "Kargo bilgisi güncellendi" | — |
| `order.test_flag` | `isTest` ise "Test olarak işaretlendi", değilse "Test işareti kaldırıldı" | — |
| `order.email_resend` | "E-posta yeniden gönderildi" | — |
| diğer | "İşlem: {action}" | — |

- **Okunamayan etiket** (bozuk metadata): ham değer yazılır, satır gizlenmez.

Detay sayfası düzeni (≥1024px iki sütun, altında tek sütun):
- **Başlık:** "← Siparişler" geri linki, "Sipariş #N", `TestBadge`, durum `StatusPill`, ödeme yöntemi, tarih. Sağda mevcut test işareti düğmesi ve (bugün varsa) etiket indirme linki.
- **Sol sütun:**
  1. "Ürünler" kartı: kalemler, ara toplam, indirim, kargo, kapıda ödeme ücreti, genel toplam — bugünkü hesaplar.
  2. "Ödeme" kartı:
     - Yöntem ve ödeme durumu.
     - `bank-transfer-unpaid`: `tone="warning"` kutu "Havale bekleniyor. Para hesaba geçince 'Ödeme alındı' deyin." ve mevcut ödeme güncelleme işlemini `paymentStatus=paid` ile çağıran "Ödeme alındı" düğmesi.
     - `card-unpaid`: bugünkü uyarı metni.
  3. "Geçmiş" kartı: `buildOrderTimeline`. Kayıtlar iki paralel sorguyla, müşteri filtresiyle (`customer_id`): `entity_id = orderId` ve `metadata` `contains { orderIds: [orderId] }`. Kayıt yoksa "Bu sipariş için kayıt yok."
  4. "E-postalar" kartı: mevcut `order-email-section` aynen.
  5. "Sözleşme ve onaylar": mevcut içerik, kapalı `<details>` olarak.
- **Sağ sütun:**
  1. "Sıradaki adım" kartı:
     - `status` türü: mevcut durum güncelleme işlemi, gizli `status` alanı ve birincil düğme.
     - `link` türü: düğme görünümlü link ve ipucu.
     - `null`: "Bu sipariş için yapılacak adım yok."
     - Altında kapalı `<details>` "Durumu veya ödemeyi elle değiştir": bugünkü iki seçim formu aynen.
  2. "Müşteri" kartı: ad, telefon (`tel:`), e-posta (`mailto:`).
  3. "Teslimat" kartı: adres ve `orders.note` (varsa "Müşteri notu").
  4. "Fatura" kartı: mevcut içerik.
  5. "Kargo" kartı: mevcut Basit Kargo bölümü ve kargo bilgisi formu aynen.

- [ ] **Step 1: Write the failing tests** — `tests/admin-order-detail.test.ts`

```ts
const O = "o-1";
test("sıradaki adım", () => {
  assert.deepEqual(nextOrderStep({ status: "pending" }, "/l"), { kind: "status", label: "Siparişi onayla", toStatus: "confirmed" });
  assert.equal(nextOrderStep({ status: "preparing" }, "/l")?.kind, "link");
  assert.equal((nextOrderStep({ status: "preparing" }, "/l") as { href: string }).href, "/l?status=preparing");
  assert.equal(nextOrderStep({ status: "cancelled" }, "/l"), null);
  assert.equal(nextOrderStep({ status: "completed" }, "/l"), null);
});
test("ödeme uyarısı", () => {
  assert.deepEqual(paymentNotice({ status: "pending", payment_method: "Havale-EFT", payment_status: "unpaid" }), { kind: "bank-transfer-unpaid" });
  assert.equal(paymentNotice({ status: "cancelled", payment_method: "Havale-EFT", payment_status: "unpaid" }), null);
  assert.equal(paymentNotice({ status: "pending", payment_method: "Kapıda Nakit", payment_status: "unpaid" }), null);
});
test("geçmiş: tekil, toplu, fromStatus'suz ve bilinmeyen", () => {
  const rows: AuditRow[] = [
    { id: "a", action: "order.create", entity_id: O, metadata: { paymentMethod: "Havale-EFT" }, created_at: "2026-11-28T10:00:00Z" },
    { id: "b", action: "order.status_update", entity_id: null, metadata: { bulk: true, orderIds: [O, "o-2"], status: "confirmed" }, created_at: "2026-11-28T11:00:00Z" },
    { id: "c", action: "order.status_update", entity_id: null, metadata: { orderIds: [O], fromStatus: "confirmed", toStatus: "preparing" }, created_at: "2026-11-28T12:00:00Z" },
    { id: "d", action: "order.status_update", entity_id: "o-2", metadata: { status: "cancelled" }, created_at: "2026-11-28T13:00:00Z" },
    { id: "e", action: "order.something_new", entity_id: O, metadata: null, created_at: "2026-11-28T14:00:00Z" },
  ];
  const t = buildOrderTimeline(O, rows);
  assert.deepEqual(t.map((e) => e.id), ["e", "c", "b", "a"]);
  assert.equal(t[1].title, "Durum: Onaylandı → Hazırlanıyor");
  assert.equal(t[2].title, "Durum: Onaylandı");
  assert.equal(t[2].detail, "Toplu işlem");
  assert.equal(t[0].title, "İşlem: order.something_new");
});
```

- [ ] **Step 2:** `node --test tests/admin-order-detail.test.ts` → FAIL.
- [ ] **Step 3:** İki saf modülü ve detay sayfasını yaz.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run build`, `npm run check:isolation` → temiz.
- [ ] **Step 5:** Commit — `[panel] Admin Faz 2: sipariş detayı (sıradaki adım, geçmiş, iki sütun)`.

---

### Task 4: Push, rapor, yayın

- [ ] **Step 1:** Rapor:
  - `git diff --stat main..HEAD` ve sahiplik özeti.
  - `check:isolation` sonucu.
  - Review Focus 1'in cevabı: otomatik Basit Kargo gönderimi `is_test` siparişleri atlıyor mu? Dosya ve satır numarasıyla.
  - Detay sayfasında bugün bulunan ve yeni düzende yeri olan her bölümün listesi: test işareti, durum formu, ödeme formu, sözleşmeler, fatura, e-postalar, kargo, etiket.
- [ ] **Step 2:** `panel-admin-faz2` push edilir, önizleme bağlantısı rapora eklenir. Main'e alınmaz.
- [ ] **Step 3:** Kullanıcının **"panele yayınla"** onayıyla main'e ileri sarma. Yayın raporunda panel ve mağaza SHA'sı, Petra'nın `70abaab`'de kaldığı, `check:live`, son 1 saatte runtime hatası. Cowork canlıda yalnız okuyarak doğrular:
  - Sekmeler ve sayaçlar DB ile eşleşiyor.
  - `?q=27`, `?q=Test`, `?q=0500…` ve `hideTest=1` sonuçları doğru.
  - Eski `?status=preparing` bağlantısında hızlı işlem ve kargo seçici görünüyor.
  - #27 detayında geçmiş kayıtları DB'deki denetim kayıtlarıyla eşleşiyor.
  - Hiçbir düğmeye basılmaz.
