import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStoreEditorAccess } from "@/lib/auth/require-store-access";
import { getCurrentMemberships } from "@/lib/auth/get-memberships";
import { isStoreAdminTierRole } from "@/lib/auth/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStoreSubscribers } from "@/lib/commerce/subscribers";
import { countDiscountUsageForAdmin } from "@/lib/commerce/discounts";
import { formatPrice } from "@/lib/utils/format-price";
import type { CustomerDiscountType, CustomerDiscountValueType } from "@/lib/supabase/types";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { NoticeBox } from "@/components/dashboard/ui/notice-box";
import { StatusPill, type StatusPillVariant } from "@/components/dashboard/ui/status-pill";
import { adminButtonClasses } from "@/components/dashboard/ui/button-classes";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "@/components/dashboard/marketing/discount-messages";
import { DISCOUNT_STATE_LABELS, discountState, discountValueLabel, recipientFieldsForRow, type DiscountState } from "@/components/dashboard/marketing/discounts-view";
import { activeTools, NO_TRACKING } from "@/lib/tracking/store-tracking";
import { createDiscountAction, deactivateDiscountAction } from "../subscribers/actions";
import { DiscountCreateForm, type RecipientOption } from "./discount-create-form";

interface DiscountListRow {
  id: string;
  store_customer_id: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  discount_type: CustomerDiscountType;
  code: string | null;
  value_type: CustomerDiscountValueType;
  value: number;
  is_active: boolean;
  max_uses: number | null;
  min_order_amount: number | null;
  expires_at: string | null;
  created_at: string;
}

interface TrackingFlags {
  meta_enabled: boolean | null;
  meta_pixel_id: string | null;
  ga4_enabled: boolean | null;
  ga4_measurement_id: string | null;
  google_ads_enabled: boolean | null;
  google_ads_id: string | null;
}

/** Module-level helper, NOT inlined into the component body (react-hooks/purity). */
function getNow(): Date {
  return new Date();
}

function formatTrDate(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" });
}

const DISCOUNT_PILL_VARIANT: Record<DiscountState, StatusPillVariant> = {
  active: "success",
  expired: "warning",
  inactive: "neutral",
};

/**
 * Pazarlama: indirim listesi, indirim oluşturma ve takip özeti. Müşteriler
 * sayfasıyla aynı katman (requireStoreEditorAccess); oluşturma ve devre dışı
 * bırakma yalnız store_admin+ için görünür (işlemler zaten requireStoreAdminAccess
 * ile korunur — görünürlük yetki vermez).
 */
export default async function StoreMarketingPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
  searchParams: Promise<{ success?: string; error?: string; yeni?: string }>;
}) {
  const { customerId, storeId } = await params;
  const sp = await searchParams;
  const { user, isAdmin, customerId: storeCustomerId } = await requireStoreEditorAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id, name").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  const memberships = await getCurrentMemberships(user.id);
  const canAdminister = isAdmin || memberships.some((m) => m.customerId === storeCustomerId && isStoreAdminTierRole(m.role));

  const [allSubscribers, realSubscribers, { data: discountRows }, trackingResult] = await Promise.all([
    getStoreSubscribers(supabase, storeId),
    getStoreSubscribers(supabase, storeId, { excludeTest: true }),
    supabase
      .from("customer_discounts")
      .select("id, store_customer_id, guest_email, guest_phone, discount_type, code, value_type, value, is_active, max_uses, min_order_amount, expires_at, created_at")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false }),
    supabase
      .from("store_tracking_settings")
      .select("meta_enabled, meta_pixel_id, ga4_enabled, ga4_measurement_id, google_ads_enabled, google_ads_id")
      .eq("store_id", storeId)
      .maybeSingle(),
  ]);

  const discounts = (discountRows ?? []) as DiscountListRow[];
  const usageById = new Map(await Promise.all(discounts.map(async (d) => [d.id, await countDiscountUsageForAdmin(supabase, d.id)] as const)));

  const subscriberByStoreCustomerId = new Map(
    allSubscribers.filter((row) => row.storeCustomerId).map((row) => [row.storeCustomerId as string, row]),
  );

  const realKeys = new Set(realSubscribers.map((row) => row.key));
  const recipients: RecipientOption[] = [];
  for (const row of allSubscribers) {
    const fields = recipientFieldsForRow(row);
    if (!fields) continue;
    const contact = row.email ?? row.phone ?? "—";
    const test = realKeys.has(row.key) ? "" : " (test)";
    recipients.push({ value: row.key, fields, label: `${row.name || "—"} · ${contact} · ${row.kind === "registered" ? "Üye" : "Misafir"}${test}` });
  }

  const tracking = (trackingResult.error ? null : trackingResult.data) as TrackingFlags | null;
  // Vitrin ve Takip sayfasıyla aynı kural (activeTools); kayıt yok / okuma hatası = hepsi kapalı.
  const tools = activeTools(
    tracking
      ? {
          ...NO_TRACKING,
          metaPixelId: tracking.meta_pixel_id,
          metaEnabled: tracking.meta_enabled === true,
          ga4MeasurementId: tracking.ga4_measurement_id,
          ga4Enabled: tracking.ga4_enabled === true,
          googleAdsId: tracking.google_ads_id,
          googleAdsEnabled: tracking.google_ads_enabled === true,
        }
      : NO_TRACKING,
  );
  const trackingRows = [
    { label: "Meta Pixel", on: tools.meta },
    { label: "Google Analytics 4", on: tools.ga4 },
    { label: "Google Ads", on: tools.ads },
  ];
  const anyTrackingOn = tools.any;

  const now = getNow();
  const storeBase = `/dashboard/customers/${customerId}/stores/${storeId}`;
  const marketingHref = `${storeBase}/marketing`;
  const showForm = canAdminister && sp.yeni === "1";

  const createDiscount = createDiscountAction.bind(null, customerId, storeId);

  function recipientLabel(d: DiscountListRow): string {
    if (d.store_customer_id) {
      const match = subscriberByStoreCustomerId.get(d.store_customer_id);
      if (!match) return "Kayıtlı üye";
      return [match.name, match.email].filter(Boolean).join(" · ") || "Kayıtlı üye";
    }
    return d.guest_email ?? d.guest_phone ?? "—";
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Pazarlama"
        back={{ href: storeBase, label: store.name }}
        actions={
          canAdminister ? (
            <Link href={`${marketingHref}?yeni=1`} className={adminButtonClasses("primary")}>
              + İndirim oluştur
            </Link>
          ) : null
        }
      />

      {sp.success && SUCCESS_MESSAGES[sp.success] ? <NoticeBox tone="success">{SUCCESS_MESSAGES[sp.success]}</NoticeBox> : null}
      {sp.error && ERROR_MESSAGES[sp.error] ? <NoticeBox tone="danger">{ERROR_MESSAGES[sp.error]}</NoticeBox> : null}

      {showForm ? (
        <AdminCard title="İndirim oluştur">
          <DiscountCreateForm action={createDiscount} recipients={recipients} returnTo={marketingHref} cancelHref={marketingHref} />
        </AdminCard>
      ) : null}

      <AdminCard title="İndirimler" padded={false}>
        {discounts.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-[var(--admin-muted)]">Henüz indirim yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="text-xs text-[var(--admin-muted)]">
                <tr className="border-b border-[var(--admin-border-soft)]">
                  <th scope="col" className="py-2.5 pr-3 pl-5 font-medium">Kod</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Değer</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Alıcı</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Kullanım</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Min. sepet</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Bitiş</th>
                  <th scope="col" className="py-2.5 pr-5 pl-3 font-medium">Durum</th>
                </tr>
              </thead>
              <tbody>
                {discounts.map((d) => {
                  const state = discountState(d, now);
                  return (
                    <tr key={d.id} className="border-b border-[var(--admin-border-soft)] align-top last:border-b-0">
                      <td className="py-3 pr-3 pl-5 text-[var(--admin-text)]">
                        {d.discount_type === "code" ? <span className="font-mono">{d.code}</span> : "Otomatik"}
                      </td>
                      <td className="px-3 py-3 font-medium whitespace-nowrap text-[var(--admin-text)]">{discountValueLabel(d)}</td>
                      <td className="px-3 py-3 text-[var(--admin-text)]">{recipientLabel(d)}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-[var(--admin-text)]">
                        {usageById.get(d.id) ?? 0} / {d.max_uses ?? "∞"}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[var(--admin-text)]">
                        {d.min_order_amount !== null ? formatPrice(Number(d.min_order_amount)) : "—"}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[var(--admin-text)]">{d.expires_at ? formatTrDate(d.expires_at) : "—"}</td>
                      <td className="py-3 pr-5 pl-3">
                        <div className="space-y-2">
                          <StatusPill variant={DISCOUNT_PILL_VARIANT[state]}>{DISCOUNT_STATE_LABELS[state]}</StatusPill>
                          {canAdminister && d.is_active ? (
                            <details className="text-xs">
                              <summary className="admin-focus cursor-pointer rounded text-[var(--admin-muted)] hover:underline">Devre dışı bırak</summary>
                              <form action={deactivateDiscountAction.bind(null, customerId, storeId, d.id)} className="mt-2 grid max-w-xs gap-2">
                                <input type="hidden" name="returnTo" value={marketingHref} />
                                <p className="text-[var(--admin-muted)]">Bu kod artık kullanılamaz; geçmiş siparişler etkilenmez.</p>
                                <button type="submit" className={adminButtonClasses("danger")}>
                                  Devre dışı bırak
                                </button>
                              </form>
                            </details>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <AdminCard title="Takip ve reklam">
        <ul className="divide-y divide-[var(--admin-border-soft)] text-sm">
          {trackingRows.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-[var(--admin-text)]">{row.label}</span>
              <StatusPill variant={row.on ? "success" : "neutral"}>{row.on ? "Açık" : "Kapalı"}</StatusPill>
            </li>
          ))}
          <li className="flex items-center justify-between gap-3 py-2.5">
            <span className="text-[var(--admin-text)]">Çerez bandı</span>
            <StatusPill variant={anyTrackingOn ? "info" : "neutral"}>{anyTrackingOn ? "Gösteriliyor" : "Gizli"}</StatusPill>
          </li>
        </ul>
        {canAdminister ? (
          <p className="mt-3 text-sm">
            <Link href={`${storeBase}/tracking`} className="admin-focus rounded text-[var(--admin-text)] underline">
              Kodları düzenle →
            </Link>
          </p>
        ) : null}
      </AdminCard>
    </div>
  );
}
