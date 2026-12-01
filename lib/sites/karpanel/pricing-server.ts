import "server-only";

import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/config/env";
import { parseKarpanelPricing, type KarpanelPricing } from "./pricing";

/**
 * [karpanel] Giriş YAPMAMIŞ ziyaretçiye fiyat göstermek için okuma
 * (üye ol sayfası). karpanel.settings'te anon rolünün yetkisi yoktur ve
 * OLMAMALIDIR — aynı tabloda 'rapor_api' secret'ı duruyor. Bu yüzden
 * okuma sunucuda, service role ile ve YALNIZ fiyat anahtarlarıyla sınırlı
 * yapılır; secret hiçbir koşulda istemciye gitmez.
 *
 * Belgeli service-role istisnası (bkz. signup.ts, notices.ts deseni).
 */

const PUBLIC_KEYS = ["abonelik", "kredi_paketleri", "kredi_kurallari"] as const;

export async function loadPublicKarpanelPricing(): Promise<KarpanelPricing> {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) {
    // Fiyat gösterilemez; sayfa fiyatsız ama çalışır durumda kalır.
    console.error("[karpanel-pricing] fiyat okunamadı: Supabase env eksik.");
    return parseKarpanelPricing([]);
  }
  const kp = createClient(publicEnv.supabaseUrl, key, {
    db: { schema: "karpanel" },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await kp.from("settings").select("key, value").in("key", PUBLIC_KEYS);
  if (error) {
    console.error("[karpanel-pricing] fiyat okunamadı:", error.message);
    return parseKarpanelPricing([]);
  }
  return parseKarpanelPricing(data);
}
