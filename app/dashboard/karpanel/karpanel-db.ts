import "server-only";

import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/config/env";

/**
 * [panel] Kârdayım yönetim modülünün veri erişimi — Faz 2b.
 *
 * İZOLASYON (SITE_IZOLASYON + KARPANEL_FAZ2 planı):
 *  - Bu istemci `karpanel` ŞEMASINA SABİTLENMİŞTİR (db.schema). Panelin
 *    platform verisi (public) ayrı istemcilerden okunur; iki şema aynı
 *    sorguda buluşmaz, FK yoktur.
 *  - Service role'dür (RLS'i aşar) — o yüzden YALNIZ sunucuda yaşar
 *    ("server-only") ve her çağıran requireAdmin()'den geçer. Tenant'a
 *    dokunan her sorgu tenant_id'yi AÇIKÇA taşır (kural 6).
 *  - Supabase tipleri (lib/supabase/types.ts) bilerek yalnız public şemayı
 *    anlatır; karpanel satır tipleri burada elle tutulur ve migration
 *    0060 ile birlikte güncellenir.
 *
 * NOT: PostgREST yalnız "exposed schemas" listesindeki şemalara erişir.
 * Supabase Dashboard → Project Settings → Data API → Exposed schemas
 * listesine `karpanel` eklenmeden bu modül "schema must be one of..."
 * hatası verir (tek seferlik el adımı; plan 2a notu).
 */
export function createKarpanelAdminClient() {
  const serviceRoleKey = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !serviceRoleKey) {
    throw new Error("[karpanel-db] NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY eksik.");
  }
  return createClient(publicEnv.supabaseUrl, serviceRoleKey, {
    db: { schema: "karpanel" },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export type KarpanelTenantStatus = "pending" | "demo" | "active" | "frozen" | "closed";

export interface KarpanelTenant {
  id: string;
  name: string;
  slug: string;
  status: KarpanelTenantStatus;
  phone: string | null;
  /** Üye olurken seçilen plan niyeti (migration 0071). Aboneliği MB başlatır. */
  plan_choice: "demo" | "monthly";
  demo_expires_at: string | null;
  subscription_until: string | null;
  subscription_note: string | null;
  created_at: string;
}

export interface KarpanelTenantUser {
  id: string;
  tenant_id: string;
  auth_user_id: string;
  role: "owner" | "staff";
  created_at: string;
}

export interface KarpanelCreditEntry {
  id: string;
  tenant_id: string;
  delta: number;
  reason: string;
  package: string | null;
  price_try: number | null;
  expires_at: string | null;
  created_by: string | null;
  created_at: string;
}

export interface KarpanelAnalysisRequest {
  id: string;
  tenant_id: string;
  url: string;
  kind: "deep" | "lite";
  /** 2026-12-05'ten önceki kayıtlarda yok; okuyan taraf varsayılana düşer. */
  market?: string | null;
  status: "pending" | "processing" | "done" | "rejected";
  credit_cost: number;
  report_path: string | null;
  admin_note: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface KarpanelSettingRow {
  key: string;
  value: unknown;
  updated_at: string;
}

export const TENANT_STATUS_LABELS: Record<KarpanelTenantStatus, string> = {
  pending: "Onay bekliyor",
  demo: "Demo",
  active: "Aktif abone",
  frozen: "Donduruldu",
  closed: "Kapalı",
};

/** PostgREST exposed-schemas hatasını yakalayıp okunur bir yönergeye çevirir. */
export function describeKarpanelDbError(message: string): string {
  if (/schema must be one of|Invalid schema/i.test(message)) {
    return (
      "karpanel şeması API'ye henüz açılmamış. Supabase Dashboard → Project Settings → " +
      "Data API → \"Exposed schemas\" listesine `karpanel` ekleyin (tek seferlik), sonra bu sayfayı yenileyin."
    );
  }
  return message;
}
