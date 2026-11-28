import { ORDER_STATUSES, PAYMENT_STATUSES } from "../../../lib/commerce/order-status-labels.ts";
import { BANK_TRANSFER_METHOD } from "../../../lib/commerce/payments/bank-transfer.ts";
import type { OrderStatus, PaymentStatus } from "../../../lib/supabase/types.ts";

/**
 * Admin Yenileme Faz 2 — SİPARİŞLER LİSTESİNİN MODELİ (saf; JSX yok,
 * `node --test` ile test edilir): sekmeler, URL ↔ filtre, arama ayrıştırma
 * ve üst çubuk aramasının hedefi.
 *
 * Geriye uyum: `status`, `paymentStatus`, `from`, `to`, `card`, `page`
 * parametreleri eskisi gibi çalışır (menüdeki "Kargo takibi" = `?status=shipped`,
 * eski yer imleri, sunucu işlemlerinin dönüş adresleri). Yeni parametreler:
 * `q` (arama), `hideTest=1`, `transfer=unpaid`.
 *
 * Tek seferlik sonuç banner'larının parametreleri (bulkUpdated, shipmentCreated…)
 * burada BİLEREK yoktur: `ordersHref` onları hiçbir bağlantıya taşımaz, banner
 * bir sonraki gezinmede kendiliğinden kaybolur.
 */

export { BANK_TRANSFER_METHOD };

export type OrdersTabKey = "all" | "pending" | "confirmed" | "preparing" | "shipped" | "completed" | "transfer" | "cancelled";

export interface OrdersTab {
  key: OrdersTabKey;
  label: string;
  /** Sekme bir sipariş durumuna karşılık geliyorsa. */
  status?: OrderStatus;
  /** "Havale bekleyen": Havale/EFT + ödenmemiş + iptal edilmemiş. */
  transfer?: true;
  /** Sekmede sayaç gösterilir mi (aksiyon bekleyen sekmeler). */
  counted: boolean;
}

/**
 * Sekmeler (sıra ve etiket sabit). Tasarım dokümanından bilinçli sapma:
 * "Onaylandı" ve "Hazırlanıyor" ayrı sekmedir, çünkü hızlı toplu işlemler
 * (Toplu Hazırlanıyor Yap / Kargoya Hazırla) duruma özeldir.
 */
export const ORDERS_TABS: readonly OrdersTab[] = [
  { key: "all", label: "Tümü", counted: false },
  { key: "pending", label: "Onay bekliyor", status: "pending", counted: true },
  { key: "confirmed", label: "Onaylandı", status: "confirmed", counted: true },
  { key: "preparing", label: "Hazırlanıyor", status: "preparing", counted: true },
  { key: "shipped", label: "Kargoda", status: "shipped", counted: true },
  { key: "completed", label: "Tamamlandı", status: "completed", counted: false },
  { key: "transfer", label: "Havale bekleyen", transfer: true, counted: true },
  { key: "cancelled", label: "İptal", status: "cancelled", counted: false },
];

export interface OrdersFilters {
  status?: OrderStatus;
  transfer?: "unpaid";
  paymentStatus?: PaymentStatus;
  /** yyyy-mm-dd */
  from?: string;
  /** yyyy-mm-dd (gün dahil) */
  to?: string;
  /** "Ödeme bekleyen kart siparişleri" hızlı filtresi. */
  card?: "pending";
  q?: string;
  hideTest: boolean;
  page: number;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** URL parametreleri → filtre. Tanınmayan/bozuk değer yok sayılır (sayfa çökmez, filtre genişlemez). */
export function parseOrdersFilters(sp: Record<string, string | undefined>): OrdersFilters {
  const filters: OrdersFilters = { hideTest: sp.hideTest === "1", page: Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1) };
  if (sp.status && (ORDER_STATUSES as string[]).includes(sp.status)) filters.status = sp.status as OrderStatus;
  if (sp.transfer === "unpaid") filters.transfer = "unpaid";
  if (sp.paymentStatus && (PAYMENT_STATUSES as string[]).includes(sp.paymentStatus)) filters.paymentStatus = sp.paymentStatus as PaymentStatus;
  if (sp.from && DATE.test(sp.from)) filters.from = sp.from;
  if (sp.to && DATE.test(sp.to)) filters.to = sp.to;
  if (sp.card === "pending") filters.card = "pending";
  const q = sp.q?.trim();
  if (q) filters.q = q.slice(0, 100);
  return filters;
}

/** Filtreye göre etkin sekme. Durum filtresi yoksa "Tümü". */
export function activeOrdersTab(filters: OrdersFilters): OrdersTabKey {
  if (filters.transfer === "unpaid") return "transfer";
  return ORDERS_TABS.find((tab) => tab.status !== undefined && tab.status === filters.status)?.key ?? "all";
}

/** Bir sekmenin filtre karşılığı (sekme değiştirirken diğer filtreler korunur, sayfa 1'e döner). */
export function tabOverrides(tab: OrdersTab): Partial<OrdersFilters> {
  return { status: tab.status, transfer: tab.transfer ? "unpaid" : undefined, page: 1 };
}

/** Sekme dışında etkin bir filtre var mı ("Temizle" bağlantısı ve boş durum metni için). */
export function hasExtraFilters(filters: OrdersFilters): boolean {
  return Boolean(filters.paymentStatus || filters.from || filters.to || filters.card || filters.q || filters.hideTest);
}

/**
 * Filtreyi taşıyan adres. Yalnız bilinen filtre parametreleri yazılır;
 * tek seferlik banner parametreleri ASLA taşınmaz. Sayfa 1 yazılmaz.
 */
export function ordersHref(basePath: string, filters: OrdersFilters, overrides: Partial<OrdersFilters> = {}): string {
  const merged: OrdersFilters = { ...filters, ...overrides };
  const params = new URLSearchParams();
  if (merged.status) params.set("status", merged.status);
  if (merged.transfer) params.set("transfer", merged.transfer);
  if (merged.paymentStatus) params.set("paymentStatus", merged.paymentStatus);
  if (merged.from) params.set("from", merged.from);
  if (merged.to) params.set("to", merged.to);
  if (merged.card) params.set("card", merged.card);
  if (merged.q) params.set("q", merged.q);
  if (merged.hideTest) params.set("hideTest", "1");
  if (merged.page > 1) params.set("page", String(merged.page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export type OrderSearch =
  | { kind: "digits"; orderNumber: number | null; phoneFragment: string | null }
  | { kind: "text"; term: string };

const DIGITS_LIKE = /^[\d\s+#\-()]+$/;

/**
 * Arama terimini ayrıştırır.
 * - Yalnız rakam, boşluk ve `+ # - ( )` içeren terim "rakam" aramasıdır:
 *   sipariş numarası (en çok 9 hane) ve/veya telefon parçası (en az 4 hane).
 *   Telefonlar veritabanında yalnız rakam olarak durur; "0555 123 45 67" ve
 *   "+90 555 123 45 67" son 10 haneye indirilir ki ikisi de bulunsun.
 * - Diğer her şey metin aramasıdır (ad, e-posta); 2 karakterden kısa terim aranmaz.
 */
export function parseOrderSearch(q: string | undefined): OrderSearch | null {
  const term = (q ?? "").trim();
  if (!term) return null;
  if (DIGITS_LIKE.test(term)) {
    const digits = term.replace(/\D/g, "");
    if (!digits) return null;
    const orderNumber = digits.length <= 9 ? Number(digits) : null;
    let phoneFragment: string | null = null;
    if (digits.length >= 4) {
      if (digits.length === 12 && digits.startsWith("90")) phoneFragment = digits.slice(2);
      else if (digits.length === 11 && digits.startsWith("0")) phoneFragment = digits.slice(1);
      else phoneFragment = digits;
    }
    return { kind: "digits", orderNumber, phoneFragment };
  }
  return term.length >= 2 ? { kind: "text", term } : null;
}

/**
 * Üst çubuktaki arama kutusunun gideceği adres: sipariş numarası olabilecek
 * bir terim Siparişler'e, diğer her şey Ürünler'e gider.
 */
export function topBarSearchHref(storeBase: string, term: string): string {
  const trimmed = term.trim();
  if (!trimmed) return `${storeBase}/products`;
  const search = parseOrderSearch(trimmed);
  const target = search?.kind === "digits" && search.orderNumber !== null ? "orders" : "products";
  return `${storeBase}/${target}?q=${encodeURIComponent(trimmed)}`;
}
