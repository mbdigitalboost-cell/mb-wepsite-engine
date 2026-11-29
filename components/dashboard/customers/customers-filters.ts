/**
 * Admin Yenileme Faz 6 — MÜŞTERİLER SAYFASININ SEKMELERİ (saf).
 * Eski `?indirim=suresi-dolmus` bağlantıları "Süresi dolmuş indirimi olanlar" sekmesine gider.
 */

export type CustomersTabKey = "all" | "registered" | "guest" | "consent" | "expired-discount";

export const CUSTOMERS_TABS: readonly { key: CustomersTabKey; label: string }[] = [
  { key: "all", label: "Tümü" },
  { key: "registered", label: "Kayıtlı üyeler" },
  { key: "guest", label: "Misafir alıcılar" },
  { key: "consent", label: "Ticari ileti onayı verenler" },
  { key: "expired-discount", label: "Süresi dolmuş indirimi olanlar" },
];

export function activeCustomersTab(sp: Record<string, string | undefined>): CustomersTabKey {
  const known = CUSTOMERS_TABS.find((t) => t.key === sp.tab);
  if (known) return known.key;
  if (sp.indirim === "suresi-dolmus") return "expired-discount";
  return "all";
}

/** Test alıcıları varsayılan olarak gizlidir; yalnız `?hideTest=0` gösterir. */
export function hideTestFromParams(sp: Record<string, string | undefined>): boolean {
  return sp.hideTest !== "0";
}

/** Sekme/test geçişi bağlantısı: "Tümü" sekmesi `tab` taşımaz, test gösteriliyorsa `hideTest=0` korunur. */
export function customersHref(base: string, opts: { tab: CustomersTabKey; hideTest: boolean }): string {
  const params: string[] = [];
  if (opts.tab !== "all") params.push(`tab=${opts.tab}`);
  if (!opts.hideTest) params.push("hideTest=0");
  return params.length > 0 ? `${base}?${params.join("&")}` : base;
}

export interface CustomerRowFacts {
  kind: "registered" | "guest";
  /** Ticari ileti izni "granted" mı (mevcut izin kaydından). */
  consentGranted: boolean;
  /** Satırın indirimi var ve `discountState(...) === "expired"`. */
  hasExpiredDiscount: boolean;
}

export function rowMatchesTab(tab: CustomersTabKey, row: CustomerRowFacts): boolean {
  switch (tab) {
    case "registered":
      return row.kind === "registered";
    case "guest":
      return row.kind === "guest";
    case "consent":
      return row.consentGranted;
    case "expired-discount":
      return row.hasExpiredDiscount;
    default:
      return true;
  }
}
