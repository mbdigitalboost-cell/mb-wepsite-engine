/**
 * [karpanel] Basit Kargo durumu → Kârdayım sipariş durumu (SAF — test edilir).
 * Basit Kargo webhook'u {orderNumber, barcode, status} iter (motor bunu
 * Taktikalp'te yıllardır dinliyor; aynı sözlük):
 *   DELIVERED → Teslim (kapıda tahsilat gerçekleşti: KÖ onayı da Onaylandı)
 *   RETURNING / RETURNED → İade (çift kargo cezası motorda kendiliğinden)
 *   SHIPPED / OUT_FOR_DELIVERY → Kargoda
 *   diğerleri → dokunma
 * Geçiş kuralları: İptal'e ASLA dokunulmaz; Teslim yalnız İade'ye dönebilir
 * (kargo iade dönüşü); Kargoda geriye düşmez.
 */

export type KargoTargetStatus = "Teslim" | "İade" | "Kargoda";

export function mapKargoStatus(raw: string): KargoTargetStatus | null {
  switch (raw.trim().toUpperCase()) {
    case "DELIVERED":
      return "Teslim";
    case "RETURNING":
    case "RETURNED":
      return "İade";
    case "SHIPPED":
    case "OUT_FOR_DELIVERY":
      return "Kargoda";
    default:
      return null;
  }
}

export function allowKargoTransition(existing: string, incoming: KargoTargetStatus): boolean {
  if (existing === "İptal") return false;
  if (existing === incoming) return false;
  if (incoming === "İade") return true;
  if (existing === "İade") return false;
  if (incoming === "Teslim") return true;
  // incoming Kargoda: yalnız Hazırlanıyor'dan ileri.
  return existing === "Hazırlanıyor";
}

/** "#1001" / "1001" iki biçimi de sipariş no adayı olarak dener. */
export function orderNoCandidates(orderNumber: string | null): string[] {
  const trimmed = (orderNumber ?? "").trim();
  if (!trimmed) return [];
  return trimmed.startsWith("#") ? [trimmed, trimmed.slice(1)] : [trimmed, `#${trimmed}`];
}
