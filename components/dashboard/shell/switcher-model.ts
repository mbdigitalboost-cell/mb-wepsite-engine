import { isKarpanelPath, KARPANEL_BASE, parseStoreScope } from "./nav-model.ts";

/**
 * Admin Yenileme Faz 1 — MÜŞTERİ/MAĞAZA DEĞİŞTİRİCİNİN MODELİ (saf).
 *
 * Kabuk verisi (ShellData) oturum başına sunucuda bir kez yüklenir; "şu an
 * hangi mağazadayım" ise İSTEMCİDE adresten seçilir (findCurrentEntry).
 * Böylece mağaza değiştirince ad, renk ve rozet, kök layout yeniden
 * çalışmadığı hâlde, anında doğru olur.
 *
 * Güvenlik: bu model yetki VERMEZ. Liste RLS ile okunur, sunucuda
 * üyeliğe göre süzülür ve burada bir kez daha süzülür (allowedCustomerIds);
 * her sayfanın kendi `require*` kontrolü ayrıca yerindedir.
 */

/** Rengi olmayan mağaza/site için nötr renk. Ortak kodda hiçbir mağazanın rengi sabit yazılmaz. */
export const NEUTRAL_STORE_COLOR = "#52525b";

export interface ShellStore {
  storeId: string;
  customerId: string;
  customerName: string;
  storeName: string;
  /** Mağazanın yayın sitesi (site kaydından); yayın sitesi yoksa null. */
  siteUrl: string | null;
  /** Mağazanın kendi rengi (marka ayarından); yoksa null. */
  color: string | null;
  /** Durumu "pending" olan sipariş sayısı (test siparişleri dahil). */
  pendingCount: number;
}

export interface ShellWebsite {
  customerId: string;
  customerName: string;
  domain: string | null;
}

export interface ShellData {
  isAdmin: boolean;
  userEmail: string | null;
  /** Kullanıcının görebileceği müşteriler: platform admin için "all". */
  allowedCustomerIds: string[] | "all";
  stores: ShellStore[];
  websites: ShellWebsite[];
}

export type SwitcherEntry =
  | {
      kind: "store";
      key: string;
      storeId: string;
      customerId: string;
      label: string;
      sublabel: string;
      href: string;
      color: string;
      siteUrl: string | null;
      pendingCount: number;
    }
  | { kind: "site"; key: string; customerId: string; label: string; sublabel: string; href: string; color: string }
  /** Ajansın kendi SaaS uygulaması (bugün: KârPanel). Yalnız platform admin görür. */
  | { kind: "app"; key: string; label: string; sublabel: string; href: string; color: string };

/** KârPanel'in değiştirici satırı — altın marka rengi app/sites/karpanel tasarımından. */
const KARPANEL_ENTRY: SwitcherEntry = {
  kind: "app",
  key: "app:karpanel",
  label: "KârPanel",
  sublabel: "Kâr takip uygulaması · karpanel-app.vercel.app",
  href: KARPANEL_BASE,
  color: "#b98d3e",
};

function hostOf(value: string): string {
  return value
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .replace(/^www\./i, "");
}

const byLabel = (a: SwitcherEntry, b: SwitcherEntry) => a.label.localeCompare(b.label, "tr");

/**
 * Değiştirici satırları: önce mağazalar, sonra kurumsal siteler; her grup ada göre.
 * - `allowedCustomerIds` dışındaki her satır atılır (veri gelmiş olsa bile).
 * - Yayın sitesi olmayan mağaza yalnız şu an içindeyken (`currentStoreId`) listelenir.
 */
export function buildSwitcherEntries(
  data: Pick<ShellData, "stores" | "websites">,
  opts: { allowedCustomerIds: readonly string[] | "all"; currentStoreId: string | null },
): SwitcherEntry[] {
  const allowed = (customerId: string) => opts.allowedCustomerIds === "all" || opts.allowedCustomerIds.includes(customerId);

  const stores: SwitcherEntry[] = data.stores
    .filter((store) => allowed(store.customerId))
    .filter((store) => store.siteUrl !== null || store.storeId === opts.currentStoreId)
    .map((store) => ({
      kind: "store",
      key: `store:${store.storeId}`,
      storeId: store.storeId,
      customerId: store.customerId,
      label: store.storeName,
      sublabel: store.siteUrl ? hostOf(store.siteUrl) : "yayın sitesi yok",
      href: `/dashboard/customers/${store.customerId}/stores/${store.storeId}`,
      color: store.color ?? NEUTRAL_STORE_COLOR,
      siteUrl: store.siteUrl,
      pendingCount: store.pendingCount,
    }));

  const seenSiteCustomers = new Set<string>();
  const sites: SwitcherEntry[] = [];
  for (const website of data.websites) {
    if (!allowed(website.customerId) || seenSiteCustomers.has(website.customerId)) continue;
    seenSiteCustomers.add(website.customerId);
    const domain = website.domain ? hostOf(website.domain) : "";
    sites.push({
      kind: "site",
      key: `site:${website.customerId}`,
      customerId: website.customerId,
      label: website.customerName,
      sublabel: domain ? `Kurumsal site · ${domain}` : "Kurumsal site",
      href: `/dashboard/customers/${website.customerId}`,
      color: NEUTRAL_STORE_COLOR,
    });
  }

  // Uygulamalar en altta: yalnız platform admin ("all") görür — mağaza
  // kullanıcısının listesine ajansın SaaS'ı hiç gönderilmez.
  const apps: SwitcherEntry[] = opts.allowedCustomerIds === "all" ? [KARPANEL_ENTRY] : [];

  return [...stores.sort(byLabel), ...sites.sort(byLabel), ...apps];
}

const CUSTOMER_SCOPE = /^\/dashboard\/customers\/([^/]+)(?:\/|$)/;

/**
 * Adrese göre "şu anki" satır. Mağaza ekranındaysa o mağazanın satırı
 * (listede yoksa null — kabuk nötr bir etiketle çizer, çökmez); bir
 * müşterinin diğer ekranlarındaysa (CMS) o müşterinin site satırı.
 */
export function findCurrentEntry(entries: readonly SwitcherEntry[], pathname: string): SwitcherEntry | null {
  if (isKarpanelPath(pathname)) return entries.find((entry) => entry.kind === "app" && entry.key === "app:karpanel") ?? null;
  const scope = parseStoreScope(pathname);
  if (scope) return entries.find((entry) => entry.kind === "store" && entry.storeId === scope.storeId) ?? null;
  const customerId = CUSTOMER_SCOPE.exec(pathname)?.[1];
  if (!customerId || customerId === "new") return null;
  return entries.find((entry) => entry.kind === "site" && entry.customerId === customerId) ?? null;
}
