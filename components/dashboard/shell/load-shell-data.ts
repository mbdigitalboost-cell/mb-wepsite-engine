import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAdminMembership, type Membership } from "@/lib/auth/get-memberships";
import { storeMemberCustomerIds } from "@/lib/auth/dashboard-home";
import { findStoreSiteBySlug } from "@/lib/sites/registry";
import type { ShellData, ShellStore, ShellWebsite } from "./switcher-model";

/**
 * Admin Yenileme Faz 1 — KABUK VERİSİ (sunucu). Üst çubuktaki değiştirici ve
 * sol menüdeki "bekleyen sipariş" rozeti için gereken her şey tek yerde:
 * kullanıcının görebildiği mağazalar/siteler, mağazanın adı, rengi, yayın
 * sitesi ve bekleyen sipariş sayısı.
 *
 * - KULLANICI OTURUMLU istemciyle okunur (RLS); service-role kullanılmaz.
 *   Ek olarak üyeliğe göre burada da süzülür: mağaza kullanıcısına başka
 *   müşterinin satırı hiç gönderilmez.
 * - Sorgular paralel çalışır. Bir sorgu hata verirse o kısım BOŞ kalır ve
 *   panel açılmaya devam eder (görünmez olur; yetki vermez).
 * - Kök layout'ta çağrılır: oturum yüklemesinde ve her sunucu işleminden
 *   (revalidatePath) sonra tazelenir; yalnız sayfa gezinmesinde tazelenmez.
 *   Bu yüzden rozet kısa süre eski kalabilir (bilinçli kabul); Siparişler
 *   sayfasının kendisi her zaman tazedir.
 */
export async function loadShellData(memberships: readonly Membership[], userEmail: string | null): Promise<ShellData> {
  const isAdmin = isAdminMembership([...memberships]);
  const allowedCustomerIds: string[] | "all" = isAdmin ? "all" : storeMemberCustomerIds(memberships);
  const empty: ShellData = { isAdmin, userEmail, allowedCustomerIds, stores: [], websites: [] };
  if (allowedCustomerIds !== "all" && allowedCustomerIds.length === 0) return empty;

  const allowed = (customerId: string) => allowedCustomerIds === "all" || allowedCustomerIds.includes(customerId);

  try {
    const supabase = await createSupabaseServerClient();
    const [storesResult, customersResult, websitesResult, brandingResult] = await Promise.all([
      supabase.from("stores").select("id, customer_id, name, slug"),
      supabase.from("customers").select("id, name"),
      supabase.from("websites").select("customer_id, domain"),
      supabase.from("store_branding").select("store_id, accent_color, primary_color"),
    ]);

    for (const [label, result] of [
      ["stores", storesResult],
      ["customers", customersResult],
      ["websites", websitesResult],
      ["store_branding", brandingResult],
    ] as const) {
      if (result.error) console.error(`[admin-shell] ${label} okunamadı:`, result.error.message);
    }

    const customerNames = new Map((customersResult.data ?? []).map((row) => [row.id, row.name]));
    const colors = new Map((brandingResult.data ?? []).map((row) => [row.store_id, row.accent_color ?? row.primary_color ?? null]));
    const storeRows = (storesResult.data ?? []).filter((row) => allowed(row.customer_id));

    // Bekleyen siparişler: yalnız görülen mağazalar için; sayım JS'te.
    const pending = new Map<string, number>();
    if (storeRows.length > 0) {
      const { data: pendingRows, error: pendingError } = await supabase
        .from("orders")
        .select("store_id")
        .eq("status", "pending")
        .in(
          "store_id",
          storeRows.map((row) => row.id),
        );
      if (pendingError) console.error("[admin-shell] bekleyen siparişler okunamadı:", pendingError.message);
      for (const row of pendingRows ?? []) pending.set(row.store_id, (pending.get(row.store_id) ?? 0) + 1);
    }

    const stores: ShellStore[] = storeRows.map((row) => ({
      storeId: row.id,
      customerId: row.customer_id,
      customerName: customerNames.get(row.customer_id) ?? "",
      storeName: row.name,
      siteUrl: findStoreSiteBySlug(row.slug)?.canonicalOrigin ?? null,
      color: colors.get(row.id) ?? null,
      pendingCount: pending.get(row.id) ?? 0,
    }));

    const websites: ShellWebsite[] = (websitesResult.data ?? [])
      .filter((row) => allowed(row.customer_id))
      .map((row) => ({ customerId: row.customer_id, customerName: customerNames.get(row.customer_id) ?? "", domain: row.domain }));

    return { ...empty, stores, websites };
  } catch (error) {
    console.error("[admin-shell] kabuk verisi yüklenemedi:", error instanceof Error ? error.message : "unknown");
    return empty;
  }
}
