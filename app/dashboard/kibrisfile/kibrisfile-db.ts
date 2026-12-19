import "server-only";

import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/config/env";

/**
 * [panel] Kıbrıs File — fiyat ve teklif talebi yönetimi, veri erişimi.
 * Tablolar `public.kibrisfile_*` (migration 0082). Yazma yalnız service role;
 * bu istemci YALNIZ sunucuda yaşar ve her çağıran requireAdmin()'den geçer.
 */
export function createKibrisfileAdminClient() {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) {
    throw new Error("[kibrisfile-db] NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY eksik.");
  }
  return createClient(publicEnv.supabaseUrl, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

/**
 * Hesaplayıcıdaki hizmet satırları. Anahtarlar sitenin hizmet listesiyle AYNI olmalıdır
 * (site, tabloda olmayan hizmeti hesaplayıcıda göstermez). Panel site klasöründen içe
 * aktarmaz (derleme kapsamı kuralı); liste burada ayrıca tutulur.
 */
export const PRICE_SERVICES: readonly { slug: string; name: string }[] = [
  { slug: "merdiven-boslugu-filesi", name: "Merdiven boşluğu filesi" },
  { slug: "galeri-boslugu-filesi", name: "Galeri ve kapalı alan filesi" },
  { slug: "insaat-guvenlik-filesi", name: "İnşaat güvenlik filesi" },
  { slug: "balkon-filesi", name: "Balkon çocuk güvenlik filesi" },
  { slug: "pencere-filesi", name: "Pencere filesi" },
  { slug: "kedi-filesi", name: "Kedi filesi" },
  { slug: "guvercin-filesi", name: "Güvercin filesi" },
];

export interface PriceRow {
  slug: string;
  price_per_m2: number;
  minimum_total: number;
  active: boolean;
}

export interface QuoteRequestRow {
  id: string;
  name: string;
  phone: string;
  region: string | null;
  service: string | null;
  area_m2: number | null;
  estimate: string | null;
  message: string | null;
  status: "yeni" | "arandi" | "kapandi";
  created_at: string;
}
