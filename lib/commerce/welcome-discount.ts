import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { shouldGrantWelcomeDiscount, welcomeDiscountPercentFromSettings, welcomeDiscountRow } from "@/lib/commerce/welcome-discount-rules";

/**
 * Vitrin V2 — hoş geldin indirimi veri erişimi (kurallar:
 * lib/commerce/welcome-discount-rules.ts). Service-role yalnız şu iki işte
 * kullanılır ve her sorgu store_id ile süzülür:
 *  - store_settings.customer_settings'ten yalnız yüzdenin okunması (gizli
 *    olmayan bir sayı; vitrin header'ı ve kayıt sayfası gösterir),
 *  - customer_discounts satırının açılması (tabloya istemci yazamaz).
 */

/** Mağazanın hoş geldin indirimi yüzdesi; ayar yok/okunamaz → 0 (gösterilmez, verilmez). */
export async function getWelcomeDiscountPercent(storeId: string): Promise<number> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("store_settings").select("customer_settings").eq("store_id", storeId).maybeSingle();
  if (error) {
    console.error("[welcome-discount] settings read failed:", error.message);
    return 0;
  }
  return welcomeDiscountPercentFromSettings(data?.customer_settings);
}

/**
 * Mağaza müşterisi satırı İLK KEZ oluştuğunda çağrılır (ensureStoreCustomerLink).
 * İdempotent: aynı müşteriye ikinci hoş geldin satırı açılmaz. Hata fırlatmaz —
 * üyelik/giriş akışını hiçbir koşulda bozmaz.
 */
export async function grantWelcomeDiscountIfNew(input: {
  storeId: string;
  storeCustomerId: string;
  userId: string;
  isNewCustomer: boolean;
}): Promise<void> {
  if (!input.isNewCustomer) return;
  try {
    const percent = await getWelcomeDiscountPercent(input.storeId);
    if (percent <= 0) return;
    const admin = createSupabaseAdminClient();
    const { data: existing, error: existingError } = await admin
      .from("customer_discounts")
      .select("id")
      .eq("store_id", input.storeId)
      .eq("store_customer_id", input.storeCustomerId)
      .eq("discount_type", "auto")
      .eq("created_by", input.userId)
      .limit(1);
    if (existingError) {
      console.error("[welcome-discount] existing lookup failed:", existingError.message);
      return;
    }
    if (!shouldGrantWelcomeDiscount({ percent, isNewCustomer: input.isNewCustomer, alreadyGranted: (existing ?? []).length > 0 })) return;
    const { error } = await admin.from("customer_discounts").insert(welcomeDiscountRow({ ...input, percent }));
    if (error) console.error("[welcome-discount] grant failed:", error.message);
  } catch (error) {
    console.error("[welcome-discount] grant crashed:", error instanceof Error ? error.message : String(error));
  }
}
