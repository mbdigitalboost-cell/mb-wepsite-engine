/**
 * Admin Yenileme Faz 1 — PANEL MENÜSÜNÜN MODELİ (saf; JSX ve ikon
 * kütüphanesi yok, `node --test` ile test edilir).
 *
 * Menü yalnız GÖRÜNÜŞTÜR: bir linkin burada olması ya da olmaması yetki
 * vermez/almaz. Her sayfanın kendi `require*` kontrolü yerindedir.
 *
 * URL'ler değişmedi; değişen, hangi mevcut rotanın hangi başlık altında
 * gösterildiği. Eski menüdeki 16 mağaza linkinin ve 2 sekmenin (İptal &
 * İade, Satış Raporu) her biri ya aşağıda bir `href` olarak ya da Ayarlar
 * merkezinin satırlarında (components/dashboard/settings/settings-hub.ts)
 * durur; tests/admin-nav.test.ts bunu sabitler.
 *
 * Faz 5: Ayarlar'ın alt öğeleri kalktı (merkez sayfa onların yerini aldı).
 * "Logo ve renkler" (`/branding`) menüden kalktı: mağaza tasarımı o renkleri
 * okumuyor; sayfa yerinde durur ve "Mağaza bilgileri" sayfasından açılır.
 */

export type NavIconKey =
  | "home"
  | "orders"
  | "products"
  | "customers"
  | "marketing"
  | "reports"
  | "storefront"
  | "settings"
  | "overview"
  | "agency-customers"
  | "agency-stores"
  | "agency-websites"
  | "agency-users";

export interface NavSub {
  label: string;
  href: string;
}

export interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: NavIconKey;
  /** "bottom": çizgiyle ayrılıp menünün en altına konur (Ayarlar). */
  placement: "main" | "bottom";
  /** Bu ön eklerden biriyle başlayan adreste öğe aktiftir. Boşsa öğe yalnız kendi adresinde (tam eşleşme) aktiftir. */
  matchPrefixes: string[];
  subs: NavSub[];
  badge?: "pendingOrders";
}

export interface StoreScope {
  customerId: string;
  storeId: string;
  /** Mağaza kökü: /dashboard/customers/{customerId}/stores/{storeId} */
  base: string;
}

const STORE_SCOPE = /^\/dashboard\/customers\/([^/]+)\/stores\/([^/]+)(?:\/|$)/;

/** Adres bir mağaza ekranına aitse müşteri/mağaza kimliklerini ve mağaza kökünü döner. */
export function parseStoreScope(pathname: string): StoreScope | null {
  const match = STORE_SCOPE.exec(pathname);
  if (!match) return null;
  const [, customerId, storeId] = match;
  return { customerId, storeId, base: `/dashboard/customers/${customerId}/stores/${storeId}` };
}

/** Mağaza menüsü. Sıra, etiket ve hedefler tasarım dokümanı §5 + Faz 1 planındaki tablodan. */
export function buildStoreNav(base: string): NavItem[] {
  return [
    { key: "home", label: "Ana sayfa", href: base, icon: "home", placement: "main", matchPrefixes: [], subs: [] },
    {
      key: "orders",
      label: "Siparişler",
      href: `${base}/orders`,
      icon: "orders",
      placement: "main",
      matchPrefixes: [`${base}/orders`, `${base}/returns`],
      subs: [
        { label: "İptal ve iade", href: `${base}/returns` },
        { label: "Kargo takibi", href: `${base}/orders?status=shipped` },
      ],
      badge: "pendingOrders",
    },
    {
      key: "products",
      label: "Ürünler",
      href: `${base}/products`,
      icon: "products",
      placement: "main",
      matchPrefixes: [`${base}/products`, `${base}/categories`, `${base}/brands`],
      subs: [
        { label: "Kategoriler", href: `${base}/categories` },
        { label: "Markalar ve modeller", href: `${base}/brands` },
        { label: "Excel ile yükle", href: `${base}/products/import` },
      ],
    },
    // Faz 1 geçişi: Müşteriler bugünkü Aboneler sayfasına gider (indirimler de orada); `buyers` Faz 6'da gelir.
    { key: "customers", label: "Müşteriler", href: `${base}/subscribers`, icon: "customers", placement: "main", matchPrefixes: [`${base}/subscribers`], subs: [] },
    {
      key: "marketing",
      label: "Pazarlama",
      href: `${base}/marketing`,
      icon: "marketing",
      placement: "main",
      matchPrefixes: [`${base}/marketing`, `${base}/tracking`],
      // Faz 6: Pazarlama indirimlere açılır. Kullanıcı geri bildirimi (2026-11-28):
      // Meta/Google kod alanları "Pazarlama" altında bulunamıyordu; alt öğe adıyla söyler.
      subs: [
        { label: "İndirimler", href: `${base}/marketing` },
        { label: "Meta ve Google reklam kodları", href: `${base}/tracking` },
      ],
    },
    { key: "reports", label: "Raporlar", href: `${base}/sales-report`, icon: "reports", placement: "main", matchPrefixes: [`${base}/sales-report`], subs: [] },
    {
      key: "storefront",
      label: "Mağaza vitrini",
      href: `${base}/homepage`,
      icon: "storefront",
      placement: "main",
      matchPrefixes: [`${base}/homepage`, `${base}/navigation`, `${base}/storefront-texts`, `${base}/branding`],
      subs: [
        { label: "Ana sayfa düzeni", href: `${base}/homepage` },
        { label: "Menü", href: `${base}/navigation` },
        { label: "Vitrin metinleri", href: `${base}/storefront-texts` },
        { label: "Logo ve iletişim", href: `${base}/profile` },
      ],
    },
    {
      // Alt öğe yok: Ayarlar merkez sayfası her ayarı durumuyla listeler.
      key: "settings",
      label: "Ayarlar",
      href: `${base}/settings`,
      icon: "settings",
      placement: "bottom",
      matchPrefixes: [`${base}/settings`, `${base}/profile`, `${base}/seller`, `${base}/payment`, `${base}/shipping`, `${base}/legal`],
      subs: [],
    },
  ];
}

/** Mağaza bağlamı dışındaki menü (ajans listeleri, hesap ayarları). */
export function buildAgencyNav(isAdmin: boolean): NavItem[] {
  const settings: NavItem = { key: "settings", label: "Ayarlar", href: "/dashboard/settings", icon: "settings", placement: "bottom", matchPrefixes: ["/dashboard/settings"], subs: [] };
  if (!isAdmin) {
    return [{ key: "overview", label: "Genel Bakış", href: "/dashboard", icon: "overview", placement: "main", matchPrefixes: [], subs: [] }, settings];
  }
  return [
    { key: "overview", label: "Panel", href: "/dashboard", icon: "overview", placement: "main", matchPrefixes: [], subs: [] },
    { key: "agency-customers", label: "Müşteriler", href: "/dashboard/customers", icon: "agency-customers", placement: "main", matchPrefixes: ["/dashboard/customers"], subs: [] },
    { key: "agency-stores", label: "Mağazalar", href: "/dashboard/stores", icon: "agency-stores", placement: "main", matchPrefixes: ["/dashboard/stores"], subs: [] },
    { key: "agency-websites", label: "Web Siteleri", href: "/dashboard/websites", icon: "agency-websites", placement: "main", matchPrefixes: ["/dashboard/websites"], subs: [] },
    { key: "agency-belmonta", label: "Belmont ilanları", href: "/dashboard/belmonta", icon: "agency-websites", placement: "main", matchPrefixes: ["/dashboard/belmonta"], subs: [] },
    { key: "agency-users", label: "Kullanıcılar", href: "/dashboard/users", icon: "agency-users", placement: "main", matchPrefixes: ["/dashboard/users"], subs: [] },
    settings,
  ];
}

/**
 * Faz 2b güncellemesi (kullanıcı, 2026-11-30): Kârdayım ajans menüsünde DEĞİL,
 * üstteki değiştiricide bir "uygulama" olarak durur (Taktikalp/Petra gibi).
 * İçine girince kabuk bu menüyü çizer — mağaza menüsü deseninin aynısı.
 */
export const KARPANEL_BASE = "/dashboard/karpanel";

export function isKarpanelPath(pathname: string): boolean {
  return pathname === KARPANEL_BASE || pathname.startsWith(`${KARPANEL_BASE}/`);
}

export function buildKarpanelNav(): NavItem[] {
  return [
    {
      key: "karpanel-customers",
      label: "Müşteriler",
      href: KARPANEL_BASE,
      icon: "agency-customers",
      placement: "main",
      // Kök, /new ve /[tenantId] burada aktif; requests ve settings kendi (daha uzun) ön ekleriyle kazanır.
      matchPrefixes: [KARPANEL_BASE],
      subs: [],
    },
    {
      key: "karpanel-requests",
      label: "Analiz talepleri",
      href: `${KARPANEL_BASE}/requests`,
      icon: "marketing",
      placement: "main",
      matchPrefixes: [`${KARPANEL_BASE}/requests`],
      subs: [],
    },
    {
      key: "karpanel-settings",
      label: "Ayarlar",
      href: `${KARPANEL_BASE}/settings`,
      icon: "settings",
      placement: "bottom",
      matchPrefixes: [`${KARPANEL_BASE}/settings`],
      subs: [],
    },
  ];
}

function underPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Adrese göre aktif ana menü öğesi. Ön eki olmayan öğe (Ana sayfa, Panel)
 * yalnız tam adresinde aktiftir; diğerlerinde en uzun eşleşen ön ek kazanır.
 */
export function findActiveKey(items: readonly NavItem[], pathname: string): string | null {
  let best: { key: string; length: number } | null = null;
  for (const item of items) {
    if (item.matchPrefixes.length === 0) {
      if (pathname === item.href) return item.key;
      continue;
    }
    for (const prefix of item.matchPrefixes) {
      if (underPrefix(pathname, prefix) && (!best || prefix.length > best.length)) best = { key: item.key, length: prefix.length };
    }
  }
  return best?.key ?? null;
}

/**
 * Alt menü öğesi aktif mi? Yol eşleşmeli; öğenin adresinde filtre
 * parametresi varsa (ör. `?status=shipped`) o parametreler de adreste
 * aynı değerle bulunmalıdır. `search`, "?a=b" ya da "a=b" biçiminde olabilir.
 */
export function isSubActive(sub: NavSub, pathname: string, search: string): boolean {
  const [path, query = ""] = sub.href.split("?");
  if (!query) return underPrefix(pathname, path);
  if (pathname !== path) return false;
  const current = new URLSearchParams(search);
  for (const [name, value] of new URLSearchParams(query)) {
    if (current.get(name) !== value) return false;
  }
  return true;
}
