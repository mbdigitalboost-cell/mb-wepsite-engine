import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/utils/format-price";
import { LOW_STOCK_THRESHOLD } from "@/lib/commerce/inventory";
// Faz 30 — net tutar tanımı satış raporuyla ortak (lib/commerce/returns/amounts.ts).
import { orderNetAmount } from "@/lib/commerce/returns/amounts";
import { ORDER_STATUS_LABELS, ORDER_STATUS_BADGE_VARIANT } from "@/lib/commerce/order-status-labels";
import { BANK_TRANSFER_METHOD } from "@/lib/commerce/payments/bank-transfer";
import type { OrderStatus } from "@/lib/supabase/types";
import { buildTodayTasks, greetingFor, type TodayTask } from "@/components/dashboard/home/today-tasks";
import { loadProductIssues } from "@/components/dashboard/products/load-product-issues";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { StatusPill, toPillVariant } from "@/components/dashboard/ui/status-pill";
import { TestBadge } from "@/components/dashboard/ui/test-badge";

/** Module-level helper, NOT inlined into the component body — react-hooks/purity flags a direct `Date.now()` call inside a component/hook's own render path as an impure-during-render call, even in an async Server Component that only ever runs once per request. Hoisting the impure call into its own plain function (never itself a component/hook) satisfies the rule without any behavior change. */
function getNow(): Date {
  return new Date();
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/** Bugünün tarihi Türkiye saatiyle, uzun biçimde ("29 Kasım 2026"). */
const TODAY_FORMAT = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" });

const TASK_DOT: Record<TodayTask["tone"], string> = {
  warning: "bg-[#f59e0b]",
  danger: "bg-[#dc2626]",
  info: "bg-[#3b82f6]",
};

/**
 * Mağaza ana sayfası (Admin Yenileme Faz 4): selamlama, "Bugün yapılacaklar",
 * dört özet kutusu, son siparişler ve katalog özeti.
 *
 * Okuma erişimi `requireStoreAccess` (store_viewer+). Sayımların hepsi
 * kullanıcının kendi oturumuyla (RLS) ve `store_id` filtresiyle okunur;
 * okunamayan tablo (ör. görüntüleyici için siparişler, iadeler, yasal
 * metinler) hata vermez, sayı 0'a düşer. Bu sayfada veri değiştiren form
 * yoktur: mağaza adı/adresi ve pasifleştirme Ayarlar sayfasındadır.
 */
export default async function StoreDetailPage({
  params,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
}) {
  const { customerId, storeId } = await params;
  await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();

  const head = { count: "exact", head: true } as const;
  const [
    { data: store },
    { data: orderRows },
    { data: recentOrders },
    { count: pendingOrders },
    { count: pendingTestOrders },
    { count: unpaidTransfers },
    { count: openReturns },
    { count: failedShipments },
    issuesByProduct,
    { count: lowStock },
    { count: outOfStock },
    { data: legalRows },
    { count: totalProductCount },
    { count: activeProductCount },
    { count: categoryCount },
    { count: brandCount },
    { count: registeredCustomerCount },
  ] = await Promise.all([
    supabase.from("stores").select("id, name, status").eq("id", storeId).eq("customer_id", customerId).maybeSingle(),
    // Özet kutuları: test siparişleri HARİÇ.
    supabase.from("orders").select("status, subtotal, discount_amount, created_at").eq("store_id", storeId).eq("is_test", false),
    // Son siparişler: test dahil (rozetle işaretlenir).
    supabase
      .from("orders")
      .select("id, order_number, status, customer_name, subtotal, discount_amount, is_test")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(5),
    // "Bugün yapılacaklar" sayıları — hedef sayfalardaki filtrelerle aynı kurallar.
    supabase.from("orders").select("id", head).eq("store_id", storeId).eq("status", "pending"),
    supabase.from("orders").select("id", head).eq("store_id", storeId).eq("status", "pending").eq("is_test", true),
    supabase.from("orders").select("id", head).eq("store_id", storeId).eq("payment_method", BANK_TRANSFER_METHOD).eq("payment_status", "unpaid").neq("status", "cancelled"),
    supabase.from("order_returns").select("id", head).eq("store_id", storeId).in("status", ["requested", "received"]),
    supabase.from("orders").select("id", head).eq("store_id", storeId).eq("shipping_sync_status", "failed").not("status", "in", "(cancelled,completed)"),
    loadProductIssues(supabase, storeId),
    supabase.from("products").select("id", head).eq("store_id", storeId).eq("track_inventory", true).gt("stock", 0).lte("stock", LOW_STOCK_THRESHOLD),
    supabase.from("products").select("id", head).eq("store_id", storeId).eq("track_inventory", true).eq("stock", 0),
    supabase.from("store_legal_documents").select("kind, version, reviewed_by_lawyer").eq("store_id", storeId),
    supabase.from("products").select("id", head).eq("store_id", storeId),
    supabase.from("products").select("id", head).eq("store_id", storeId).eq("is_active", true),
    supabase.from("categories").select("id", head).eq("store_id", storeId),
    supabase.from("brands").select("id", head).eq("store_id", storeId),
    supabase.from("store_customers").select("id", head).eq("store_id", storeId),
  ]);

  if (!store) notFound();

  const now = getNow();
  const basePath = `/dashboard/customers/${customerId}/stores/${storeId}`;

  // Yasal metinler: her türün SON sürümü, hukukçu kontrolü işaretlenmemişse sayılır.
  const latestLegalByKind = new Map<string, { version: number; reviewed: boolean }>();
  for (const row of legalRows ?? []) {
    const current = latestLegalByKind.get(row.kind);
    if (!current || row.version > current.version) latestLegalByKind.set(row.kind, { version: row.version, reviewed: row.reviewed_by_lawyer });
  }
  const unreviewedLegalDocs = [...latestLegalByKind.values()].filter((doc) => !doc.reviewed).length;

  const issueLists = [...issuesByProduct.values()];
  const tasks = buildTodayTasks(
    {
      pendingOrders: pendingOrders ?? 0,
      pendingTestOrders: pendingTestOrders ?? 0,
      unpaidTransfers: unpaidTransfers ?? 0,
      openReturns: openReturns ?? 0,
      failedShipments: failedShipments ?? 0,
      incompleteProducts: issueLists.length,
      invalidBarcodes: issueLists.filter((issues) => issues.includes("invalid-barcode")).length,
      lowStock: lowStock ?? 0,
      outOfStock: outOfStock ?? 0,
      unreviewedLegalDocs,
    },
    basePath,
  );

  // Özet kutuları (test hariç). Net tutar = subtotal - discount_amount (satış raporuyla aynı tanım).
  let pendingCount = 0;
  let pendingAmount = 0;
  let completedCount = 0;
  let completedAmount = 0;
  let last30DaysCount = 0;
  const thirtyDaysAgoMs = now.getTime() - THIRTY_DAYS_MS;

  for (const row of orderRows ?? []) {
    const net = orderNetAmount(Number(row.subtotal), Number(row.discount_amount ?? 0));
    if (row.status === "pending") {
      pendingCount += 1;
      pendingAmount += net;
    }
    if (row.status === "completed") {
      completedCount += 1;
      completedAmount += net;
    }
    if (new Date(row.created_at).getTime() >= thirtyDaysAgoMs) {
      last30DaysCount += 1;
    }
  }

  // "Düşük stok" bu sayfadaki eski tanımıyla aynı kalır: stok takibi açık ve stok eşiğin altında (tükenenler dahil).
  const lowStockProductCount = (lowStock ?? 0) + (outOfStock ?? 0);

  type StatTone = "neutral" | "warning" | "success";
  const toneClasses: Record<StatTone, string> = {
    neutral: "border-[var(--admin-border)] bg-[var(--admin-surface)]",
    warning: "border-[#fcd34d] bg-[#fffbeb]",
    success: "border-[#86efac] bg-[#f0fdf4]",
  };
  const toneValueClasses: Record<StatTone, string> = {
    neutral: "text-[var(--admin-text)]",
    warning: "text-[#92400e]",
    success: "text-[#166534]",
  };

  const statCards: Array<{ key: string; label: string; value: string; sub: string; href: string; tone: StatTone }> = [
    {
      key: "pending",
      label: "Bekleyen sipariş",
      value: String(pendingCount),
      sub: formatPrice(pendingAmount),
      href: `${basePath}/orders?status=pending`,
      tone: pendingCount > 0 ? "warning" : "neutral",
    },
    {
      key: "completed",
      label: "Tamamlanan gelir",
      value: formatPrice(completedAmount),
      sub: `${completedCount} sipariş`,
      href: `${basePath}/orders?status=completed`,
      tone: "success",
    },
    {
      key: "last30",
      label: "Son 30 gün",
      value: String(last30DaysCount),
      sub: "sipariş",
      href: `${basePath}/orders`,
      tone: "neutral",
    },
    {
      key: "products",
      label: "Ürünler",
      value: `${activeProductCount ?? 0}/${totalProductCount ?? 0}`,
      sub: lowStockProductCount > 0 ? `${lowStockProductCount} düşük stok` : "stok yeterli",
      href: `${basePath}/products`,
      tone: lowStockProductCount > 0 ? "warning" : "neutral",
    },
  ];

  const catalogSummary = [
    { label: "Kategori", value: categoryCount ?? 0 },
    { label: "Marka", value: brandCount ?? 0 },
    { label: "Kayıtlı müşteri", value: registeredCustomerCount ?? 0 },
    { label: "Düşük stok", value: lowStockProductCount },
  ];

  return (
    <div className="space-y-4">
      <div>
        <AdminPageHeader
          title={greetingFor(now)}
          meta={<StatusPill variant={store.status === "active" ? "success" : "neutral"}>{store.status === "active" ? "Aktif" : "Pasif"}</StatusPill>}
        />
        <p className="mt-1 text-sm text-[var(--admin-muted)]">
          {store.name} · {TODAY_FORMAT.format(now)}
        </p>
      </div>

      <AdminCard title="Bugün yapılacaklar">
        {tasks.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-[#166534]">
            <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-[#dcfce7] text-xs font-bold">
              ✓
            </span>
            Her şey yolunda — bekleyen iş yok.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--admin-border-soft)]">
            {tasks.map((task) => (
              <li key={task.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                <span className="flex min-w-0 items-center gap-2.5 text-sm text-[var(--admin-text)]">
                  <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${TASK_DOT[task.tone]}`} />
                  {task.text}
                </span>
                <Link href={task.href} className="admin-focus inline-flex min-h-8 items-center rounded text-sm font-medium text-[var(--admin-text)] underline underline-offset-2 hover:text-black">
                  {task.cta} →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      <div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((card) => (
            <Link key={card.key} href={card.href} className={`admin-focus block rounded-xl border p-5 transition-colors hover:border-[var(--admin-muted)] ${toneClasses[card.tone]}`}>
              <p className="text-xs font-medium text-[var(--admin-muted)]">{card.label}</p>
              <p className={`mt-1 text-2xl font-semibold ${toneValueClasses[card.tone]}`}>{card.value}</p>
              <p className="mt-1 text-xs text-[var(--admin-muted)]">{card.sub}</p>
            </Link>
          ))}
        </div>
        <p className="mt-2 text-xs text-[var(--admin-muted)]">Test siparişleri hariç.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
        <AdminCard
          title="Son siparişler"
          actions={
            <Link href={`${basePath}/orders`} className="admin-focus rounded text-xs text-[var(--admin-muted)] underline-offset-2 hover:text-[var(--admin-text)] hover:underline">
              Tümünü gör →
            </Link>
          }
        >
          {!recentOrders || recentOrders.length === 0 ? (
            <p className="text-sm text-[var(--admin-muted)]">Henüz sipariş yok.</p>
          ) : (
            <ul className="divide-y divide-[var(--admin-border-soft)]">
              {recentOrders.map((order) => {
                const net = orderNetAmount(Number(order.subtotal), Number(order.discount_amount ?? 0));
                const status = order.status as OrderStatus;
                return (
                  <li key={order.id}>
                    <Link
                      href={`${basePath}/orders/${order.id}`}
                      className="admin-focus flex flex-wrap items-center justify-between gap-2 rounded py-2.5 text-sm hover:bg-[var(--admin-border-soft)]"
                    >
                      <span className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="font-medium text-[var(--admin-text)]">#{order.order_number}</span>
                        <span className="text-[var(--admin-muted)]">{order.customer_name}</span>
                        {order.is_test ? <TestBadge /> : null}
                      </span>
                      <span className="flex items-center gap-3 text-xs text-[var(--admin-muted)]">
                        {formatPrice(net)}
                        <StatusPill variant={toPillVariant(ORDER_STATUS_BADGE_VARIANT[status])}>{ORDER_STATUS_LABELS[status]}</StatusPill>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </AdminCard>

        <AdminCard title="Katalog özeti">
          <dl className="space-y-2.5">
            {catalogSummary.map((item) => (
              <div key={item.label} className="flex items-center justify-between text-sm">
                <dt className="text-[var(--admin-muted)]">{item.label}</dt>
                <dd className="font-medium text-[var(--admin-text)]">{item.value}</dd>
              </div>
            ))}
          </dl>
        </AdminCard>
      </div>
    </div>
  );
}
