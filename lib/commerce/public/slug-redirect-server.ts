import "server-only";

import { createSupabasePublicClient } from "@/lib/supabase/public";

/**
 * Saglamlik 2 - kayit bulunamayan urun/kategori slug'i ESKI bir adres mi?
 * Evetse guncel slug'i doner (RPC: resolve_store_slug_redirect, migration 0058;
 * hedef pasif / magaza yayinda degilse DB zaten null doner). Hata olursa null:
 * sayfa eskisi gibi 404'e duser, asla firlatmaz.
 */
export async function resolveSlugRedirect(
  storeId: string,
  entityType: "product" | "category",
  slug: string,
): Promise<string | null> {
  const client = createSupabasePublicClient();
  const { data, error } = await client.rpc("resolve_store_slug_redirect", {
    p_store_id: storeId,
    p_entity_type: entityType,
    p_slug: slug,
  });
  if (error) {
    console.error("[commerce/public] resolveSlugRedirect failed:", error.message);
    return null;
  }
  return data ?? null;
}
