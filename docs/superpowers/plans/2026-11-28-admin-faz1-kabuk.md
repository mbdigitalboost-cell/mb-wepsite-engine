# [panel] Admin Yenileme Faz 1 — Kabuk, Menü ve Müşteri Değiştirici Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Her `/dashboard` sayfasını yeni "Yön A" kabuğunda açmak: koyu üst çubuk (müşteri değiştirici, arama, mağazayı gör, kullanıcı menüsü), iş diline göre gruplanmış sol menü, mobil çekmece. Sayfaların içi bu fazda değişmez.

**Architecture:** Kabuk `app/dashboard/layout.tsx`'te kalır ve oturum başına bir kez sunucuda yüklenen bir "kabuk verisi" alır: kullanıcının erişebildiği mağazalar/siteler, her mağazanın adı, rengi, sitesi ve bekleyen sipariş sayısı. Hangi mağazada olunduğunu kabuk **istemcide adresten** (`usePathname`) çıkarır ve bu listeden seçer. Böylece mağaza değiştirince ad, renk ve rozet anında doğru olur, dosya taşımaya ya da route group'a gerek kalmaz. Menü ve değiştiricinin bütün kararları JSX'siz saf modüllerdedir ve `node --test` ile test edilir.

**Tech Stack:** Next.js 16.3 (App Router, RSC), React 19.2, Tailwind 4, `lucide-react`, Supabase (`createSupabaseServerClient`, kullanıcı oturumlu, RLS), `next/font/local`, testler `node --test` (saf TS, `.ts` uzantılı import).

**Spec:** `claude/ADMIN_PANEL_YENILEME_TASARIM.md` v2, onaylı. Repoda kopyası: `docs/superpowers/specs/2026-11-28-admin-panel-yenileme-design.md`. Görsel referans: Cowork tasarım tuvali "Admin Panel Yenileme — Tasarım Yönleri" (A1–A10, `Menu.dc.html`, `Ust.dc.html`).

## Global Constraints

- Dal: `main`'den `panel-admin-faz1`. Her commit `[panel]` ile başlar; yalnız panel (`app/dashboard/**`, `components/dashboard/**`) ve ortak dosyalara dokunur. Push'tan önce `npm run check:isolation`, `npm test`, `npm run lint`, `npm run build`.
- **URL'ler değişmez.** Bu fazda yeni sayfa yok, migration yok, yetki kontrolü değişmez. Her sayfanın `require*` çağrısı yerinde kalır. `StoreScopeLayout`'taki `requireStoreAccess` kalır.
- Kabuk verisi **kullanıcı oturumlu** Supabase istemcisiyle okunur (RLS). Service-role kullanılmaz.
- Paylaşılan motorda marka adı, domain ya da marka rengi sabit yazılmaz. Rengi olmayan mağaza için nötr `#52525b` kullanılır. Spec "#D95F00" diyordu; o renk Taktikalp'in rengi olduğu için ortak kodda kullanılmaz.
- Font: Inter (latin + latin-ext, 400/500/600/700), `next/font/local`, dosyalar `app/dashboard/_fonts/` altında (panel sahipli), OFL lisans metniyle. Dış istek yok, `next/font/google` yasak.
- Renk ve ölçü değerleri spec §7 tablosundan birebir: `--admin-bg #f6f6f7`, `--admin-surface #ffffff`, `--admin-border #e5e7eb`, `--admin-border-soft #f3f4f6`, `--admin-text #1f2937`, `--admin-muted #6b7280`, `--admin-topbar #1f2023`, `--admin-nav #ebebec`; kart radius 12px, buton/girdi 8px; üst çubuk 60px; sol menü 236px.
- Erişilebilirlik: dokunma hedefi ≥40px, kontrast ≥4.5:1, aktif menü `aria-current="page"`, menü ve çekmece klavyeyle gezilebilir, çekmece Escape ile kapanır.
- Uydurma metin yok: kabukta sayı yalnız gerçek bekleyen sipariş sayısıdır (0 ise rozet çizilmez).
- Yayın kullanıcının **"panele yayınla"** onayıyla. Raporda Petra (`70abaab`) ve Taktikalp production SHA'sı ile `check:live` sonucu yer alır.

## Review Focus

1. **Mağaza değiştirince eski mağaza kalması.** İstemci gezinmesinde kök layout yeniden çalışmaz. Ad, renk ve rozet adresten seçilmeli, sunucudan "şu anki mağaza" diye gelmemeli. Task 2'de `findCurrentEntry` testi bunu sabitler.
2. **Mağaza kullanıcısının başka müşteriyi görmesi.** RLS'e ek olarak model de üyeliğe göre süzer: store_admin'e Petra satırı verilse bile listede çıkmaz. Task 2 testi.
3. **Yayın sitesi olmayan mağaza.** Petra müşterisinin altındaki boş `petra-muhendislik` mağazasının registry'de sitesi yok. Değiştiricide gösterilmez; admin o mağazanın adresindeyse "yayın sitesi yok" etiketiyle görünür. Task 2 testi.
4. **Listede olmayan mağaza adresi.** Bayat liste ya da yeni açılmış mağaza olabilir. Kabuk çökmeden "Mağaza" diye nötr gösterir, menü yine o mağazanın linklerini kurar. Task 1 ve Task 2 testleri.
5. **Eski menüden bir ekranın kaybolması.** Bugünkü 16 mağaza linkinin ve 2 sekmenin (İptal & İade, Satış Raporu) her biri yeni menüde bir `href` olarak bulunmalı. Task 1 testi.

Bilinçli kabul: bekleyen sipariş rozeti kök layout'ta oturum yüklemesinde ve her sunucu işleminden (`revalidatePath`) sonra tazelenir; sadece sayfa gezinmesinde tazelenmez. Siparişler sayfasının kendisi her zaman taze.

---

## File Structure

| Dosya | Sorumluluk |
|---|---|
| `components/dashboard/shell/nav-model.ts` (yeni) | Saf: adres → mağaza kapsamı, mağaza menüsü, ajans menüsü, aktif öğe |
| `components/dashboard/shell/switcher-model.ts` (yeni) | Saf: kabuk verisinden değiştirici satırları, adrese göre şu anki satır |
| `components/dashboard/shell/load-shell-data.ts` (yeni, `server-only`) | Mağaza/site listesi, renk, site adresi, bekleyen sayılar — tek yerde, RLS'li |
| `components/dashboard/shell/admin-shell.tsx` (yeni, server) | Kabuğun iskeleti: üst çubuk + sol menü + içerik alanı |
| `components/dashboard/shell/top-bar.tsx`, `store-switcher.tsx`, `side-nav.tsx`, `mobile-drawer.tsx`, `user-menu.tsx`, `nav-icons.tsx` (yeni, client) | Görsel parçalar; kararları modellerden alır |
| `app/dashboard/admin-theme.css` (yeni) | `.admin-root` altında `--admin-*` değişkenleri |
| `app/dashboard/_fonts/admin-fonts.ts` + `inter-*.woff2` + `OFL-Inter.txt` (yeni) | Inter, yalnız panel |
| `app/dashboard/layout.tsx` (değişir) | Oturum/MFA aynen; `DashboardShell` yerine `AdminShell` + kabuk verisi + font/tema sarmalayıcı |
| `app/dashboard/customers/[customerId]/stores/[storeId]/layout.tsx` (değişir) | Turuncu şerit kalkar, `requireStoreAccess` kalır, negatif margin'ler gider |
| `components/layout/dashboard-shell.tsx`, `components/navigation/dashboard-nav.tsx` (silinir) | Başka yerden import edilmiyorsa (grep ile teyit) |
| `tests/admin-nav.test.ts`, `tests/admin-switcher.test.ts` (yeni) | Saf modellerin testleri |
| `docs/superpowers/specs/2026-11-28-admin-panel-yenileme-design.md`, `docs/superpowers/plans/2026-11-28-admin-faz1-kabuk.md` | Cowork repoya koydu; ilk commit'e eklenir |

Spec'teki "ortak bileşenler" (AdminCard, AdminTabs, StatusPill…) bu fazda yazılmaz. İlk kullanıldıkları fazda (Faz 2) yazılırlar. Kullanılmayan bileşen yazmamak için verilmiş bir karar; spec'ten bilinçli sapma.

---

### Task 1: Menü modeli (saf)

**Files:**
- Create: `components/dashboard/shell/nav-model.ts`
- Test: `tests/admin-nav.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type NavIconKey = "home" | "orders" | "products" | "customers" | "marketing" | "reports" | "storefront" | "settings" | "overview" | "agency-customers" | "agency-stores" | "agency-websites" | "agency-users";
  export interface NavSub { label: string; href: string }
  export interface NavItem { key: string; label: string; href: string; icon: NavIconKey; placement: "main" | "bottom"; matchPrefixes: string[]; subs: NavSub[]; badge?: "pendingOrders" }
  export interface StoreScope { customerId: string; storeId: string; base: string }
  export function parseStoreScope(pathname: string): StoreScope | null;
  export function buildStoreNav(base: string): NavItem[];
  export function buildAgencyNav(isAdmin: boolean): NavItem[];
  export function findActiveKey(items: readonly NavItem[], pathname: string): string | null;
  ```

Mağaza menüsü (`B = base`). Sıra, etiket ve hedef birebir böyle. Ayarlar'ın alt menüsü Faz 5'te merkez sayfa gelince kalkar.

| key | label | href | alt menü (label → href) | matchPrefixes |
|---|---|---|---|---|
| `home` | Ana sayfa | `B` | — | (yalnız tam eşleşme) |
| `orders` | Siparişler (badge `pendingOrders`) | `B/orders` | İptal ve iade → `B/returns`; Kargo takibi → `B/orders?status=shipped` | `B/orders`, `B/returns` |
| `products` | Ürünler | `B/products` | Kategoriler → `B/categories`; Markalar ve modeller → `B/brands`; Excel ile yükle → `B/products/import` | `B/products`, `B/categories`, `B/brands` |
| `customers` | Müşteriler | `B/subscribers` | — | `B/subscribers` |
| `marketing` | Pazarlama | `B/tracking` | Takip ve reklam → `B/tracking` | `B/tracking` |
| `reports` | Raporlar | `B/sales-report` | — | `B/sales-report` |
| `storefront` | Mağaza vitrini | `B/homepage` | Ana sayfa düzeni → `B/homepage`; Menü → `B/navigation`; Logo ve renkler → `B/branding` | `B/homepage`, `B/navigation`, `B/branding` |
| `settings` (placement `bottom`) | Ayarlar | `B/settings` | Mağaza bilgileri → `B/profile`; İşletme bilgileri → `B/seller`; Ödeme → `B/payment`; Kargo → `B/shipping`; Yasal metinler → `B/legal`; Genel ayarlar → `B/settings` | `B/settings`, `B/profile`, `B/seller`, `B/payment`, `B/shipping`, `B/legal` |

Faz 1 geçiş notu: Müşteriler bugünkü Aboneler sayfasına gider (`buyers` Faz 6'da gelir). Pazarlama'nın "İndirimler" alt öğesi Faz 6'da eklenir; bugün indirimler Aboneler sayfasında, Müşteriler'den ulaşılır.

Ajans menüsü: `isAdmin` → Panel `/dashboard` (`overview`), Müşteriler `/dashboard/customers`, Mağazalar `/dashboard/stores`, Web Siteleri `/dashboard/websites`, Kullanıcılar `/dashboard/users`; bottom: Ayarlar `/dashboard/settings`. Admin değilse: Genel Bakış `/dashboard`; bottom: Ayarlar `/dashboard/settings`. `/dashboard` yalnız tam eşleşir.

- [ ] **Step 1: Write the failing tests** — `tests/admin-nav.test.ts`

```ts
const B = "/dashboard/customers/c1/stores/s1";
test("parseStoreScope: mağaza adresi ve alt sayfaları", () => {
  assert.deepEqual(parseStoreScope(`${B}/orders/abc`), { customerId: "c1", storeId: "s1", base: B });
  assert.equal(parseStoreScope("/dashboard/customers/c1"), null);
  assert.equal(parseStoreScope("/dashboard/customers/c1/stores"), null);
});
test("eski menüdeki her ekran yeni menüde var", () => {
  const OLD = ["", "/orders", "/returns", "/sales-report", "/products", "/categories", "/brands", "/profile", "/settings", "/navigation", "/homepage", "/branding", "/subscribers", "/shipping", "/payment", "/legal", "/seller", "/tracking"];
  const hrefs = buildStoreNav(B).flatMap((i) => [i.href, ...i.subs.map((s) => s.href)]).map((h) => h.split("?")[0]);
  for (const p of OLD) assert.ok(hrefs.includes(B + p), `eksik: ${p || "(ana sayfa)"}`);
});
test("menü sırası ve Ayarlar en altta", () => {
  const nav = buildStoreNav(B);
  assert.deepEqual(nav.map((i) => i.key), ["home", "orders", "products", "customers", "marketing", "reports", "storefront", "settings"]);
  assert.equal(nav.at(-1)!.placement, "bottom");
  assert.equal(nav.find((i) => i.key === "orders")!.badge, "pendingOrders");
});
test("findActiveKey", () => {
  const nav = buildStoreNav(B);
  assert.equal(findActiveKey(nav, B), "home");
  assert.equal(findActiveKey(nav, `${B}/orders/xyz`), "orders");
  assert.equal(findActiveKey(nav, `${B}/returns`), "orders");
  assert.equal(findActiveKey(nav, `${B}/products/import`), "products");
  assert.equal(findActiveKey(nav, `${B}/payment`), "settings");
  assert.equal(findActiveKey(nav, `${B}/unknown`), null);
});
test("ajans menüsü: admin ve mağaza kullanıcısı", () => {
  assert.deepEqual(buildAgencyNav(true).map((i) => i.href), ["/dashboard", "/dashboard/customers", "/dashboard/stores", "/dashboard/websites", "/dashboard/users", "/dashboard/settings"]);
  assert.deepEqual(buildAgencyNav(false).map((i) => i.href), ["/dashboard", "/dashboard/settings"]);
  assert.equal(findActiveKey(buildAgencyNav(true), "/dashboard/customers/c1"), "agency-customers");
});
```

- [ ] **Step 2:** `node --test tests/admin-nav.test.ts` → FAIL (modül yok).
- [ ] **Step 3:** `nav-model.ts`'i yaz. `findActiveKey`: `href === B` ya da `/dashboard` olan öğe yalnız tam eşleşir, diğerleri `matchPrefixes`'ten en uzun ön ek kazanır. JSX ya da `lucide-react` importu yok.
- [ ] **Step 4:** `node --test tests/admin-nav.test.ts` → PASS; `npm test` tamamı PASS.
- [ ] **Step 5:** Commit — `[panel] Admin Faz 1: menü modeli + testler` (ilk commit'e Cowork'ün koyduğu iki `docs/superpowers/**` dosyası da eklenir).

---

### Task 2: Değiştirici modeli + kabuk verisi

**Files:**
- Create: `components/dashboard/shell/switcher-model.ts`, `components/dashboard/shell/load-shell-data.ts`
- Test: `tests/admin-switcher.test.ts`

**Interfaces:**
- Consumes: `parseStoreScope` (Task 1); `Membership`, `getCurrentMemberships` (`lib/auth/get-memberships.ts`); `isAdminRole`, `isStoreRole` (`lib/auth/roles.ts`); `findStoreSiteBySlug` (`lib/sites/registry.ts`).
- Produces:
  ```ts
  export const NEUTRAL_STORE_COLOR = "#52525b";
  export interface ShellStore { storeId: string; customerId: string; customerName: string; storeName: string; siteUrl: string | null; color: string | null; pendingCount: number }
  export interface ShellWebsite { customerId: string; customerName: string; domain: string | null }
  export interface ShellData { isAdmin: boolean; userEmail: string | null; stores: ShellStore[]; websites: ShellWebsite[] }
  export type SwitcherEntry =
    | { kind: "store"; key: string; storeId: string; customerId: string; label: string; sublabel: string; href: string; color: string; siteUrl: string | null; pendingCount: number }
    | { kind: "site"; key: string; customerId: string; label: string; sublabel: string; href: string; color: string };
  export function buildSwitcherEntries(data: Pick<ShellData, "stores" | "websites">, opts: { allowedCustomerIds: readonly string[] | "all"; currentStoreId: string | null }): SwitcherEntry[];
  export function findCurrentEntry(entries: readonly SwitcherEntry[], pathname: string): SwitcherEntry | null;
  // load-shell-data.ts (server-only)
  export async function loadShellData(memberships: readonly Membership[], userEmail: string | null): Promise<ShellData>;
  ```

Kurallar:
- Mağaza satırı: `label` = mağaza adı, `sublabel` = site domaini (`www.` atılmış) ya da "yayın sitesi yok", `href` = mağaza kökü.
- Site satırı: `label` = müşteri adı, `sublabel` = "Kurumsal site" + domain varsa " · domain", `href` = `/dashboard/customers/{id}`.
- `allowedCustomerIds` dışındaki her satır atılır.
- Sitesi (`siteUrl`) olmayan mağaza yalnız `currentStoreId` ise listelenir.
- Sıra: önce mağazalar, sonra siteler, her grup ada göre `localeCompare(…, "tr")`.
- `color` yoksa `NEUTRAL_STORE_COLOR`.

`loadShellData`:
- `createSupabaseServerClient()` ile `stores (id, customer_id, name, slug)`, `customers (id, name)`, `websites (customer_id, domain)`, `store_branding (store_id, accent_color, primary_color)` ve `orders (store_id)` okunur. `orders` için `status = 'pending'` ve `store_id in (görülen mağazalar)`.
- Renk `accent_color ?? primary_color`. Site adresi `findStoreSiteBySlug(slug)?.canonicalOrigin`. Bekleyen sayı JS'te sayılır.
- Sorgular `Promise.all` ile paralel çalışır. Hata olursa ilgili kısım boş liste döner ve `console.error` yazılır; panel açılmaya devam eder (fail-closed: görünmez, yetki vermez).
- `allowedCustomerIds`: admin → `"all"`; değilse `storeMemberCustomerIds(memberships)` (`lib/auth/dashboard-home.ts`).

- [ ] **Step 1: Write the failing tests** — `tests/admin-switcher.test.ts`

```ts
const T: ShellStore = { storeId: "s-t", customerId: "c-t", customerName: "Müşteri T", storeName: "Mağaza T", siteUrl: "https://www.example-t.test", color: "#123456", pendingCount: 3 };
const EMPTY: ShellStore = { storeId: "s-e", customerId: "c-p", customerName: "Müşteri P", storeName: "Boş mağaza", siteUrl: null, color: null, pendingCount: 0 };
const P: ShellWebsite = { customerId: "c-p", customerName: "Müşteri P", domain: "www.example-p.test" };

test("admin: mağaza + site, sitesiz mağaza gizli", () => {
  const e = buildSwitcherEntries({ stores: [T, EMPTY], websites: [P] }, { allowedCustomerIds: "all", currentStoreId: null });
  assert.deepEqual(e.map((x) => x.key), ["store:s-t", "site:c-p"]);
  assert.equal(e[0].href, "/dashboard/customers/c-t/stores/s-t");
  assert.equal(e[0].sublabel, "example-t.test");
  assert.equal(e[1].href, "/dashboard/customers/c-p");
});
test("sitesiz mağaza, içindeyken görünür ve nötr renkli", () => {
  const e = buildSwitcherEntries({ stores: [EMPTY], websites: [] }, { allowedCustomerIds: "all", currentStoreId: "s-e" });
  assert.equal(e[0].sublabel, "yayın sitesi yok");
  assert.equal(e[0].color, NEUTRAL_STORE_COLOR);
});
test("mağaza kullanıcısı başka müşteriyi görmez (veri gelse bile)", () => {
  const e = buildSwitcherEntries({ stores: [T, EMPTY], websites: [P] }, { allowedCustomerIds: ["c-t"], currentStoreId: null });
  assert.deepEqual(e.map((x) => x.key), ["store:s-t"]);
});
test("findCurrentEntry adresten seçer; listede yoksa null", () => {
  const e = buildSwitcherEntries({ stores: [T], websites: [P] }, { allowedCustomerIds: "all", currentStoreId: null });
  assert.equal(findCurrentEntry(e, "/dashboard/customers/c-t/stores/s-t/orders")?.key, "store:s-t");
  assert.equal(findCurrentEntry(e, "/dashboard/customers/c-p/seo")?.key, "site:c-p");
  assert.equal(findCurrentEntry(e, "/dashboard/customers/c-x/stores/s-x"), null);
  assert.equal(findCurrentEntry(e, "/dashboard/users"), null);
});
```

- [ ] **Step 2:** `node --test tests/admin-switcher.test.ts` → FAIL.
- [ ] **Step 3:** `switcher-model.ts` (saf) ve `load-shell-data.ts` (`import "server-only"`) yazılır.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit — `[panel] Admin Faz 1: değiştirici modeli + kabuk verisi`.

---

### Task 3: Yeni kabuk, tema ve font; eski kabuğu kaldır

**Files:**
- Create: `app/dashboard/admin-theme.css`, `app/dashboard/_fonts/admin-fonts.ts`, `app/dashboard/_fonts/inter-latin.woff2`, `app/dashboard/_fonts/inter-latin-ext.woff2`, `app/dashboard/_fonts/OFL-Inter.txt`, `components/dashboard/shell/{admin-shell,top-bar,store-switcher,side-nav,mobile-drawer,user-menu,nav-icons}.tsx`
- Modify: `app/dashboard/layout.tsx`, `app/dashboard/customers/[customerId]/stores/[storeId]/layout.tsx`
- Delete: `components/layout/dashboard-shell.tsx`, `components/navigation/dashboard-nav.tsx` (önce `grep -r "dashboard-shell\|dashboard-nav" app components lib` boş dönmeli)

**Interfaces:**
- Consumes: Task 1 ve Task 2'nin bütün dışa aktarımları; `signOutAction` (`lib/auth/sign-out-action.ts`).
- Produces: `export function AdminShell(props: { data: ShellData; children: React.ReactNode }): JSX.Element` (server) ve `export const adminFontClassName: string` (`admin-fonts.ts`).

Davranış (görsel referans: tuvaldeki `Ust.dc.html`, `Menu.dc.html`, A1 ve A10):
- **Layout:** `layout.tsx`'teki oturum/MFA/`must_change_password` kontrolleri birebir kalır. Sonra `loadShellData(memberships, user.email)` çağrılır ve `<div className={`admin-root ${adminFontClassName}`}><AdminShell data={…}>{children}</AdminShell></div>` döner. `admin-theme.css` burada import edilir; sayfa zemini `--admin-bg`.
- **Inter:** `localFont` ile latin ve latin-ext iki dosya (variable, `weight: "400 700"`), `display: "swap"`, Arial yedekli. Yükleme deseni `lib/fonts/store-fonts.ts` ile aynı. Dosyalar rsms/inter ya da Google Fonts'un OFL dağıtımından alınır; lisans metni birebir.
- **Üst çubuk** (`top-bar.tsx`, client):
  - Değiştirici düğmesi: renk karesi, `findCurrentEntry` etiketi, yoksa mağaza kapsamında "Mağaza", ajans alanında "MB Digital Boost".
  - Arama: yalnız mağaza kapsamında görünür. Yer tutucu "Ürün ara…". Enter ile `B/products?q=<terim>` adresine gider.
  - Sağda "Mağazayı gör ↗": yalnız şu anki satırın `siteUrl`'ü varsa, `target="_blank" rel="noreferrer"`.
  - Baş harfli kullanıcı düğmesi.
- **Değiştirici** (`store-switcher.tsx`): açılır liste, en üstte arama kutusu (5'ten az satırda gizli), sonra satırlar. Seçili satırda ✓. Platform admine ayrıca "Yeni müşteri ekle" (`/dashboard/customers/new`) ve "Ajans görünümü" (`/dashboard`). Mağaza kullanıcısının tek satırı varsa düğme açılır değildir, sadece ad. Escape ve dışarı tıklama kapatır; `aria-expanded`, `aria-haspopup="listbox"`.
- **Sol menü** (`side-nav.tsx`, client):
  - Kapsam `parseStoreScope(pathname)` ile belirlenir; varsa `buildStoreNav(scope.base)`, yoksa `buildAgencyNav(isAdmin)`.
  - Aktif öğe `findActiveKey`'den: beyaz zemin, kalın yazı, `aria-current="page"`.
  - Alt menü yalnız aktif öğenin altında açılır.
  - Rozet: mağaza kapsamında şu anki satırın `pendingCount`'u > 0 ise.
  - `placement: "bottom"` öğeleri çizgiyle ayrılıp en alta konur.
  - İkonlar `nav-icons.tsx`'te `NavIconKey → lucide` eşlemesiyle.
- **Mobil (<768px):** sol menü gizlenir, üst çubukta menü düğmesi `mobile-drawer.tsx`'i açar. Çekmece adres değişince ve Escape'te kapanır, açılınca odağı ilk linke alır.
- **Kullanıcı menüsü** (`user-menu.tsx`): e-posta, rol etiketi (Admin / Mağaza kullanıcısı), "Hesap ve güvenlik" → `/dashboard/settings`, "Çıkış yap" (`signOutAction` formu).
- **StoreScopeLayout:** turuncu `role="note"` şeridi ve `customers`/`stores` ad sorgusu silinir. `requireStoreAccess(storeId, customerId)` kalır; layout yalnız `children` döner. Domain bilgisi artık değiştiricide.
- Sayfa içleri ve `CustomerCmsNav` değişmez.

- [ ] **Step 1:** Yukarıdaki dosyaları yaz, layout'ları değiştir, eski iki dosyayı grep teyidinden sonra sil.
- [ ] **Step 2:** `npm run lint` → hata yok. `npm test` → PASS. `npm run check:isolation` → temiz. `npm run build` → başarılı, `next/font/google` yok.
- [ ] **Step 3:** Yerelde `npm run dev` ile gerçek admin oturumunda kontrol listesi (sonuçları raporla):
  - (a) `/dashboard` ajans menüsü açılıyor.
  - (b) Taktikalp mağazası: menüdeki her öğe ve alt öğe tıklanınca 200 ve aktif öğe doğru (Task 1 tablosunun 8 satırı ve tüm alt öğeleri).
  - (c) Rozet bekleyen sipariş sayısına eşit (Cowork DB'den teyit edecek).
  - (d) Değiştiriciden Taktikalp → Petra (CMS sayfası açılıyor) → Taktikalp, ad ve renk sayfa yenilemeden doğru.
  - (e) "Mağazayı gör" `www.t46store.com`'a gidiyor.
  - (f) Arama "kılıf" → ürün listesi süzülü.
  - (g) 390px genişlikte çekmece açılıp kapanıyor, Escape çalışıyor.
  - (h) Çıkış çalışıyor.
  - (i) Mümkünse `store_admin` test oturumunda değiştiricide yalnız Taktikalp var ve açılır değil.
- [ ] **Step 4:** Commit — `[panel] Admin Faz 1: yeni kabuk (üst çubuk, menü, değiştirici, mobil çekmece), Inter, tema; turuncu şerit kalktı`.

---

### Task 4: Push, önizleme ve rapor

- [ ] **Step 1:** `git diff --stat main..HEAD`, sahiplik özeti, `npm run check:isolation` çıktısı ve Task 3 Step 3 sonuçlarını içeren rapor. Sonra `panel-admin-faz1` push edilir (main'e değil).
- [ ] **Step 2:** Panel önizlemesi READY olunca bağlantıyı rapora ekle. Önizlemede giriş yapılamazsa yaz; kullanıcı "canlıda bakarız" diyebilir.
- [ ] **Step 3:** Kullanıcının **"panele yayınla"** onayıyla `main`'e alınır. Yayın sonrası rapor: panel ve mağaza production SHA'sı, Petra'nın hâlâ `70abaab` olduğu, `npm run check:live`, son 1 saatte runtime hatası. Cowork bağımsız doğrulamayı yapar: Vercel SHA, DB'de bekleyen sayı, canlı sayfa süreleri (dub1 öncesi değerlerle: siparişler ~0,5 sn, ürünler ~0,8 sn).
