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
