/**
 * Admin Yenileme Faz 4 — MAĞAZA ANA SAYFASININ MODELİ (saf; JSX yok,
 * `node --test` ile test edilir): "Bugün yapılacaklar" satırları ve selamlama.
 *
 * Satırlar yalnız sayılardan üretilir; sayısı 0 olan satır hiç eklenmez
 * (liste boşsa sayfa "Her şey yolunda" gösterir). Metin uydurulmaz.
 */
export interface TodayCounts {
  pendingOrders: number;
  /** pendingOrders içindeki test siparişleri. */
  pendingTestOrders: number;
  unpaidTransfers: number;
  /** order_returns: status 'requested' ya da 'received'. */
  openReturns: number;
  /** shipping_sync_status='failed', iptal/tamamlanmış olmayan. */
  failedShipments: number;
  /** Faz 3 productIssues ile en az bir eksiği olan ürünler. */
  incompleteProducts: number;
  /** incompleteProducts içinden barkodu geçersiz olanlar. */
  invalidBarcodes: number;
  lowStock: number;
  outOfStock: number;
  /** Her türün son sürümü, hukukçu kontrolü işaretlenmemiş. */
  unreviewedLegalDocs: number;
}

export interface TodayTask {
  key: string;
  tone: "warning" | "danger" | "info";
  text: string;
  href: string;
  cta: string;
}

/** `base`: mağazanın panel kökü (`/dashboard/customers/…/stores/…`). */
export function buildTodayTasks(c: TodayCounts, base: string): TodayTask[] {
  const tasks: TodayTask[] = [];

  if (c.pendingOrders > 0) {
    tasks.push({
      key: "pending",
      tone: "warning",
      text: `${c.pendingOrders} sipariş onay bekliyor${c.pendingTestOrders === c.pendingOrders ? " (hepsi test)" : ""}`,
      href: `${base}/orders?status=pending`,
      cta: "Siparişlere git",
    });
  }
  if (c.unpaidTransfers > 0) {
    tasks.push({ key: "transfer", tone: "warning", text: `${c.unpaidTransfers} havale ödemesi bekleniyor`, href: `${base}/orders?transfer=unpaid`, cta: "Kontrol et" });
  }
  if (c.openReturns > 0) {
    tasks.push({ key: "returns", tone: "warning", text: `${c.openReturns} iptal/iade talebi yanıt bekliyor`, href: `${base}/returns`, cta: "Taleplere git" });
  }
  if (c.failedShipments > 0) {
    tasks.push({ key: "shipping", tone: "danger", text: `${c.failedShipments} sipariş Basit Kargo'ya gönderilemedi`, href: `${base}/orders?status=confirmed`, cta: "Tekrar dene" });
  }
  if (c.incompleteProducts > 0) {
    tasks.push({
      key: "products",
      tone: "info",
      text: `${c.incompleteProducts} üründe eksik bilgi var${c.invalidBarcodes > 0 ? ` (${c.invalidBarcodes} barkod geçersiz)` : ""}`,
      href: `${base}/products?issues=1`,
      cta: "Ürünlere git",
    });
  }
  if (c.outOfStock + c.lowStock > 0) {
    const parts: string[] = [];
    if (c.outOfStock > 0) parts.push(`${c.outOfStock} ürün tükendi`);
    if (c.lowStock > 0) parts.push(`${c.lowStock} ürün azaldı`);
    tasks.push({ key: "stock", tone: "warning", text: parts.join(", "), href: `${base}/products?stock=${c.outOfStock > 0 ? "out" : "low"}`, cta: "Stoğa bak" });
  }
  if (c.unreviewedLegalDocs > 0) {
    tasks.push({ key: "legal", tone: "info", text: `${c.unreviewedLegalDocs} yasal metin hukukçu kontrolü bekliyor`, href: `${base}/legal`, cta: "Metinlere git" });
  }
  return tasks;
}

const ISTANBUL_HOUR = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", hour12: false });

/** Selamlama Türkiye saatine göre (sunucu UTC'de çalışsa da): 05–11 Günaydın, 12–17 İyi günler, diğer İyi akşamlar. */
export function greetingFor(now: Date): "Günaydın" | "İyi günler" | "İyi akşamlar" {
  // Bazı ortamlar gece yarısını "24" verir; 24 → 0.
  const hour = Number(ISTANBUL_HOUR.format(now)) % 24;
  if (hour >= 5 && hour < 12) return "Günaydın";
  if (hour >= 12 && hour < 18) return "İyi günler";
  return "İyi akşamlar";
}
