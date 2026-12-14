import { notFound } from "next/navigation";
import { orderGrandTotal } from "@/lib/commerce/shipping-fee";
import Link from "next/link";
import { requireStoreEditorAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/utils/format-price";
import { storePageUrl } from "@/lib/sites/store-metadata";
import {
  updateOrderStatusAction,
  updateOrderPaymentStatusAction,
  updateShippingInfoAction,
  retryShipmentPushAction,
} from "../actions";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_BADGE_VARIANT,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_BADGE_VARIANT,
} from "@/lib/commerce/order-status-labels";
import type { OrderStatus, PaymentStatus } from "@/lib/supabase/types";
import { CARD_PAYMENT_METHOD } from "@/lib/validation/order";
import { TEST_ORDER_SHIPPING_NOTE, isTestOrder } from "@/lib/integrations/shipping-eligibility";
import { setOrderTestFlagAction } from "./test-flag-actions";
import { OrderEmailSection } from "./order-email-section";
import { LegalMarkdown } from "@/components/commerce/public/legal/legal-markdown";
import { nextOrderStep, paymentNotice } from "@/components/dashboard/orders/order-next-step";
import { ORDER_ID_LIST_KEYS, buildOrderTimeline, type AuditRow } from "@/components/dashboard/orders/order-timeline";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { NoticeBox } from "@/components/dashboard/ui/notice-box";
import { StatusPill, toPillVariant } from "@/components/dashboard/ui/status-pill";
import { TestBadge } from "@/components/dashboard/ui/test-badge";
import { adminButtonClasses, adminFieldClasses } from "@/components/dashboard/ui/button-classes";
import { PendingSubmitButton } from "@/components/dashboard/pending-submit-button";

interface OrderItemRow {
  id: string;
  product_name: string;
  variant_label: string | null;
  pattern_id: string | null;
  pattern_name: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

interface OrderItemAddonRow {
  order_item_id: string;
  addon_name: string;
  price_delta: number;
}

const AUDIT_COLUMNS = "id, action, entity_id, metadata, created_at";

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" });
}

const TIMELINE_DOT = { neutral: "bg-[#9ca3af]", success: "bg-[#16a34a]", danger: "bg-[#dc2626]" } as const;

/**
 * Sipariş detayı — Admin Yenileme Faz 2 (tasarım "A2"): iki sütun. Solda
 * ürünler, ödeme, geçmiş, e-postalar, sözleşme; sağda "sıradaki adım",
 * müşteri, teslimat, fatura, kargo. Bugünkü hiçbir işlem kaybolmadı: durum ve
 * ödeme formları, test işareti, kargo bilgisi, Basit Kargo'ya gönderim, etiket,
 * e-posta yeniden gönderme aynı sunucu işlemleriyle (actions.ts) çalışır;
 * yalnız yerleri ve görünümleri değişti.
 *
 * requireStoreEditorAccess (liste sayfasıyla aynı kademe). Burada gösterilen
 * ürün adı/varyant/fiyat/ek seçenek değerleri sipariş anındaki ANLIK
 * GÖRÜNTÜDÜR (migration 0029); canlı ürün satırlarına yeniden bağlanılmaz,
 * ürün sonradan silinse de sayfa doğru çizilir.
 *
 * `key={orderId}` (kök öğede) BİLEREK duruyor: aynı rota şablonunda iki
 * sipariş arasında istemci tarafı gezinmede React aynı DOM düğümlerini
 * yeniden kullanır; `defaultValue` yalnız ilk bağlamada uygulandığı için
 * seçim ve metin alanları bir önceki siparişin değerinde kalıyordu (gerçek
 * bir hataydı). `key` her siparişi yeni bir örnek olarak kurdurur.
 */
export default async function StoreOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string; storeId: string; orderId: string }>;
  searchParams: Promise<{ epostaTekrar?: string }>;
}) {
  const { customerId, storeId, orderId } = await params;
  const { epostaTekrar } = await searchParams;
  await requireStoreEditorAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();

  const [{ data: store }, { data: order }] = await Promise.all([
    supabase.from("stores").select("id, name, slug").eq("id", storeId).eq("customer_id", customerId).maybeSingle(),
    supabase.from("orders").select("*").eq("id", orderId).eq("store_id", storeId).maybeSingle(),
  ]);

  if (!store || !order) notFound();

  // Faz 33 — sözleşme kabulü (RLS: editor+ okur; store_id + order_id filtreli). Migration yoksa null.
  const { data: legalAcceptance } = await supabase
    .from("order_legal_acceptances")
    .select("accepted_at, pre_information_version, distance_sales_version, pre_information_snapshot, distance_sales_snapshot, marketing_consent")
    .eq("order_id", orderId)
    .eq("store_id", storeId)
    .maybeSingle();

  const { data: itemsData } = await supabase
    .from("order_items")
    .select("id, product_name, variant_label, pattern_id, pattern_name, unit_price, quantity, line_total")
    .eq("order_id", orderId)
    .eq("store_id", storeId)
    .order("created_at", { ascending: true });
  const items = (itemsData ?? []) as OrderItemRow[];

  // Özel desen (migration 0081): atölyede doğru baskı için adın yanında küçük görsel.
  // Ad siparişteki kopyadır; görsel desen kaydından (pasif olsa da) okunur.
  const patternIds = [...new Set(items.map((i) => i.pattern_id).filter((id): id is string => Boolean(id)))];
  const { data: patternRows } =
    patternIds.length > 0
      ? await supabase.from("store_patterns").select("id, image_url, thumb_url").eq("store_id", storeId).in("id", patternIds)
      : { data: [] as Array<{ id: string; image_url: string; thumb_url: string | null }> };
  const patternImageById = new Map(
    (patternRows ?? []).map((row) => {
      const url = row.thumb_url ?? row.image_url;
      return [row.id, url.startsWith("/") ? storePageUrl(store.slug, url) : url] as const;
    }),
  );

  const itemIds = items.map((i) => i.id);
  const { data: addonsData } =
    itemIds.length > 0
      ? await supabase.from("order_item_addons").select("order_item_id, addon_name, price_delta").in("order_item_id", itemIds).eq("store_id", storeId)
      : { data: [] as OrderItemAddonRow[] };
  const addons = (addonsData ?? []) as OrderItemAddonRow[];

  const addonsByItemId = new Map<string, OrderItemAddonRow[]>();
  for (const addon of addons) {
    const list = addonsByItemId.get(addon.order_item_id) ?? [];
    list.push(addon);
    addonsByItemId.set(addon.order_item_id, list);
  }

  // Geçmiş: bu müşterinin denetim kayıtlarından (RLS + customer_id filtresi) bu
  // siparişe ait olanlar. Tekil işlemler entity_id ile, toplu işlemler
  // metadata'daki kimlik listeleriyle bağlanır; sorgular paralel çalışır.
  const auditResults = await Promise.all([
    supabase.from("audit_logs").select(AUDIT_COLUMNS).eq("customer_id", customerId).eq("entity_id", orderId).order("created_at", { ascending: false }).limit(200),
    ...ORDER_ID_LIST_KEYS.map((key) =>
      supabase
        .from("audit_logs")
        .select(AUDIT_COLUMNS)
        .eq("customer_id", customerId)
        .contains("metadata", { [key]: [orderId] })
        .order("created_at", { ascending: false })
        .limit(200),
    ),
  ]);
  const auditRows = auditResults.flatMap((result) => (result.data ?? []) as unknown as AuditRow[]);
  const timeline = buildOrderTimeline(orderId, auditRows);

  const status = order.status as OrderStatus;
  const paymentStatus = order.payment_status as PaymentStatus;
  // "shipped veya sonrasında" — kargo bilgisi yalnız sipariş o aşamaya
  // geldiyse anlamlıdır; updateShippingInfoAction aynı koşulu sunucuda yeniden denetler.
  const canEditShipping = status === "shipped" || status === "completed";
  // Faz 22 — kart seçilmiş ama ödenmemiş: onay ENGELLENMEZ, uyarı gösterilir.
  const isCardOrder = order.payment_method === CARD_PAYMENT_METHOD;

  const updateStatus = updateOrderStatusAction.bind(null, customerId, storeId, orderId);
  const updatePaymentStatus = updateOrderPaymentStatusAction.bind(null, customerId, storeId, orderId);
  const updateShippingInfo = updateShippingInfoAction.bind(null, customerId, storeId, orderId);
  const basePath = `/dashboard/customers/${customerId}/stores/${storeId}/orders`;
  const detailPath = `${basePath}/${orderId}`;
  // Faz 21 — "Tekrar Gönder" bu sayfaya geri döner; sonuç shipping_sync_status/error alanlarından okunur.
  const retryShipmentPush = retryShipmentPushAction.bind(null, customerId, storeId, orderId, detailPath);
  // Test siparişi Basit Kargo'ya gönderilmez (lib/integrations/shipping-eligibility.ts):
  // gönder düğmesi ve "onaylamak gönderir" notu gösterilmez, nedeni Kargo kartında yazar.
  const testOrder = isTestOrder(order);
  const canRetryShipmentPush = !testOrder && (status === "confirmed" || status === "preparing") && !order.shipping_provider_order_id;

  const nextStep = nextOrderStep({ status }, basePath);
  const notice = paymentNotice({ status, payment_method: order.payment_method, payment_status: paymentStatus });

  return (
    // key={orderId}: bkz. yukarıdaki açıklama.
    <div key={orderId} className="space-y-4">
      <AdminPageHeader
        title={`Sipariş #${order.order_number}`}
        back={{ href: basePath, label: "Siparişler" }}
        meta={
          <>
            {order.is_test ? <TestBadge /> : null}
            <StatusPill variant={toPillVariant(ORDER_STATUS_BADGE_VARIANT[status])}>{ORDER_STATUS_LABELS[status]}</StatusPill>
            <StatusPill variant={toPillVariant(PAYMENT_STATUS_BADGE_VARIANT[paymentStatus])}>{PAYMENT_STATUS_LABELS[paymentStatus]}</StatusPill>
            <span className="text-sm text-[var(--admin-muted)]">
              {order.payment_method ?? "Ödeme yöntemi belirtilmedi"} · {formatDateTime(order.created_at)}
            </span>
          </>
        }
        actions={
          /* Faz 30 — test siparişi işareti (satış raporundan hariç). */
          <form action={setOrderTestFlagAction.bind(null, customerId, storeId, order.id, !order.is_test)}>
            <PendingSubmitButton label={order.is_test ? "Test işaretini kaldır" : "Test siparişi olarak işaretle"} pendingLabel="Kaydediliyor…" className={adminButtonClasses("secondary")} />
          </form>
        }
      />
      {order.is_test ? <p className="text-xs text-[var(--admin-muted)]">Test siparişi — raporlarda sayılmaz.</p> : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* ───────── Sol sütun ───────── */}
        <div className="space-y-4">
          <AdminCard title="Ürünler" padded={false}>
            <ul className="divide-y divide-[var(--admin-border-soft)] border-t border-[var(--admin-border)]">
              {items.map((item) => {
                const itemAddons = addonsByItemId.get(item.id) ?? [];
                return (
                  <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[var(--admin-text)]">{item.product_name}</p>
                      {item.variant_label ? <p className="mt-0.5 text-xs text-[var(--admin-muted)]">{item.variant_label}</p> : null}
                      {item.pattern_name ? (
                        <div data-order-item-pattern className="mt-1.5 flex items-center gap-2">
                          {item.pattern_id && patternImageById.get(item.pattern_id) ? (
                            // eslint-disable-next-line @next/next/no-img-element -- desen görseli statik dosya ya da store-branding kovası; küçük önizleme.
                            <img
                              src={patternImageById.get(item.pattern_id)}
                              alt={item.pattern_name}
                              className="h-12 w-12 shrink-0 rounded-md border border-[var(--admin-border)] object-cover"
                            />
                          ) : null}
                          <p className="text-xs font-semibold text-[var(--admin-text)]">Desen: {item.pattern_name}</p>
                        </div>
                      ) : null}
                      {itemAddons.length > 0 ? (
                        <p className="mt-0.5 text-xs text-[var(--admin-muted)]">{itemAddons.map((a) => `${a.addon_name} (+${formatPrice(Number(a.price_delta))})`).join(", ")}</p>
                      ) : null}
                      <p className="mt-1 text-xs text-[var(--admin-muted)]">
                        {formatPrice(Number(item.unit_price))} × {item.quantity}
                      </p>
                    </div>
                    <p className="font-medium whitespace-nowrap text-[var(--admin-text)]">{formatPrice(Number(item.line_total))}</p>
                  </li>
                );
              })}
            </ul>
            <div className="space-y-1 border-t border-[var(--admin-border)] px-5 py-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-muted)]">Ara Toplam</span>
                <span>{formatPrice(Number(order.subtotal))}</span>
              </div>
              {/* "Aboneler" indirim sistemi — discount_amount=0 olan siparişte bu satır görünmez. */}
              {Number(order.discount_amount) > 0 ? (
                <div className="flex items-center justify-between text-[#166534]">
                  <span>İndirim{order.discount_code ? ` (${order.discount_code})` : ""}</span>
                  <span>-{formatPrice(Number(order.discount_amount))}</span>
                </div>
              ) : null}
              {/* Vitrin V2 — Havale/EFT indirimi (yoksa 0 → gizli). */}
              {Number(order.payment_discount_amount) > 0 ? (
                <div className="flex items-center justify-between text-[#166534]">
                  <span>Havale/EFT indirimi{order.payment_discount_percent ? ` (%${Number(order.payment_discount_percent).toLocaleString("tr-TR")})` : ""}</span>
                  <span>-{formatPrice(Number(order.payment_discount_amount))}</span>
                </div>
              ) : null}
              {/* Faz 31 — sipariş anında alınan kargo / kapıda ödeme ücreti (eski siparişlerde 0 → gizli). */}
              {Number(order.shipping_fee) > 0 ? (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--admin-muted)]">Kargo</span>
                  <span>{formatPrice(Number(order.shipping_fee))}</span>
                </div>
              ) : null}
              {Number(order.cod_fee) > 0 ? (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--admin-muted)]">Kapıda ödeme ücreti</span>
                  <span>{formatPrice(Number(order.cod_fee))}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t border-[var(--admin-border)] pt-2">
                <span className="text-[var(--admin-muted)]">Genel Toplam</span>
                <span className="text-xl font-semibold text-[var(--admin-text)]">{formatPrice(orderGrandTotal(order))}</span>
              </div>
            </div>
          </AdminCard>

          <AdminCard title="Ödeme">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-muted)]">Yöntem</dt>
                <dd>{order.payment_method ?? "-"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-muted)]">Durum</dt>
                <dd>
                  <StatusPill variant={toPillVariant(PAYMENT_STATUS_BADGE_VARIANT[paymentStatus])}>{PAYMENT_STATUS_LABELS[paymentStatus]}</StatusPill>
                </dd>
              </div>
              {order.paid_at ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--admin-muted)]">Ödeme tarihi</dt>
                  <dd>{new Date(order.paid_at).toLocaleString("tr-TR")}</dd>
                </div>
              ) : null}
              {/* Faz 22 — kart ödemesi izi (iyzico). */}
              {order.payment_provider_payment_id ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--admin-muted)]">iyzico ödeme no</dt>
                  <dd className="font-mono text-xs">{order.payment_provider_payment_id}</dd>
                </div>
              ) : null}
            </dl>

            {notice?.kind === "bank-transfer-unpaid" ? (
              <NoticeBox tone="warning" className="mt-4">
                <p>Havale bekleniyor. Para hesaba geçince &quot;Ödeme alındı&quot; deyin.</p>
                {/* Mevcut ödeme güncelleme işlemi, paymentStatus=paid ile. */}
                <form action={updatePaymentStatus} className="mt-3">
                  <input type="hidden" name="paymentStatus" value="paid" />
                  <PendingSubmitButton label="Ödeme alındı" pendingLabel="Kaydediliyor…" className={adminButtonClasses("primary")} />
                </form>
              </NoticeBox>
            ) : null}
            {notice?.kind === "card-unpaid" ? (
              <NoticeBox tone="danger" className="mt-4">
                Bu sipariş <strong>kart ile ödenecek</strong> ama ödeme henüz alınmadı
                {status !== "pending" ? " — sipariş yine de ilerletilmiş durumda" : ""}. Onaylamak kargo gönderimini tetikler; ödemeyi bekleyin ya
                da müşteriyle görüşün.
              </NoticeBox>
            ) : null}
            {order.payment_error && paymentStatus === "unpaid" ? (
              <NoticeBox tone="danger" className="mt-4">
                Son deneme: {order.payment_error}
              </NoticeBox>
            ) : null}
            {isCardOrder || order.payment_provider ? (
              <p className="mt-4 text-xs text-[var(--admin-muted)]">
                İade / iptal bu panelden yapılmaz: iyzico panelinde ödeme numarasıyla iade edin, sonra &quot;Durumu veya ödemeyi elle
                değiştir&quot; bölümünden ödeme durumunu &quot;İade Edildi&quot; yapın.
              </p>
            ) : null}
          </AdminCard>

          <AdminCard title="Geçmiş">
            {timeline.length === 0 ? (
              <p className="text-sm text-[var(--admin-muted)]">Bu sipariş için kayıt yok.</p>
            ) : (
              <ol className="space-y-3">
                {timeline.map((event) => (
                  <li key={event.id} className="flex gap-3 text-sm">
                    <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TIMELINE_DOT[event.tone]}`} />
                    <div className="min-w-0 flex-1">
                      <p className={event.tone === "danger" ? "font-medium text-[#991b1b]" : "text-[var(--admin-text)]"}>{event.title}</p>
                      {event.detail ? <p className="text-xs text-[var(--admin-muted)]">{event.detail}</p> : null}
                    </div>
                    <time dateTime={event.at} className="shrink-0 text-xs whitespace-nowrap text-[var(--admin-muted)]">
                      {formatDateTime(event.at)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </AdminCard>

          {/* Faz 40 — bu siparişin e-posta kayıtları + "Tekrar gönder". */}
          <OrderEmailSection customerId={customerId} storeId={storeId} orderId={orderId} customerEmail={order.customer_email} resendStatus={epostaTekrar} />

          {/* Faz 33 — müşterinin onayladığı ön bilgilendirme + mesafeli satış sözleşmesi (anlık görüntü). */}
          <AdminCard>
            <details>
              <summary className="admin-focus cursor-pointer rounded text-sm font-semibold text-[var(--admin-text)]">Sözleşme ve onaylar</summary>
              {legalAcceptance ? (
                <div className="mt-3 space-y-2 text-sm">
                  <p>
                    Onay zamanı: {formatDateTime(legalAcceptance.accepted_at)} · Ön Bilgilendirme sürüm {legalAcceptance.pre_information_version} · Mesafeli Satış
                    sürüm {legalAcceptance.distance_sales_version}
                  </p>
                  <p className="flex flex-wrap items-center gap-2">
                    Ticari elektronik ileti onayı:
                    {legalAcceptance.marketing_consent ? <StatusPill variant="success">Verildi</StatusPill> : <StatusPill variant="neutral">Verilmedi</StatusPill>}
                  </p>
                  <details className="rounded-lg border border-[var(--admin-border)] p-3">
                    <summary className="cursor-pointer text-sm font-medium">Ön Bilgilendirme Formu (onaylanan metin)</summary>
                    <div className="mt-3 max-h-[60vh] overflow-y-auto bg-white">
                      <LegalMarkdown source={legalAcceptance.pre_information_snapshot} tone="light" />
                    </div>
                  </details>
                  <details className="rounded-lg border border-[var(--admin-border)] p-3">
                    <summary className="cursor-pointer text-sm font-medium">Mesafeli Satış Sözleşmesi (onaylanan metin)</summary>
                    <div className="mt-3 max-h-[60vh] overflow-y-auto bg-white">
                      <LegalMarkdown source={legalAcceptance.distance_sales_snapshot} tone="light" />
                    </div>
                  </details>
                </div>
              ) : (
                <p className="mt-3 text-sm text-[var(--admin-muted)]">
                  Bu sipariş için sözleşme kaydı yok (Faz 33 öncesi sipariş ya da yasal metinler henüz yayımlanmamıştı).
                </p>
              )}
            </details>
          </AdminCard>
        </div>

        {/* ───────── Sağ sütun ───────── */}
        <div className="space-y-4">
          <AdminCard title="Sıradaki adım">
            {nextStep?.kind === "status" ? (
              /* Mevcut durum güncelleme işlemi; hedef durum gizli alanla gönderilir. */
              <form action={updateStatus}>
                <input type="hidden" name="status" value={nextStep.toStatus} />
                <PendingSubmitButton label={nextStep.label} pendingLabel="Kaydediliyor…" className={`${adminButtonClasses("primary")} w-full`} />
              </form>
            ) : nextStep?.kind === "link" ? (
              <>
                <Link href={nextStep.href} className={`${adminButtonClasses("primary")} w-full`}>
                  {nextStep.label}
                </Link>
                <p className="mt-2 text-xs text-[var(--admin-muted)]">{nextStep.hint}</p>
              </>
            ) : (
              <p className="text-sm text-[var(--admin-muted)]">Bu sipariş için yapılacak adım yok.</p>
            )}
            {nextStep?.kind === "status" && nextStep.toStatus === "confirmed" && !testOrder ? (
              <p className="mt-2 text-xs text-[var(--admin-muted)]">Kargo entegrasyonu açıksa onaylamak siparişi Basit Kargo&apos;ya gönderir.</p>
            ) : null}

            <details className="mt-4 border-t border-[var(--admin-border)] pt-3">
              <summary className="admin-focus cursor-pointer rounded text-sm text-[var(--admin-muted)]">Durumu veya ödemeyi elle değiştir</summary>
              <div className="mt-3 space-y-4">
                <form action={updateStatus} className="space-y-2">
                  <label htmlFor="status" className="block text-xs font-medium text-[var(--admin-muted)]">
                    Sipariş Durumu
                  </label>
                  <div className="flex gap-2">
                    <select id="status" name="status" defaultValue={status} className={`${adminFieldClasses} min-w-0 flex-1`}>
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {ORDER_STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    <PendingSubmitButton label="Güncelle" pendingLabel="…" className={adminButtonClasses("secondary")} />
                  </div>
                </form>

                <form action={updatePaymentStatus} className="space-y-2">
                  <label htmlFor="paymentStatus" className="block text-xs font-medium text-[var(--admin-muted)]">
                    Ödeme Durumu
                  </label>
                  <div className="flex gap-2">
                    <select id="paymentStatus" name="paymentStatus" defaultValue={paymentStatus} className={`${adminFieldClasses} min-w-0 flex-1`}>
                      {PAYMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {PAYMENT_STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    <PendingSubmitButton label="Güncelle" pendingLabel="…" className={adminButtonClasses("secondary")} />
                  </div>
                </form>
              </div>
            </details>
          </AdminCard>

          <AdminCard title="Müşteri">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-muted)]">Ad Soyad</dt>
                <dd className="text-right">{order.customer_name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-muted)]">Telefon</dt>
                <dd>
                  <a href={`tel:${order.customer_phone}`} className="admin-focus rounded underline-offset-2 hover:underline">
                    {order.customer_phone}
                  </a>
                </dd>
              </div>
              {order.customer_email ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--admin-muted)]">E-posta</dt>
                  <dd className="min-w-0 text-right break-all">
                    <a href={`mailto:${order.customer_email}`} className="admin-focus rounded underline-offset-2 hover:underline">
                      {order.customer_email}
                    </a>
                  </dd>
                </div>
              ) : null}
            </dl>
          </AdminCard>

          <AdminCard title="Teslimat">
            <p className="text-sm">
              {order.address_line}
              <br />
              {/* address_neighborhood boş olabilir (migration 0030 öncesi siparişler); "-" yazılır, hata sayılmaz. */}
              {order.address_neighborhood ?? "-"}, {order.address_district} / {order.address_city}
            </p>
            {order.note ? (
              <>
                <h3 className="mt-4 text-xs font-medium text-[var(--admin-muted)]">Müşteri notu</h3>
                <p className="mt-1 text-sm whitespace-pre-line">{order.note}</p>
              </>
            ) : null}
          </AdminCard>

          {/* Faz 22 — Fatura Bilgileri. TCKN/VKN admin için gerekli, burada tam gösterilir; müşteri tarafında gösterilmez. */}
          <AdminCard title="Fatura">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-muted)]">Tür</dt>
                <dd>{order.billing_type === "corporate" ? "Kurumsal" : "Bireysel"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-muted)]">{order.billing_type === "corporate" ? "Ünvan" : "Ad Soyad"}</dt>
                <dd className="text-right">{order.billing_name || order.customer_name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-muted)]">{order.billing_type === "corporate" ? "Vergi No" : "TC Kimlik No"}</dt>
                <dd className="font-mono text-xs">{order.billing_identity_number || "-"}</dd>
              </div>
              {order.billing_type === "corporate" ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--admin-muted)]">Vergi Dairesi</dt>
                  <dd>{order.billing_tax_office || "-"}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-muted)]">Fatura Adresi</dt>
                <dd className="text-right">
                  {order.billing_same_as_shipping || !order.billing_address_line
                    ? "Teslimat adresiyle aynı"
                    : `${order.billing_address_line}, ${order.billing_address_district ?? ""} / ${order.billing_address_city ?? ""}`}
                </dd>
              </div>
            </dl>
          </AdminCard>

          {/*
            Faz 21 — Basit Kargo senkronu. Üç hâl: not_sent, sent (barkod varsa
            takip no + "Etiketi İndir"), failed (hata metni + "Tekrar Gönder").
            Bu bölüm dış istek yapmaz; yalnız siparişin kendi kolonlarını okur.
          */}
          <AdminCard title="Kargo (Basit Kargo)">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-muted)]">Senkron</dt>
                <dd>
                  {order.shipping_sync_status === "sent" ? (
                    <StatusPill variant="success">Basit Kargo&apos;da</StatusPill>
                  ) : order.shipping_sync_status === "failed" ? (
                    <StatusPill variant="danger">Kargoya gönderilemedi</StatusPill>
                  ) : (
                    <StatusPill variant="neutral">Gönderilmedi</StatusPill>
                  )}
                </dd>
              </div>
              {order.shipping_provider_order_id ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--admin-muted)]">Basit Kargo sipariş no</dt>
                  <dd className="font-mono text-xs">{order.shipping_provider_order_id}</dd>
                </div>
              ) : null}
              {order.tracking_number ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--admin-muted)]">Takip numarası</dt>
                  <dd className="text-right font-mono text-xs">
                    {order.carrier ? `${order.carrier} · ` : ""}
                    {order.tracking_number}
                  </dd>
                </div>
              ) : null}
            </dl>
            {order.shipping_sync_error ? (
              <NoticeBox tone="danger" className="mt-3">
                {order.shipping_sync_error}
              </NoticeBox>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {canRetryShipmentPush ? (
                <form action={retryShipmentPush}>
                  <PendingSubmitButton
                    label={order.shipping_sync_status === "failed" ? "Tekrar Gönder" : "Basit Kargo'ya Gönder"}
                    pendingLabel="Gönderiliyor…"
                    className={adminButtonClasses("secondary")}
                  />
                </form>
              ) : null}
              {order.shipping_provider_order_id && order.tracking_number ? (
                <a href={`${detailPath}/label`} target="_blank" rel="noopener" className={adminButtonClasses("secondary")}>
                  Etiketi İndir (SVG)
                </a>
              ) : null}
            </div>
            {testOrder ? (
              <p className="mt-3 text-sm font-medium text-[#92400e]">{TEST_ORDER_SHIPPING_NOTE}</p>
            ) : !order.shipping_provider_order_id && status !== "confirmed" && status !== "preparing" ? (
              <p className="mt-3 text-xs text-[var(--admin-muted)]">
                Otomatik gönderim sipariş &quot;Onaylandı&quot; durumuna geçince çalışır; barkod &quot;Hazırlanıyor&quot; sekmesindeki &quot;Kargoya
                Hazırla&quot; ile üretilir.
              </p>
            ) : null}

            {canEditShipping ? (
              <form action={updateShippingInfo} className="mt-4 space-y-3 border-t border-[var(--admin-border)] pt-4">
                <div>
                  <label htmlFor="carrier" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
                    Kargo Firması
                  </label>
                  <input id="carrier" name="carrier" type="text" defaultValue={order.carrier ?? ""} className={`${adminFieldClasses} w-full`} />
                </div>
                <div>
                  <label htmlFor="trackingNumber" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
                    Takip Numarası
                  </label>
                  <input id="trackingNumber" name="trackingNumber" type="text" defaultValue={order.tracking_number ?? ""} className={`${adminFieldClasses} w-full`} />
                </div>
                {order.shipped_at ? <p className="text-xs text-[var(--admin-muted)]">Kargoya veriliş: {new Date(order.shipped_at).toLocaleString("tr-TR")}</p> : null}
                <PendingSubmitButton label="Kargo Bilgisini Kaydet" pendingLabel="Kaydediliyor…" className={adminButtonClasses("secondary")} />
              </form>
            ) : (
              <p className="mt-4 border-t border-[var(--admin-border)] pt-4 text-xs text-[var(--admin-muted)]">
                Kargo bilgisi, sipariş &quot;Kargoya Verildi&quot; durumuna geçtiğinde buradan girilebilir.
              </p>
            )}
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
