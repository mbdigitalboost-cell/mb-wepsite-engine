import "server-only";

import { createSupabasePublicClient } from "@/lib/supabase/public";
import type { StorePattern } from "@/lib/commerce/patterns";

/**
 * Migration 0081 — mağazanın AKTİF desenleri, sıralı. RLS
 * (`store_patterns_select_public_active`) anon için zaten yalnız aktif
 * satırları ve herkese açık mağazayı döndürür; burada ayrıca store_id ve
 * is_active ile süzülür (Faz 29 kuralı: her sorgu mağaza filtresi taşır).
 *
 * Görsel adresi iki türden olabilir: sitenin kendi statik dosyası
 * ("/images/...", başlangıç desenleri) ya da panelden yüklenen depolama
 * adresi (https://...). İkisi de olduğu gibi kullanılır.
 *
 * Hata durumunda boş liste döner (vitrin kırılmaz). Desen isteyen bir değer
 * seçildiğinde liste boşsa sepete eklenemez; sunucu da aynı listeyle doğrular.
 */
export async function getPublicStorePatterns(storeId: string): Promise<StorePattern[]> {
  const client = createSupabasePublicClient();
  const { data, error } = await client
    .from("store_patterns")
    .select("id, name, image_url, thumb_url")
    .eq("store_id", storeId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[commerce/public] getPublicStorePatterns failed:", error.message);
    return [];
  }
  return (data ?? []).map((row) => ({ id: row.id, name: row.name, imageUrl: row.image_url, thumbUrl: row.thumb_url }));
}
