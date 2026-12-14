import { notFound } from "next/navigation";
import { orderGrandTotal } from "@/lib/commerce/shipping-fee";
import Link from "next/link";
import { requireStoreEditorAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/config/env";
import { formatPrice } from "@/lib/utils/format-price";
import { toIlikePattern, toSafeOrValue } from "@/lib/utils/postgrest-search";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_BADGE_VARIANT,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_BADGE_VARIANT,
} from "@/lib/commerce/order-status-labels";
import {
  bulkUpdateOrdersAction,
  bulkAdvanceOrderStatusAction,
  bulkPrepareForShipmentAction,
  retryShipmentPushAction,
} from "./actions";
import { SelectAllCheckbox } from "./select-all-checkbox";
import { OrderBulkSubmitButton } from "./order-bulk-submit-button";
import { BASIT_KARGO_STRATEGY_HANDLERS, getHandlers, type BasitKargoHandler } from "@/lib/integrations/basit-kargo";
import { getShippingIntegrationSecrets } from "@/lib/integrations/store-shipping-integration";
import type { OrderStatus, PaymentStatus, ShippingSyncStatus } from "@/lib/supabase/types";
import { CARD_PAYMENT_METHOD } from "@/lib/validation/order";
import { summarizeOrderItems, type OrderItemSummaryRow } from "@/lib/commerce/order-item-summary";
import { patternLabel } from "@/lib/commerce/patterns";
import {
  BANK_TRANSFER_METHOD,
  ORDERS_TABS,
  activeOrdersTab,
  hasExtraFilters,
  ordersHref,
  parseOrderSearch,
  parseOrdersFilters,
  tabOverrides,
  type OrdersFilters,
  type OrdersTab,
} from "@/components/dashboard/orders/orders-filters";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { AdminTabs } from "@/components/dashboard/ui/admin-tabs";
import { NoticeBox } from "@/components/dashboard/ui/notice-box";
import { StatusPill, toPillVariant } from "@/components/dashboard/ui/status-pill";
import { TestBadge } from "@/components/dashboard/ui/test-badge";
import { adminButtonClasses, adminFieldClasses } from "@/components/dashboard/ui/button-classes";

interface OrderRow {
  id: string;
  order_number: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  customer_name: string;
  customer_phone: string;
  subtotal: number;
  created_at: string;
  tracking_number: string | null;
  shipping_sync_status: ShippingSyncStatus;
  shipping_sync_error: string | null;
  payment_method: string | null;
  is_test: boolean;
}

/**
 * Bilinen filtre parametreleri components/dashboard/orders/orders-filters.ts'te
 * ayrıştırılır (parseOrdersFilters). Aşağıdakiler yalnız toplu işlem
 * action'larının redirect'inden gelen TEK SEFERLİK banner parametreleridir;
 * `ordersHref` bunları hiçbir bağlantıya taşımaz, banner bir sonraki
 * gezinmede kendiliğinden kaybolur.
 */
interface OrdersSearchParams {
  [key: string]: string | undefined;
  bulkUpdated?: string;
  bulkSkipped?: string;
  /** Faz 22 — onaylanan seçimde kart seçilmiş ama ödenmemiş sipariş sayısı (uyarı, engel değil). */
  cardUnpaidConfirmed?: string;
  /** Faz 20 — bulkPrepareForShipmentAction'ın (Basit Kargo) redirect'i. */
  shipmentCreated?: string;
  shipmentSkipped?: string;
  shipmentErrors?: string;
}

interface ShipmentPicker {
  handlers: BasitKargoHandler[];
  defaultDesi: number;
  /** Token yok / pasif — picker yine render edilir ama admin Kargo sayfasına yönlendirilir. */
  notConfigured: boolean;
  warning: string | null;
}

/**
 * Faz 20 — "Kargoya Hazırla" firma dropdown'u için Basit Kargo'dan canlı
 * firma listesi; Faz 21 — token artık mağaza kaydından (store_shipping_
 * integrations), desi varsayılanı da oradan. Token yoksa ya da API hata
 * verirse sayfa ÇÖKMEZ: liste boş kalır, ECONOMIC/FAST + küçük bir uyarı
 * (asıl net hata, butona basılınca action'dan banner olarak gelir).
 */
async function loadShipmentHandlers(storeId: string): Promise<ShipmentPicker> {
  const integration = await getShippingIntegrationSecrets(storeId);
  if (!integration?.apiToken || !integration.isActive) {
    return { handlers: [], defaultDesi: integration?.defaultDesi ?? 1, notConfigured: true, warning: null };
  }
  try {
    return { handlers: await getHandlers(integration.apiToken), defaultDesi: integration.defaultDesi, notConfigured: false, warning: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "bilinmeyen hata";
    return { handlers: [], defaultDesi: integration.defaultDesi, notConfigured: false, warning: `Kargo firması listesi alınamadı: ${message}` };
  }
}

const PAGE_SIZE = 20;

const ORDER_COLUMNS =
  "id, order_number, status, payment_status, customer_name, customer_phone, subtotal, discount_amount, shipping_fee, cod_fee, payment_discount_amount, created_at, tracking_number, shipping_sync_status, shipping_sync_error, payment_method, is_test";

function formatOrderDate(iso: string): string {
  return new Date(iso).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/**
 * Siparişler listesi — Admin Yenileme Faz 2 (tasarım "A1"): başlık, durum
 * sekmeleri (sayaçlı), tek satır filtre (arama + ödeme durumu + tarih + test
 * gizle), toplu işlem çubuğu ve tablo. Veri akışı ve sunucu işlemleri
 * (actions.ts) DEĞİŞMEDİ; yalnız çağrıldıkları yer ve görünüm değişti.
 * JS gerektirmeyen GET filtreleri + offset/limit sayfalama (bu kod tabanının
 * "az JS" varsayılanı) korunur.
 *
 * requireStoreEditorAccess (viewer DEĞİL) — migration 0029'un RLS'iyle aynı:
 * siparişler müşteri kişisel verisi (telefon/adres/e-posta) taşır.
 *
 * Sekme sayaçları ayrı, hafif `count` sorgularıdır (yalnız mağaza + "test
 * gizle" uygulanır; arama/tarih filtresi uygulanmaz): "şu an kaç sipariş bu
 * adımda bekliyor" sorusunu cevaplar.
 */
export default async function StoreOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
  searchParams: Promise<OrdersSearchParams>;
}) {
  const { customerId, storeId } = await params;
  const sp = await searchParams;
  await requireStoreEditorAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase
    .from("stores")
    .select("id, name")
    .eq("id", storeId)
    .eq("customer_id", customerId)
    .maybeSingle();
  if (!store) notFound();
  // Faz 29 — toplu işlem onay metninde müşteri adı (yanlış müşteride işlem yapılmasın).
  const { data: scopeCustomer } = await supabase.from("customers").select("name").eq("id", customerId).maybeSingle();
  const scopeLabel = `${scopeCustomer?.name ?? "?"} · ${store.name}`;

  const filters: OrdersFilters = parseOrdersFilters(sp);
  const activeTab = activeOrdersTab(filters);
  const search = parseOrderSearch(filters.q);
  const page = filters.page;
  const offset = (page - 1) * PAGE_SIZE;
  const storeBase = `/dashboard/customers/${customerId}/stores/${storeId}`;
  const basePath = `${storeBase}/orders`;

  let query = supabase.from("orders").select(ORDER_COLUMNS, { count: "exact" }).eq("store_id", storeId);

  if (filters.status) query = query.eq("status", filters.status);
  // "Havale bekleyen": Havale/EFT + ödenmemiş + iptal edilmemiş.
  if (filters.transfer === "unpaid") query = query.eq("payment_method", BANK_TRANSFER_METHOD).eq("payment_status", "unpaid").neq("status", "cancelled");
  if (filters.paymentStatus) query = query.eq("payment_status", filters.paymentStatus);
  // yyyy-mm-dd değerleri — `to` günün tamamını kapsar (yalın tarih o günün
  // 00:00'ı sayılır; `<=` tek başına aynı gün verilen siparişleri dışarıda bırakırdı).
  if (filters.from) query = query.gte("created_at", filters.from);
  if (filters.to) query = query.lte("created_at", `${filters.to}T23:59:59.999`);
  // Faz 22 — "Ödeme bekleyen kart siparişleri": kart seçilmiş, henüz ödenmemiş.
  if (filters.card === "pending") query = query.eq("payment_method", CARD_PAYMENT_METHOD).eq("payment_status", "unpaid");
  if (filters.hideTest) query = query.eq("is_test", false);
  // Arama (Faz 2, yeni): sipariş no / telefon ya da ad / e-posta. Terim
  // toIlikePattern + toSafeOrValue ile kaçırılır; mağaza filtresi yukarıda
  // ayrı bir .eq olduğu için arama başka mağazaya taşamaz.
  if (search?.kind === "digits") {
    const conditions: string[] = [];
    if (search.orderNumber !== null) conditions.push(`order_number.eq.${search.orderNumber}`);
    if (search.phoneFragment) conditions.push(`customer_phone.ilike.${toSafeOrValue(toIlikePattern(search.phoneFragment))}`);
    if (conditions.length > 0) query = query.or(conditions.join(","));
  } else if (search?.kind === "text") {
    const value = toSafeOrValue(toIlikePattern(search.term));
    query = query.or(`customer_name.ilike.${value},customer_email.ilike.${value}`);
  }

  // Sekme sayaçları (yalnız `counted` sekmeler) + bekleyen iptal/iade talepleri.
  const countFor = (tab: OrdersTab) => {
    let counter = supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", storeId);
    if (tab.status) counter = counter.eq("status", tab.status);
    if (tab.transfer) counter = counter.eq("payment_method", BANK_TRANSFER_METHOD).eq("payment_status", "unpaid").neq("status", "cancelled");
    if (filters.hideTest) counter = counter.eq("is_test", false);
    return counter;
  };
  const countedTabs = ORDERS_TABS.filter((tab) => tab.counted);

  const [{ data: orders, count }, pendingReturns, ...tabCounts] = await Promise.all([
    query.order("created_at", { ascending: false }).range(offset, offset + PAGE_SIZE - 1),
    // Eski sekme şeridindeki "İptal & İade" rozeti: aksiyon bekleyen talepler.
    supabase.from("order_returns").select("id", { count: "exact", head: true }).eq("store_id", storeId).in("status", ["requested", "received"]),
    ...countedTabs.map((tab) => countFor(tab)),
  ]);
  const countByTab = new Map(countedTabs.map((tab, index) => [tab.key, tabCounts[index]?.count ?? 0]));
  const pendingReturnCount = pendingReturns.count ?? 0;

  const rows = (orders ?? []) as OrderRow[];
  const totalCount = count ?? 0;

  // Faz 25 — her satırda ürün + renk özeti (sayfadaki siparişler için TEK sorgu).
  const { data: itemRows } =
    rows.length > 0
      ? await supabase
          .from("order_items")
          .select("order_id, product_name, variant_label, pattern_name, quantity, created_at")
          .in(
            "order_id",
            rows.map((r) => r.id),
          )
          .eq("store_id", storeId)
          .order("created_at", { ascending: true })
      : { data: [] as (OrderItemSummaryRow & { order_id: string; pattern_name: string | null })[] };
  const itemsByOrder = new Map<string, OrderItemSummaryRow[]>();
  // Desen seçici — desenli satırların "Desen: <ad>" etiketi; yalnız bu listede
  // (kargo içerik adı summarizeOrderItems'ı kullanır ve desen İÇERMEZ).
  const patternsByOrder = new Map<string, string[]>();
  for (const item of itemRows ?? []) {
    itemsByOrder.set(item.order_id, [...(itemsByOrder.get(item.order_id) ?? []), item]);
    const label = patternLabel(item.pattern_name);
    if (label) patternsByOrder.set(item.order_id, [...new Set([...(patternsByOrder.get(item.order_id) ?? []), label])]);
  }
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  // Toplu işlemler: admin hangi durum sekmesini açmışsa, o akışın bir
  // sonraki adımına özel TEK bir hızlı buton gösterilir. returnPath, toplu
  // aksiyonun redirect'le geri döneceği, o anki filtreleri KORUYAN adres —
  // ordersHref banner parametrelerini hiç taşımadığı için banner bir
  // sonraki gezinmede kendiliğinden kaybolur.
  const returnPath = ordersHref(basePath, filters);
  type QuickAction = { label: string; action: (formData: FormData) => Promise<void> };
  let quickAction: QuickAction | null = null;
  if (filters.status === "pending") {
    quickAction = {
      label: "Toplu Onayla",
      action: bulkAdvanceOrderStatusAction.bind(null, customerId, storeId, "pending", "confirmed", returnPath),
    };
  } else if (filters.status === "confirmed") {
    quickAction = {
      label: "Toplu Hazırlanıyor Yap",
      action: bulkAdvanceOrderStatusAction.bind(null, customerId, storeId, "confirmed", "preparing", returnPath),
    };
  } else if (filters.status === "preparing") {
    quickAction = {
      label: "Kargoya Hazırla",
      action: bulkPrepareForShipmentAction.bind(null, customerId, storeId, returnPath),
    };
  } else if (filters.status === "shipped") {
    quickAction = {
      label: "Toplu Tamamlandı Yap",
      action: bulkAdvanceOrderStatusAction.bind(null, customerId, storeId, "shipped", "completed", returnPath),
    };
  }

  // Faz 20 — sadece "Hazırlanıyor" sekmesinde (Kargoya Hazırla görünürken)
  // Basit Kargo'ya gidilir; diğer sekmelerde hiçbir dış istek yapılmaz.
  const shipmentPicker = filters.status === "preparing" ? await loadShipmentHandlers(storeId) : null;
  const shippingSettingsPath = `${storeBase}/shipping`;

  // Faz 37 Kısım E — e-posta sağlayıcısı bağlı değilse e-postalar gitmez; admin bilsin. Anahtarın kendisi okunmaz/gösterilmez.
  const emailConnected = Boolean(serverEnv.resendApiKey);
  const extraFilters = hasExtraFilters(filters);
  const clearHref = ordersHref(basePath, { hideTest: false, page: 1, status: filters.status, transfer: filters.transfer });

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Siparişler"
        meta={
          pendingReturnCount > 0 ? (
            <Link href={`${storeBase}/returns`} className="admin-focus rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-xs font-medium text-[#92400e] hover:underline">
              {pendingReturnCount} iptal/iade talebi bekliyor →
            </Link>
          ) : null
        }
      />

      {!emailConnected ? (
        <NoticeBox tone="warning">
          <strong>E-posta bağlı değil.</strong> Müşterilere sipariş, kargo ve iptal/iade e-postaları gitmiyor.
        </NoticeBox>
      ) : null}

      {/* Toplu durum değiştirme action'larının redirect'inden gelen tek seferlik sonuç banner'ı. */}
      {sp.bulkUpdated !== undefined || sp.bulkSkipped !== undefined ? (
        <NoticeBox tone="warning">
          {sp.bulkUpdated} sipariş güncellendi
          {Number(sp.bulkSkipped ?? 0) > 0 ? `, ${sp.bulkSkipped} sipariş değişmeden kaldı.` : "."}
        </NoticeBox>
      ) : null}

      {/* Faz 22 — kart seçilmiş ama ÖDENMEMİŞ sipariş onaylandı: uyarı, engel değil (otomatik kargo gönderimi de tetiklenmiştir). */}
      {Number(sp.cardUnpaidConfirmed ?? 0) > 0 ? (
        <NoticeBox tone="danger">
          Dikkat: onaylanan siparişlerden {sp.cardUnpaidConfirmed} tanesi kart ile ödenecekti ama ödeme henüz alınmadı. Kargoya vermeden önce
          ödemeyi kontrol edin.
        </NoticeBox>
      ) : null}

      {/*
        Faz 20 — Basit Kargo sonucu. Başarı sayısı + atlananlar + Basit
        Kargo'nun siparişe özel hata mesajları (AYNEN, sessizce yutulmadan).
        Durum 'shipped'e ilerlemediği için siparişler hâlâ bu sekmede görünür.
      */}
      {sp.shipmentCreated !== undefined ? (
        <NoticeBox tone={sp.shipmentErrors ? "danger" : "success"}>
          <p>
            {sp.shipmentCreated} sipariş Basit Kargo&apos;ya iletildi
            {Number(sp.shipmentSkipped ?? 0) > 0 ? `, ${sp.shipmentSkipped} sipariş atlandı (uygun durumda değil, zaten Basit Kargo'da ya da test siparişi).` : "."}
          </p>
          {sp.shipmentErrors ? (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {sp.shipmentErrors.split(" | ").map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
        </NoticeBox>
      ) : null}

      <AdminTabs
        label="Sipariş durumları"
        activeKey={activeTab}
        tabs={ORDERS_TABS.map((tab) => ({
          key: tab.key,
          label: tab.label,
          href: ordersHref(basePath, filters, tabOverrides(tab)),
          count: tab.counted ? countByTab.get(tab.key) : undefined,
        }))}
      />

      <AdminCard>
        {/* Tek GET formu: etkin sekme gizli alanla korunur, filtrelemek sayfa 1'e döner. */}
        <form method="get" action={basePath} className="flex flex-wrap items-end gap-3">
          {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
          {filters.transfer ? <input type="hidden" name="transfer" value={filters.transfer} /> : null}
          {filters.card ? <input type="hidden" name="card" value={filters.card} /> : null}
          <div className="min-w-[220px] flex-1">
            <label htmlFor="orders-q" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
              Ara
            </label>
            <input id="orders-q" name="q" type="search" defaultValue={filters.q ?? ""} placeholder="Sipariş no, ad, telefon, e-posta…" autoComplete="off" className={`${adminFieldClasses} w-full`} />
          </div>
          <div>
            <label htmlFor="orders-paymentStatus" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
              Ödeme durumu
            </label>
            <select id="orders-paymentStatus" name="paymentStatus" defaultValue={filters.paymentStatus ?? ""} className={adminFieldClasses}>
              <option value="">Tümü</option>
              {PAYMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {PAYMENT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="orders-from" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
              Başlangıç
            </label>
            <input id="orders-from" name="from" type="date" defaultValue={filters.from ?? ""} className={adminFieldClasses} />
          </div>
          <div>
            <label htmlFor="orders-to" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
              Bitiş
            </label>
            <input id="orders-to" name="to" type="date" defaultValue={filters.to ?? ""} className={adminFieldClasses} />
          </div>
          <label className="flex min-h-10 items-center gap-2 text-sm text-[var(--admin-text)]">
            <input type="checkbox" name="hideTest" value="1" defaultChecked={filters.hideTest} className="h-4 w-4 rounded border-[var(--admin-border)]" />
            Test siparişlerini gizle
          </label>
          <button type="submit" className={adminButtonClasses("secondary")}>
            Filtrele
          </button>
          {extraFilters ? (
            <Link href={clearHref} className="admin-focus inline-flex min-h-10 items-center rounded text-sm text-[var(--admin-muted)] underline-offset-2 hover:underline">
              Temizle
            </Link>
          ) : null}
          {/* Faz 22 — tek tıkla "kart seçilmiş, ödeme bekleyen" filtresi (diğer filtreler sıfırlanır). */}
          <Link
            href={`${basePath}?card=pending`}
            aria-current={filters.card === "pending" ? "true" : undefined}
            className={`admin-focus basis-full rounded text-xs underline-offset-2 hover:underline ${filters.card === "pending" ? "font-semibold text-[#991b1b]" : "text-[var(--admin-muted)]"}`}
          >
            Ödeme bekleyen kart siparişleri →
          </Link>
        </form>
      </AdminCard>

      {rows.length === 0 ? (
        <AdminCard>
          <p className="text-sm text-[var(--admin-muted)]">
            {extraFilters || filters.status || filters.transfer ? "Bu filtreyle sipariş bulunamadı." : "Henüz sipariş yok."}
          </p>
          {extraFilters || filters.status || filters.transfer ? (
            <Link href={basePath} className="admin-focus mt-2 inline-flex min-h-10 items-center rounded text-sm text-[var(--admin-text)] underline underline-offset-2">
              Filtreleri temizle
            </Link>
          ) : null}
        </AdminCard>
      ) : (
        /**
         * Toplu seçim/işlem: filtre formundan (yukarıda, method="get") AYRI bir
         * <form> (POST/server action), satır onay kutuları + "tümünü seç" +
         * toplu işlem çubuğu. Varsayılan form action'ı genel
         * bulkUpdateOrdersAction; duruma özel hızlı buton (varsa) kendi
         * formAction'ıyla AYNI seçimi (orderIds) FARKLI bir server action'a
         * yönlendirir — gizli alan/JS durumu gerekmez.
         */
        <form action={bulkUpdateOrdersAction.bind(null, customerId, storeId, returnPath)}>
          <AdminCard padded={false}>
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--admin-border)] px-4 py-3 text-sm text-[var(--admin-muted)]">
              <label className="flex min-h-10 items-center gap-2">
                <SelectAllCheckbox />
                <span>Tümünü seç</span>
              </label>
              <select name="targetStatus" defaultValue="" aria-label="Seçilenlerin durumunu değiştir" className={adminFieldClasses}>
                <option value="" disabled>
                  Durumu değiştir…
                </option>
                {ORDER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {ORDER_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
              <OrderBulkSubmitButton label="Uygula" pendingLabel="Uygulanıyor…" variant="outline" scopeLabel={scopeLabel} />
              {shipmentPicker ? (
                /*
                  Faz 20 — Kargoya Hazırla'nın iki ek alanı, AYNI formun içinde
                  (orderIds ile birlikte submit olur): firma/strateji seçimi
                  (GET /handlers'tan canlı + ECONOMIC/FAST) ve parti geneli tek
                  bir desi/kg değeri (yanlış ağırlık gönderip fark faturası
                  gelmesin diye admin'den sorulur).
                */
                <>
                  <select name="handlerCode" defaultValue="ECONOMIC" aria-label="Kargo firması" className={adminFieldClasses}>
                    {BASIT_KARGO_STRATEGY_HANDLERS.map((handler) => (
                      <option key={handler.code} value={handler.code}>
                        {handler.name}
                      </option>
                    ))}
                    {shipmentPicker.handlers.map((handler) => (
                      <option key={handler.code} value={handler.code}>
                        {handler.name}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5">
                    <span>Desi/kg</span>
                    <input name="desiKg" type="number" min={0.1} max={500} step={0.1} defaultValue={shipmentPicker.defaultDesi} className={`${adminFieldClasses} w-20`} />
                  </label>
                </>
              ) : null}
              {quickAction ? (
                <OrderBulkSubmitButton scopeLabel={scopeLabel} label={quickAction.label} pendingLabel="Uygulanıyor…" variant="primary" formAction={quickAction.action} />
              ) : null}
              {shipmentPicker?.notConfigured ? (
                <span className="basis-full text-xs text-[#92400e]">
                  Kargo entegrasyonu bağlı değil —{" "}
                  <Link href={shippingSettingsPath} className="underline underline-offset-2">
                    Kargo Entegrasyonu
                  </Link>{" "}
                  sayfasından Basit Kargo API anahtarını girin.
                </span>
              ) : null}
              {shipmentPicker?.warning ? <span className="basis-full text-xs text-[#92400e]">{shipmentPicker.warning}</span> : null}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="text-xs text-[var(--admin-muted)]">
                  <tr className="border-b border-[var(--admin-border)]">
                    <th scope="col" className="w-10 py-2.5 pr-1 pl-4 font-medium">
                      <span className="sr-only">Seç</span>
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Sipariş
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Tarih
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Müşteri
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Ürünler
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Ödeme
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Kargo
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Durum
                    </th>
                    <th scope="col" className="py-2.5 pr-4 pl-3 text-right font-medium">
                      Tutar
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((order) => {
                    const detailHref = `${basePath}/${order.id}`;
                    return (
                      <tr key={order.id} className="border-b border-[var(--admin-border-soft)] align-top last:border-b-0 hover:bg-[#fafafa]">
                        <td className="py-3 pr-1 pl-4">
                          <input type="checkbox" name="orderIds" value={order.id} aria-label={`#${order.order_number} seç`} className="h-4 w-4 rounded border-[var(--admin-border)]" />
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className="flex items-center gap-2">
                            <Link href={detailHref} className="admin-focus rounded font-semibold text-[var(--admin-text)] underline-offset-2 hover:underline">
                              #{order.order_number}
                            </Link>
                            {order.is_test ? <TestBadge /> : null}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-[var(--admin-muted)]">{formatOrderDate(order.created_at)}</td>
                        <td className="px-3 py-3">
                          <span className="block text-[var(--admin-text)]">{order.customer_name}</span>
                          <span className="block text-xs text-[var(--admin-muted)]">{order.customer_phone}</span>
                        </td>
                        <td className="max-w-[280px] px-3 py-3 text-xs text-[var(--admin-muted)]">
                          {itemsByOrder.has(order.id) ? summarizeOrderItems(itemsByOrder.get(order.id) ?? [], 140) : "—"}
                          {patternsByOrder.has(order.id) ? (
                            <span data-order-list-pattern className="mt-0.5 block font-medium text-[var(--admin-text)]">
                              {(patternsByOrder.get(order.id) ?? []).join(", ")}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-3">
                          <span className="block text-xs text-[var(--admin-muted)]">{order.payment_method ?? "—"}</span>
                          <span className="mt-1 block">
                            {order.payment_method === CARD_PAYMENT_METHOD && order.payment_status === "unpaid" && order.status !== "cancelled" ? (
                              <StatusPill variant="danger">Kart · ödeme bekliyor</StatusPill>
                            ) : (
                              <StatusPill variant={toPillVariant(PAYMENT_STATUS_BADGE_VARIANT[order.payment_status])}>{PAYMENT_STATUS_LABELS[order.payment_status]}</StatusPill>
                            )}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          {/* Faz 21 — Basit Kargo senkron durumu: failed → kırmızı rozet + Tekrar Gönder, barkod varsa takip no, barkodsuz sent → "Basit Kargo'da". */}
                          {order.shipping_sync_status === "failed" ? (
                            <StatusPill variant="danger" title={order.shipping_sync_error ?? undefined}>
                              Kargoya gönderilemedi
                            </StatusPill>
                          ) : order.tracking_number ? (
                            <span className="font-mono text-xs text-[var(--admin-text)]">{order.tracking_number}</span>
                          ) : order.shipping_sync_status === "sent" ? (
                            <span className="text-xs text-[var(--admin-muted)]">Basit Kargo&apos;da</span>
                          ) : (
                            <span className="text-xs text-[var(--admin-muted)]">—</span>
                          )}
                          {order.shipping_sync_status === "failed" && order.status !== "cancelled" && order.status !== "completed" ? (
                            /*
                              Faz 21 — "Tekrar Gönder": aynı toplu formun içinde ayrı bir
                              formAction. Sunucu bileşeninde satır başına bir kez bind
                              edilir; action formData'yı yok sayar, sadece bu orderId'yi gönderir.
                            */
                            <button
                              type="submit"
                              formAction={retryShipmentPushAction.bind(null, customerId, storeId, order.id, returnPath)}
                              className="admin-focus mt-1.5 block rounded-md border border-[#fecaca] px-2 py-1 text-xs text-[#991b1b] hover:bg-[#fee2e2]"
                            >
                              Tekrar Gönder
                            </button>
                          ) : null}
                        </td>
                        <td className="px-3 py-3">
                          <StatusPill variant={toPillVariant(ORDER_STATUS_BADGE_VARIANT[order.status])}>{ORDER_STATUS_LABELS[order.status]}</StatusPill>
                        </td>
                        <td className="py-3 pr-4 pl-3 text-right font-medium whitespace-nowrap text-[var(--admin-text)]">{formatPrice(orderGrandTotal(order))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </AdminCard>
        </form>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm text-[var(--admin-muted)]">
          <span>
            Sayfa {page} / {totalPages} ({totalCount} sipariş)
          </span>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Link href={ordersHref(basePath, filters, { page: page - 1 })} className={adminButtonClasses("secondary")}>
                ← Önceki
              </Link>
            ) : (
              <span className={`${adminButtonClasses("secondary")} pointer-events-none opacity-40`}>← Önceki</span>
            )}
            {page < totalPages ? (
              <Link href={ordersHref(basePath, filters, { page: page + 1 })} className={adminButtonClasses("secondary")}>
                Sonraki →
              </Link>
            ) : (
              <span className={`${adminButtonClasses("secondary")} pointer-events-none opacity-40`}>Sonraki →</span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
