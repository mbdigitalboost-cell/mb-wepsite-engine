import "server-only";

import { createClient } from "@supabase/supabase-js";
import { DEFAULT_PRICES, type PriceRow, type PriceTable } from "./pricing";

/* [kibrisfile] Fiyatları panelden yönetilen tablodan okur (migration 0082_kibrisfile_prices).
   Siteye SERVICE ROLE konmaz: yalnız anon anahtarı; tablo anon'a salt-okunur.
   Tablo boşsa, yoksa ya da erişilemezse koddaki varsayılanlar (pricing.ts) kullanılır:
   hesaplayıcı hiçbir koşulda boş kalmaz. Veri 60 sn önbellekle yenilenir. */

const REVALIDATE_SECONDS = 60;

interface DbPriceRow {
  slug: string;
  price_per_m2: number | string;
  minimum_total: number | string;
  active: boolean;
}
interface DbSetting {
  key: string;
  value: string;
}

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, next: { revalidate: REVALIDATE_SECONDS } }) },
  });
}

export async function getPriceTable(): Promise<PriceTable> {
  const db = client();
  if (!db) return DEFAULT_PRICES;
  try {
    const [prices, settings] = await Promise.all([
      db.from("kibrisfile_prices").select("slug, price_per_m2, minimum_total, active").returns<DbPriceRow[]>(),
      db.from("kibrisfile_settings").select("key, value").returns<DbSetting[]>(),
    ]);
    if (prices.error || !prices.data || prices.data.length === 0) return DEFAULT_PRICES;
    const bySlug = new Map(prices.data.map((r) => [r.slug, r]));
    // Sıra ve hizmet listesi koddan gelir; DB yalnız tutarları verir. DB'de olmayan hizmet pasiftir.
    const rows: PriceRow[] = DEFAULT_PRICES.rows.map((d) => {
      const r = bySlug.get(d.slug);
      return r
        ? { slug: d.slug, pricePerM2: Number(r.price_per_m2) || 0, minimumTotal: Number(r.minimum_total) || 0, active: r.active }
        : { ...d, active: false };
    });
    const s = new Map((settings.data ?? []).map((x) => [x.key, x.value]));
    const spread = Number(s.get("spread"));
    return {
      rows,
      spread: Number.isFinite(spread) && spread >= 0 && spread <= 0.5 ? spread : DEFAULT_PRICES.spread,
      isPlaceholder: false,
      note: s.get("note")?.trim() || DEFAULT_PRICES.note,
    };
  } catch {
    return DEFAULT_PRICES;
  }
}
