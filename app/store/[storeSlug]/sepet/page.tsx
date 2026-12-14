import { getOrderBankTransferDetails, storeHasBankTransferDetails } from "@/lib/commerce/payments/bank-transfer-server";
import { notFound } from "next/navigation";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { createSupabaseStorefrontServerClient } from "@/lib/supabase/storefront-server";
import { storefrontDisplayClasses } from "@/lib/utils/storefront-typography";
import { StoreContainer } from "@/components/commerce/public/store-container";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isCardPaymentEnabled } from "@/lib/integrations/store-payment-integration";
import { CARD_PAYMENT_METHOD } from "@/lib/validation/order";
import { CartList } from "./cart-list";
import { getShippingFeeSettings } from "@/lib/commerce/public/shipping-fee-settings";
import { orderGrandTotal } from "@/lib/commerce/shipping-fee";
import type { CompletedOrderSummary, InitialCustomer, SavedAddress } from "./checkout-form";
import { checkoutRequiresLegalAcceptance, getPublishedLegalDocuments } from "@/lib/legal/store-legal";
import { getOrderLegalAcceptance, orderContractHref } from "@/lib/legal/order-acceptance";
import { storeBase } from "@/lib/sites/store-href";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Faz 22 — odeme/[orderId] sayfasından /sepet'e geri dönüş:
 * ?siparis=<order uuid>&odeme=basarili (kart ödendi) ya da &odeme=yontem
 * (müşteri başka yönteme geçti). Sipariş uuid'si tahmin edilemez; yine de
 * SUNUCUDA doğrulanır: mağaza eşleşmeli ve iddia edilen durum DB'de
 * gerçekten böyle olmalı (ödendi / yöntem artık kart değil). Aksi hâlde
 * null → normal sepet görünümü, hiçbir başarı ekranı gösterilmez.
 */
async function loadCompletedOrder(storeId: string, storeSlug: string, sp: { siparis?: string; odeme?: string }): Promise<CompletedOrderSummary | null> {
  const orderId = sp.siparis;
  if (!orderId || !UUID_PATTERN.test(orderId) || (sp.odeme !== "basarili" && sp.odeme !== "yontem")) return null;

  const admin = createSupabaseAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("order_number, status, payment_status, payment_method, subtotal, discount_amount, discount_code, shipping_fee, cod_fee, payment_discount_amount, payment_discount_percent, customer_user_id")
    .eq("id", orderId)
    .eq("store_id", storeId)
    .maybeSingle();
  if (!order) return null;

  const paidByCard = order.payment_method === CARD_PAYMENT_METHOD && order.payment_status === "paid";
  if (sp.odeme === "basarili" && !paidByCard) return null;
  if (sp.odeme === "yontem" && order.payment_method === CARD_PAYMENT_METHOD) return null;

  // Faz 33 — onaylanan sözleşme bağlantısı (kayıt varsa). Sipariş uuid'si +
  // mağaza + durum yukarıda sunucuda doğrulandı; misafire 2 saatlik imzalı jeton.
  const acceptance = await getOrderLegalAcceptance(storeId, orderId);
  const {
    data: { user },
  } = await (await createSupabaseStorefrontServerClient()).auth.getUser();
  const isMember = Boolean(user && order.customer_user_id === user.id);
  const { data: itemRows } = await admin
    .from("order_items")
    .select("product_name, variant_label, pattern_name, quantity, created_at")
    .eq("order_id", orderId)
    .eq("store_id", storeId)
    .order("created_at", { ascending: true });

  return {
    orderNumber: order.order_number,
    discountAmount: Number(order.discount_amount) > 0 ? Number(order.discount_amount) : null,
    discountCode: order.discount_code,
    // Faz 31 — başarı ekranında kalem kalem tutar.
    shippingFee: Number(order.shipping_fee),
    codFee: Number(order.cod_fee),
    paymentDiscount: Number(order.payment_discount_amount ?? 0),
    paymentDiscountPercent: order.payment_discount_percent === null ? null : Number(order.payment_discount_percent),
    total: orderGrandTotal(order),
    paidByCard,
    contractUrl: acceptance ? orderContractHref(storeSlug, storeId, orderId, isMember) : null,
    orderId,
    // Faz 40 (ek) — kart siparişi Havale'ye çevrildiyse mağazanın hesap bilgileri (varsa).
    bankTransfer: await getOrderBankTransferDetails(storeId, { paymentMethod: order.payment_method, paymentStatus: order.payment_status, status: order.status }),
    items: (itemRows ?? []).map((row) => ({ name: row.product_name, variantLabel: row.variant_label, patternName: row.pattern_name, quantity: row.quantity })),
  };
}

/**
 * FAZ 5.1 — pre-fills checkout step 1 for a signed-in customer. email
 * comes straight from the session. Reads through the plain cookie-bound
 * client, relying on migration 0031's `store_customers_select_self` /
 * `orders_select_own_customer` RLS policies — not the admin client.
 *
 * FAZ 5.1b — fallback chain, not a straight replacement: store_customers
 * (the account's own profile, collected at signup — see hesap/actions.ts)
 * is checked FIRST for name/address; the customer's most recent order IN
 * THIS STORE is the fallback for whichever fields store_customers doesn't
 * have. Two cases land in that fallback: (1) phone, which store_customers
 * never collects at all (see migration 0032's own comment — signup asks
 * for name+address, not phone); (2) a store_customers row created by
 * ensureStoreCustomerLink from a plain login rather than a signup (e.g.
 * "same account, second store" — see that function's own comment), which
 * has no profile fields to fall back FROM in the first place. A guest, or
 * a customer with neither a profile nor a prior order here, simply gets
 * empty strings, same as before this phase existed.
 */
/**
 * FAZ 6.2 — `savedAddresses` is a SEPARATE, additive data source from
 * `initialCustomer` above (migration 0033's store_customer_addresses,
 * not store_customers/orders) — checkout-form.tsx decides how the two
 * interact (a saved address, if any default exists, takes priority over
 * the plain profile/last-order fallback for the ADDRESS fields
 * specifically). Ordered default-first, then newest-first, so
 * `savedAddresses[0]` is always the sensible "pick this one" default when
 * one exists. Empty for a guest or a customer with no saved addresses —
 * checkout-form.tsx shows no selector at all in that case, leaving Faz
 * 5.1b's own behavior completely unchanged, per this phase's own
 * explicit "bunu bozma" instruction.
 */
async function loadCheckoutPrefill(
  storeId: string,
): Promise<{ initialCustomer: InitialCustomer | null; savedAddresses: SavedAddress[] }> {
  const supabase = await createSupabaseStorefrontServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { initialCustomer: null, savedAddresses: [] };

  const [{ data: profile }, { data: lastOrder }, { data: addresses }] = await Promise.all([
    supabase
      .from("store_customers")
      .select("full_name, address_city, address_district, address_neighborhood, address_line")
      .eq("store_id", storeId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("orders")
      .select("customer_name, customer_phone, address_city, address_district, address_neighborhood, address_line")
      .eq("store_id", storeId)
      .eq("customer_user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("store_customer_addresses")
      .select("id, label, recipient_name, phone, address_city, address_district, address_neighborhood, address_line, is_default")
      .eq("store_id", storeId)
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  return {
    initialCustomer: {
      name: profile?.full_name ?? lastOrder?.customer_name ?? "",
      phone: lastOrder?.customer_phone ?? "",
      email: user.email ?? "",
      addressCity: profile?.address_city ?? lastOrder?.address_city ?? "",
      addressDistrict: profile?.address_district ?? lastOrder?.address_district ?? "",
      addressNeighborhood: profile?.address_neighborhood ?? lastOrder?.address_neighborhood ?? "",
      addressLine: profile?.address_line ?? lastOrder?.address_line ?? "",
    },
    savedAddresses: (addresses ?? []).map((address) => ({
      id: address.id,
      label: address.label,
      recipientName: address.recipient_name,
      phone: address.phone,
      addressCity: address.address_city,
      addressDistrict: address.address_district,
      addressNeighborhood: address.address_neighborhood,
      addressLine: address.address_line,
      isDefault: address.is_default,
    })),
  };
}

/**
 * FAZ 1 (mağaza sepeti/configurator) — cart page. This Server Component
 * only resolves the store (same notFound()-on-missing pattern every other
 * page under app/store/[storeSlug]/** already uses) — the actual cart
 * content is entirely client-side (localStorage via CartProvider, mounted
 * in the parent layout), so it's rendered by CartList, a colocated "use
 * client" component, same split as the rest of this codebase (e.g.
 * product-tabs.tsx next to its own page.tsx).
 *
 * Faz 12 devamı (Part B) — v2 koyu tema, SADECE görsel: sayfa zemini,
 * kart/sepet satırı/özet kutusu renkleri (cart-list.tsx, checkout-form.tsx'in
 * kendi çevresi — form alanları zaten önceki bir turda düzeltilmişti).
 * Breadcrumb/CTA bandı BİLEREK eklenmedi — checkout bir dönüşüm akışı,
 * dikkat dağıtıcı ekstra bağlantılar istenmedi (görevin kendi talimatı).
 */
export default async function StoreCartPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string }>;
  searchParams: Promise<{ siparis?: string; odeme?: string }>;
}) {
  const { storeSlug } = await params;
  const sp = await searchParams;

  const store = await getStoreBySlug(storeSlug);
  if (!store) notFound();

  const [{ initialCustomer, savedAddresses }, cardPaymentEnabled, completedOrder, shippingSettings, bankTransferAvailable] = await Promise.all([
    loadCheckoutPrefill(store.id),
    isCardPaymentEnabled(store.id),
    loadCompletedOrder(store.id, storeSlug, sp),
    getShippingFeeSettings(store.id),
    // Faz 40 (ek) — yalnız var/yok bilgisi (IBAN vitrine gitmez): "IBAN sipariş sonrası gösterilir" metni buna bağlı.
    storeHasBankTransferDetails(store.id),
  ]);
  // Faz 33 — iki metin de yayımlanmışsa ödeme adımında onay zorunlu.
  const legalDocuments = await getPublishedLegalDocuments(store.id);
  const legal = {
    required: checkoutRequiresLegalAcceptance(legalDocuments),
    kvkkHref: legalDocuments.has("privacy_kvkk") ? `${storeBase(storeSlug)}/kvkk` : null,
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <StoreContainer className="py-10">
        <h1 className={`${storefrontDisplayClasses} text-2xl font-bold tracking-tight text-[#F5F5F5]`}>Sepetim</h1>
        <CartList
          storeSlug={storeSlug}
          initialCustomer={initialCustomer}
          savedAddresses={savedAddresses}
          cardPaymentEnabled={cardPaymentEnabled}
          completedOrder={completedOrder}
          shippingSettings={shippingSettings}
          legal={legal}
          bankTransferAvailable={bankTransferAvailable}
        />
      </StoreContainer>
    </div>
  );
}
