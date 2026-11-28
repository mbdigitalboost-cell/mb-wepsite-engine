import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "../../../lib/commerce/order-status-labels.ts";

/**
 * Admin Yenileme Faz 2 — SİPARİŞ GEÇMİŞİ (saf): denetim kayıtlarından
 * (audit_logs) bir siparişin zaman akışı.
 *
 * Yalnız elde olan kayıtlardan çizilir; olay UYDURULMAZ. Tanınmayan bir
 * işlem türü gizlenmez ("İşlem: …" olarak yazılır); okunamayan etiket ham
 * değeriyle gösterilir.
 *
 * Bir kayıt şu durumlarda bu siparişe aittir:
 *  - `entity_id` siparişin kendisi (tekil işlemler), ya da
 *  - toplu işlemlerde sipariş, metadata'daki bir kimlik listesinde geçiyor.
 *    Liste adı işleme göre değişir: `orderIds` (durum değişikliği),
 *    `pushedOrderIds` (Basit Kargo'ya gönderim), `createdOrderIds` (barkod),
 *    `cancelledOrderIds` (Basit Kargo kaydının silinmesi).
 */
export interface AuditRow {
  id: string;
  action: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface TimelineEvent {
  id: string;
  at: string;
  title: string;
  detail: string | null;
  tone: "neutral" | "success" | "danger";
}

/** Toplu kayıtlarda siparişin geçebileceği metadata listeleri (sorgular da bu adları kullanır). */
export const ORDER_ID_LIST_KEYS = ["orderIds", "pushedOrderIds", "createdOrderIds", "cancelledOrderIds"] as const;

function listIncludes(metadata: Record<string, unknown> | null, key: string, orderId: string): boolean {
  const value = metadata?.[key];
  return Array.isArray(value) && value.includes(orderId);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : typeof value === "number" ? String(value) : null;
}

function label(labels: Record<string, string>, value: unknown): string {
  const raw = text(value);
  if (raw === null) return "?";
  return labels[raw] ?? raw;
}

function describe(row: AuditRow, orderId: string): Omit<TimelineEvent, "id" | "at"> {
  const meta = row.metadata ?? {};
  const bulk = meta.bulk === true || (row.entity_id !== orderId && ORDER_ID_LIST_KEYS.some((key) => listIncludes(meta, key, orderId)));
  const bulkDetail = bulk ? "Toplu işlem" : null;

  switch (row.action) {
    case "order.create":
      return { title: "Sipariş oluşturuldu", detail: text(meta.paymentMethod), tone: "neutral" };
    case "order.status_update": {
      const to = meta.toStatus ?? meta.status;
      const toLabel = label(ORDER_STATUS_LABELS, to);
      const title = text(meta.fromStatus) ? `Durum: ${label(ORDER_STATUS_LABELS, meta.fromStatus)} → ${toLabel}` : `Durum: ${toLabel}`;
      return { title, detail: bulkDetail, tone: to === "cancelled" ? "danger" : "neutral" };
    }
    case "order.payment_status_update": {
      const status = meta.paymentStatus ?? meta.status;
      return { title: `Ödeme durumu: ${label(PAYMENT_STATUS_LABELS, status)}`, detail: bulkDetail, tone: status === "paid" ? "success" : "neutral" };
    }
    case "order.shipment_push": {
      // Toplu kayıtta başarısızlar listelenmez (yalnız sayıları); bu sipariş
      // gönderilenler arasındaysa gönderilmiştir. Kayıt siparişe başka yoldan
      // bağlıysa ve hata sayısı varsa gönderilememiştir.
      if (listIncludes(meta, "pushedOrderIds", orderId)) return { title: "Basit Kargo'ya gönderildi", detail: null, tone: "neutral" };
      const failed = Number(meta.failedCount ?? 0) > 0;
      return { title: failed ? "Basit Kargo'ya gönderilemedi" : "Basit Kargo'ya gönderildi", detail: null, tone: failed ? "danger" : "neutral" };
    }
    case "order.shipment_prepare":
      return { title: "Kargo barkodu oluşturuldu", detail: bulkDetail, tone: "neutral" };
    case "order.shipment_cancel":
      return { title: "Basit Kargo kaydı silindi", detail: null, tone: "neutral" };
    case "order.shipment_webhook":
      return { title: "Kargo durumu güncellendi", detail: text(meta.providerStatus), tone: "neutral" };
    case "order.shipping_info_update":
      return { title: "Kargo bilgisi güncellendi", detail: [text(meta.carrier), text(meta.trackingNumber)].filter(Boolean).join(" · ") || null, tone: "neutral" };
    case "order.test_flag":
      return { title: meta.isTest ? "Test olarak işaretlendi" : "Test işareti kaldırıldı", detail: null, tone: "neutral" };
    case "order.email_resend":
      return { title: "E-posta yeniden gönderildi", detail: null, tone: "neutral" };
    case "order.payment_init":
      return { title: "Kart ödemesi başlatıldı", detail: null, tone: "neutral" };
    case "order.payment_succeeded":
      return { title: "Kart ödemesi alındı", detail: null, tone: "success" };
    case "order.payment_failed":
      return { title: "Kart ödemesi başarısız", detail: null, tone: "danger" };
    case "order.payment_method_switch": {
      const from = text(meta.from);
      const to = text(meta.to);
      return { title: from && to ? `Ödeme yöntemi değişti: ${from} → ${to}` : "Ödeme yöntemi değişti", detail: null, tone: "neutral" };
    }
    default:
      return { title: `İşlem: ${row.action}`, detail: bulkDetail, tone: "neutral" };
  }
}

/** Bu siparişe ait kayıtlar; kayıt kimliğine göre tekil, yeniden eskiye. */
export function buildOrderTimeline(orderId: string, rows: readonly AuditRow[]): TimelineEvent[] {
  const seen = new Set<string>();
  const events: TimelineEvent[] = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    const belongs = row.entity_id === orderId || ORDER_ID_LIST_KEYS.some((key) => listIncludes(row.metadata, key, orderId));
    if (!belongs) continue;
    seen.add(row.id);
    events.push({ id: row.id, at: row.created_at, ...describe(row, orderId) });
  }
  return events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}
