import "server-only";

import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/config/env";

/**
 * [panel] Belmont ilan yönetimi — veri erişimi.
 *
 * Tablolar `public.belmonta_*` (migration 0076). RLS açık, politika yok:
 * yalnız service role erişir; bu istemci YALNIZ sunucuda yaşar ve her çağıran
 * requireAdmin()'den geçer. FİYAT ALANI YOKTUR (kullanıcı kuralı).
 */
export function createBelmontaAdminClient() {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) {
    throw new Error("[belmonta-db] NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY eksik.");
  }
  return createClient(publicEnv.supabaseUrl, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export interface BelmontaListingRow {
  id: string;
  portfolio_no: string;
  slug: string;
  title: string;
  district: string;
  status: "satilik" | "kiralik";
  tag: string;
  specs: string[];
  description: string[];
  features: string[];
  ilan_no: string | null;
  sahibinden_url: string | null;
  note: string | null;
  en: { title?: string; tag?: string; specs?: string[]; intro?: string; highlights?: string[] } | null;
  hidden: boolean;
  published: boolean;
  sort_order: number;
  updated_at: string;
}

export interface BelmontaPhotoRow {
  id: string;
  listing_id: string;
  is_cover: boolean;
  position: number;
  source: "legacy" | "storage";
  path: string;
}

export const PUBLIC_BUCKET = "belmonta-public";
export const GIZLI_BUCKET = "belmonta-gizli";
export const GIZLI_CODE_KEY = "gizli_portfoy_kodu";

/** Panelde önizleme adresi. Açık eski foto: repodaki public dosyası. Gizli eski foto: panelde gösterilmez. */
export function photoPreviewUrl(photo: BelmontaPhotoRow, hidden: boolean, signed?: string, legacyBase?: string): string | null {
  if (photo.source === "legacy") {
    // Eski foto adresi site dosyasına bağlanmaz; canlı sitenin görsel kökü veritabanı ayarından (legacy_photo_base) gelir.
    if (hidden || !legacyBase) return null;
    return `${legacyBase}${photo.path}.jpg`.replace(/\/ilan\/([^/]+)\.jpg\.jpg$/, "/ilan/$1.jpg");
  }
  if (hidden) return signed ?? null;
  return `${publicEnv.supabaseUrl}/storage/v1/object/public/${PUBLIC_BUCKET}/${photo.path}`;
}

/** Eski (kodla gelen) fotoğrafların önizleme kökü. */
export async function loadLegacyBase(db: ReturnType<typeof createBelmontaAdminClient>): Promise<string | undefined> {
  const { data } = await db.from("belmonta_settings").select("value").eq("key", "legacy_photo_base").maybeSingle();
  return data?.value ?? undefined;
}

/** 8 haneli, karışması zor harflerden kod: ABCD-2345. */
export function generateGizliCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return `${chars.slice(0, 4).join("")}-${chars.slice(4).join("")}`;
}

export function slugify(input: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", Ç: "c", Ğ: "g", Ö: "o", Ş: "s", Ü: "u" };
  return input
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => map[c] ?? c)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}
