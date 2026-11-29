import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStoreEditorAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStoreSubscribers, type SubscriberRow } from "@/lib/commerce/subscribers";
import { countDiscountUsageForAdmin } from "@/lib/commerce/discounts";
import { formatPrice } from "@/lib/utils/format-price";
import { serverEnv } from "@/lib/config/env";
import {
  createDiscountAction,
  deactivateDiscountAction,
  sendSubscriberEmailAction,
  sendSubscriberWhatsappAction,
} from "./actions";
import { DiscountValueFields } from "./discount-value-fields";
import { DiscountMinOrderField } from "./discount-min-order-field";
import type { CustomerDiscountType, CustomerDiscountValueType } from "@/lib/supabase/types";
import { loadMarketingConsentEvidence } from "@/lib/legal/admin-legal";
import { MARKETING_CONSENT_LABELS, marketingConsentStatus } from "@/lib/legal/marketing-consent";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { AdminTabs } from "@/components/dashboard/ui/admin-tabs";
import { NoticeBox } from "@/components/dashboard/ui/notice-box";
import { StatusPill, type StatusPillVariant } from "@/components/dashboard/ui/status-pill";
import { adminButtonClasses, adminFieldClasses } from "@/components/dashboard/ui/button-classes";
import { DISCOUNT_STATE_LABELS, discountState, discountValueLabel, type DiscountState } from "@/components/dashboard/marketing/discounts-view";
import {
  CUSTOMERS_TABS,
  activeCustomersTab,
  customersHref,
  hideTestFromParams,
  rowMatchesTab,
} from "@/components/dashboard/customers/customers-filters";

interface ActiveDiscountRow {
  id: string;
  store_customer_id: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  discount_type: CustomerDiscountType;
  code: string | null;
  value_type: CustomerDiscountValueType;
  value: number;
  /** Faz 12 devamı, migration 0037. NULL = sınırsız. */
  max_uses: number | null;
  /** Faz 12 devamı, migration 0037. NULL = şart yok. */
  min_order_amount: number | null;
  /** NULL = süresiz. */
  expires_at: string | null;
}

/** Module-level helper, NOT inlined into the component body (react-hooks/purity). */
function getNow(): Date {
  return new Date();
}

function formatTrDay(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric" });
}

const SUCCESS_MESSAGES: Record<string, string> = {
  "discount-created": "İndirim tanımlandı.",
  "discount-deactivated": "İndirim devre dışı bırakıldı.",
  "email-sent": "E-posta gönderildi.",
  "whatsapp-sent": "WhatsApp mesajı gönderildi.",
};

const ERROR_MESSAGES: Record<string, string> = {
  form: "Form eksik veya geçersiz.",
  "guest-auto": "Misafir bir abone için sadece \"kod\" tipi indirim tanımlanabilir (otomatik indirim, sadece kayıtlı hesaplar için).",
  "code-taken": "Bu kod bu mağazada zaten kullanılıyor, farklı bir kod deneyin.",
  "create-failed": "İndirim oluşturulamadı.",
  "deactivate-failed": "İndirim devre dışı bırakılamadı.",
  "email-not-sent": "E-posta gönderilemedi (sağlayıcı yapılandırılmamış olabilir).",
  recipient: "Alıcı bu mağazanın abonesi ya da sipariş vereni değil; mesaj gönderilmedi.",
  "no-consent": "Bu kişinin ticari ileti izni yok; kampanya mesajı gönderilmedi. Yalnız sipariş/hizmet bilgisi gönderecekseniz \"ticari ileti değildir\" kutusunu işaretleyin.",
  "whatsapp-not-sent": "WhatsApp mesajı gönderilemedi (sağlayıcı yapılandırılmamış olabilir).",
};

const DISCOUNT_PILL_VARIANT: Record<DiscountState, StatusPillVariant> = {
  active: "success",
  expired: "warning",
  inactive: "neutral",
};

const FIELD = `${adminFieldClasses} w-full`;
const TEXTAREA = `${adminFieldClasses.replace("h-10", "min-h-24 py-2")} w-full`;
const SUMMARY = "admin-focus cursor-pointer rounded text-[var(--admin-text)] hover:underline";
const SUB_FORM = "mt-3 grid gap-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3";
const LABEL = "mb-1 block text-[var(--admin-muted)]";

/**
 * GENEL admin özelliği — "Müşteriler" (eski adıyla Aboneler). Siparişler sayfasıyla
 * (../orders/page.tsx) aynı auth/route deseni: requireStoreEditorAccess (müşteri PII'si
 * taşıyor, aynı tier), aynı customerId/storeId scoping. Herhangi bir mağaza için
 * çalışır; hiçbir mağazaya özel şey yok.
 *
 * Liste + dedup mantığı lib/commerce/subscribers.ts'te. Test alıcıları varsayılan
 * olarak gizlidir (`?hideTest=0` gösterir); bu YALNIZ listeleme görünümüdür —
 * mesaj işlemleri (actions.ts) alıcı doğrulamasını her zaman TAM listeyle yapar.
 */
export default async function StoreSubscribersPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
  searchParams: Promise<{ success?: string; error?: string; indirim?: string; tab?: string; hideTest?: string }>;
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

  const hideTest = hideTestFromParams(sp);
  const activeTab = activeCustomersTab(sp);

  const [subscribers, { data: activeDiscountRows }] = await Promise.all([
    getStoreSubscribers(supabase, storeId, { excludeTest: hideTest }),
    supabase
      .from("customer_discounts")
      .select("id, store_customer_id, guest_email, guest_phone, discount_type, code, value_type, value, max_uses, min_order_amount, expires_at")
      .eq("store_id", storeId)
      .eq("is_active", true),
  ]);

  const activeDiscounts = (activeDiscountRows ?? []) as ActiveDiscountRow[];

  // Faz 12 devamı — "X/Y kullanıldı" için, sadece max_uses SET olan indirimler için sayım.
  const usageByDiscountId = new Map(
    await Promise.all(
      activeDiscounts
        .filter((d) => d.max_uses !== null)
        .map(async (d) => [d.id, await countDiscountUsageForAdmin(supabase, d.id)] as const),
    ),
  );

  const discountByStoreCustomerId = new Map(
    activeDiscounts.filter((d) => d.store_customer_id).map((d) => [d.store_customer_id as string, d]),
  );
  const discountByGuestKey = new Map(
    activeDiscounts
      .filter((d) => !d.store_customer_id)
      .map((d) => [(d.guest_phone ?? d.guest_email ?? "").toLowerCase(), d]),
  );

  function findDiscountFor(row: SubscriberRow): ActiveDiscountRow | null {
    if (row.kind === "registered" && row.storeCustomerId) {
      return discountByStoreCustomerId.get(row.storeCustomerId) ?? null;
    }
    const key = (row.phone ?? row.email ?? "").toLowerCase();
    return discountByGuestKey.get(key) ?? null;
  }

  const now = getNow();
  const storeBase = `/dashboard/customers/${customerId}/stores/${storeId}`;
  const pageHref = `${storeBase}/subscribers`;

  // Faz 33 — ticari elektronik ileti izni (siparişteki ayrı, opsiyonel onay; en son kayıt karar verir).
  const consentEvidence = await loadMarketingConsentEvidence(storeId);

  const emailConfigured = Boolean(serverEnv.resendApiKey);
  const whatsappConfigured = Boolean(serverEnv.metaWhatsappAccessToken && serverEnv.metaWhatsappPhoneNumberId);

  const createDiscount = createDiscountAction.bind(null, customerId, storeId);
  const deactivateDiscount = deactivateDiscountAction.bind(null, customerId, storeId);
  const sendEmail = sendSubscriberEmailAction.bind(null, customerId, storeId);
  const sendWhatsapp = sendSubscriberWhatsappAction.bind(null, customerId, storeId);

  const rows = subscribers.map((row) => {
    const discount = findDiscountFor(row);
    const state = discount ? discountState({ ...discount, is_active: true }, now) : null;
    const consent = marketingConsentStatus({ email: row.email, phone: row.phone }, consentEvidence);
    return { row, discount, state, consent };
  });
  const facts = (r: (typeof rows)[number]) => ({
    kind: r.row.kind,
    consentGranted: r.consent === "granted",
    hasExpiredDiscount: r.state === "expired",
  });
  const visibleRows = rows.filter((r) => rowMatchesTab(activeTab, facts(r)));

  const tabs = CUSTOMERS_TABS.map((tab) => ({
    key: tab.key,
    label: tab.label,
    href: customersHref(pageHref, { tab: tab.key, hideTest }),
    count: tab.key === "all" ? undefined : rows.filter((r) => rowMatchesTab(tab.key, facts(r))).length,
  }));

  const emptyMessage =
    activeTab === "all" && hideTest
      ? "Henüz gerçek müşteri yok. Test siparişlerinden gelen alıcıları görmek için 'Test alıcılarını göster'i açın."
      : "Bu sekmede kimse yok.";

  return (
    <div className="space-y-4">
      <AdminPageHeader title="Müşteriler" back={{ href: storeBase, label: store.name }} />
      <p className="text-sm text-[var(--admin-muted)]">
        Mağazanızdan alışveriş yapan ve üye olan kişiler. İndirim tanımlayabilir, bilgi ya da (izin verenlere) kampanya mesajı gönderebilirsiniz.
      </p>

      {!emailConfigured || !whatsappConfigured ? (
        <NoticeBox tone="info">
          {!emailConfigured ? "E-posta sağlayıcısı henüz yapılandırılmadı. " : ""}
          {!whatsappConfigured ? "WhatsApp sağlayıcısı henüz yapılandırılmadı." : ""}
        </NoticeBox>
      ) : null}

      {sp.success && SUCCESS_MESSAGES[sp.success] ? <NoticeBox tone="success">{SUCCESS_MESSAGES[sp.success]}</NoticeBox> : null}
      {sp.error ? <NoticeBox tone="danger">{ERROR_MESSAGES[sp.error] ?? "Bir hata oluştu."}</NoticeBox> : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <AdminTabs label="Müşteri sekmeleri" tabs={tabs} activeKey={activeTab} />
        </div>
        <Link
          href={customersHref(pageHref, { tab: activeTab, hideTest: !hideTest })}
          className="admin-focus inline-flex min-h-10 items-center gap-2 rounded-lg px-1 text-sm text-[var(--admin-text)]"
        >
          <span
            aria-hidden="true"
            className={`inline-flex h-4 w-4 items-center justify-center rounded border text-[11px] leading-none ${
              hideTest ? "border-[var(--admin-border)] bg-[var(--admin-surface)]" : "border-[var(--admin-text)] bg-[var(--admin-text)] text-white"
            }`}
          >
            {hideTest ? "" : "✓"}
          </span>
          Test alıcılarını göster
        </Link>
      </div>

      {visibleRows.length === 0 ? (
        <AdminCard>
          <p className="text-sm text-[var(--admin-muted)]">{emptyMessage}</p>
        </AdminCard>
      ) : (
        <AdminCard padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="text-xs text-[var(--admin-muted)]">
                <tr className="border-b border-[var(--admin-border-soft)]">
                  <th scope="col" className="py-2.5 pr-3 pl-4 font-medium">Ad</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">İletişim</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Tür</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Sipariş</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Harcama</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Ticari ileti</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">İndirim</th>
                  <th scope="col" className="py-2.5 pr-4 pl-3 font-medium">İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(({ row, discount, state, consent }) => (
                  <tr key={row.key} className="border-b border-[var(--admin-border-soft)] align-top last:border-b-0">
                    <td className="py-3 pr-3 pl-4 font-medium text-[var(--admin-text)]">{row.name || "(isim yok)"}</td>
                    <td className="px-3 py-3 text-xs text-[var(--admin-muted)]">
                      <div>{row.email ?? "-"}</div>
                      <div className="mt-0.5">{row.phone ?? "-"}</div>
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill variant="neutral">{row.kind === "registered" ? "Üye" : "Misafir"}</StatusPill>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[var(--admin-text)]">{row.orderCount}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-[var(--admin-text)]">{formatPrice(row.totalSpend)}</td>
                    <td className="px-3 py-3">
                      <StatusPill variant={consent === "granted" ? "success" : "warning"}>{MARKETING_CONSENT_LABELS[consent]}</StatusPill>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {discount && state ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-[var(--admin-text)]">{discountValueLabel(discount)}</span>
                            <StatusPill variant={DISCOUNT_PILL_VARIANT[state]}>{DISCOUNT_STATE_LABELS[state]}</StatusPill>
                          </div>
                          <p className="text-[var(--admin-muted)]">
                            {discount.discount_type === "code" ? `kod: ${discount.code}` : "otomatik"}
                            {discount.max_uses !== null ? <> · {usageByDiscountId.get(discount.id) ?? 0}/{discount.max_uses} kullanıldı</> : null}
                            {discount.min_order_amount !== null ? <> · {formatPrice(Number(discount.min_order_amount))} üzeri</> : null}
                            {discount.expires_at ? <> · bitiş: {formatTrDay(discount.expires_at)}</> : null}
                          </p>
                          <details>
                            <summary className={`${SUMMARY} text-[var(--admin-muted)]`}>Kaldır</summary>
                            <form action={deactivateDiscount.bind(null, discount.id)} className="mt-2 grid max-w-xs gap-2">
                              <input type="hidden" name="returnTo" value={pageHref} />
                              <p className="text-[var(--admin-muted)]">Bu kod artık kullanılamaz; geçmiş siparişler etkilenmez.</p>
                              <button type="submit" className={adminButtonClasses("danger")}>
                                Kaldır
                              </button>
                            </form>
                          </details>
                        </div>
                      ) : (
                        <span className="text-[var(--admin-muted)]">-</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 pl-3 text-xs">
                      <div className="grid w-72 gap-3">
                        {!discount ? (
                          <details>
                            <summary className={SUMMARY}>İndirim Tanımla</summary>
                            <form action={createDiscount} className={SUB_FORM}>
                              <input type="hidden" name="returnTo" value={pageHref} />
                              <input type="hidden" name="targetKind" value={row.kind} />
                              {row.kind === "registered" ? (
                                <input type="hidden" name="storeCustomerId" value={row.storeCustomerId ?? ""} />
                              ) : (
                                <>
                                  <input type="hidden" name="guestEmail" value={row.email ?? ""} />
                                  <input type="hidden" name="guestPhone" value={row.phone ?? ""} />
                                </>
                              )}
                              <div className="grid grid-cols-2 gap-2.5">
                                <select name="discountType" defaultValue="code" className={FIELD}>
                                  <option value="code">Kod tipi</option>
                                  {row.kind === "registered" ? <option value="auto">Otomatik</option> : null}
                                </select>
                                <DiscountValueFields />
                              </div>
                              <input name="code" type="text" placeholder="Kod (boş bırakılırsa otomatik üretilir)" className={FIELD} />

                              <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                  <label htmlFor={`maxUsesPreset-${row.key}`} className={LABEL}>
                                    Kullanım Sınırı
                                  </label>
                                  <select id={`maxUsesPreset-${row.key}`} name="maxUsesPreset" defaultValue="unlimited" className={FIELD}>
                                    <option value="unlimited">Sınırsız</option>
                                    <option value="1">1 kez</option>
                                    <option value="2">2 kez</option>
                                  </select>
                                </div>
                                <div>
                                  <label htmlFor={`maxUsesCustom-${row.key}`} className={LABEL}>
                                    veya özel sayı
                                  </label>
                                  <input
                                    id={`maxUsesCustom-${row.key}`}
                                    name="maxUsesCustom"
                                    type="number"
                                    min="1"
                                    step="1"
                                    placeholder="Örn. 10"
                                    className={FIELD}
                                  />
                                </div>
                              </div>

                              <div>
                                <label className={LABEL}>Minimum Sepet Tutarı</label>
                                <DiscountMinOrderField />
                              </div>

                              <div>
                                <label htmlFor={`expiresAt-${row.key}`} className={LABEL}>
                                  Son geçerlilik tarihi (opsiyonel)
                                </label>
                                <input id={`expiresAt-${row.key}`} name="expiresAt" type="date" className={FIELD} />
                              </div>
                              <button type="submit" className={adminButtonClasses("secondary")}>
                                Oluştur
                              </button>
                            </form>
                          </details>
                        ) : null}

                        <details>
                          <summary className={SUMMARY}>E-posta Gönder</summary>
                          {emailConfigured ? (
                            row.email ? (
                              <form action={sendEmail} className={SUB_FORM}>
                                <input type="hidden" name="to" value={row.email} />
                                <input name="subject" type="text" placeholder="Konu" required className={FIELD} />
                                <textarea name="message" placeholder="Mesaj" required rows={4} className={TEXTAREA} />
                                {consent !== "granted" ? (
                                  <label className="flex items-start gap-1.5 text-[var(--admin-muted)]">
                                    <input type="checkbox" name="nonCommercial" required className="mt-0.5" />
                                    <span>Bu mesaj ticari ileti değildir (yalnız sipariş / hizmet bilgisi). Kampanya ve indirim duyurusu bu kişiye gönderilemez.</span>
                                  </label>
                                ) : null}
                                <button type="submit" className={adminButtonClasses("secondary")}>
                                  Gönder
                                </button>
                              </form>
                            ) : (
                              <p className="mt-2 text-[var(--admin-muted)]">Bu abonenin e-posta adresi yok.</p>
                            )
                          ) : (
                            <p className="mt-2 text-[var(--admin-muted)]">E-posta sağlayıcısı henüz yapılandırılmadı.</p>
                          )}
                        </details>

                        <details>
                          <summary className={SUMMARY}>WhatsApp&apos;tan Mesaj At</summary>
                          {whatsappConfigured ? (
                            row.phone ? (
                              <form action={sendWhatsapp} className={SUB_FORM}>
                                <input type="hidden" name="to" value={row.phone} />
                                <textarea name="message" placeholder="Mesaj" required rows={4} className={TEXTAREA} />
                                {consent !== "granted" ? (
                                  <label className="flex items-start gap-1.5 text-[var(--admin-muted)]">
                                    <input type="checkbox" name="nonCommercial" required className="mt-0.5" />
                                    <span>Bu mesaj ticari ileti değildir (yalnız sipariş / hizmet bilgisi). Kampanya ve indirim duyurusu bu kişiye gönderilemez.</span>
                                  </label>
                                ) : null}
                                <button type="submit" className={adminButtonClasses("secondary")}>
                                  Gönder
                                </button>
                              </form>
                            ) : (
                              <p className="mt-2 text-[var(--admin-muted)]">Bu abonenin telefon numarası yok.</p>
                            )
                          ) : (
                            <p className="mt-2 text-[var(--admin-muted)]">WhatsApp sağlayıcısı henüz yapılandırılmadı.</p>
                          )}
                        </details>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
      )}
    </div>
  );
}
