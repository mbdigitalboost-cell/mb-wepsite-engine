import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * [karpanel] Faz 2c — uygulamanın oturum ve veri erişimi.
 *
 * İZOLASYON: uygulama YALNIZ anon key + kullanıcının kendi oturumu ile ve
 * `karpanel` ŞEMASINA SABİT bir istemciyle çalışır — RLS'i aşan hiçbir yol
 * yok; platform (public) tablolarına hiç dokunulmaz. Panelin yönetim erişimi
 * ayrı (app/dashboard/karpanel/karpanel-db.ts, service role) ve bu dosyadan
 * import edilmez (siteler arası import yasağı).
 */

/** Kullanıcı oturumuyla, karpanel şemasına sabit veri istemcisi (RLS geçerli). */
export async function createKarpanelDataClient() {
  if (!publicEnv.supabaseUrl || !publicEnv.supabaseAnonKey) {
    throw new Error("[karpanel] NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY eksik.");
  }
  const cookieStore = await cookies();
  return createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    db: { schema: "karpanel" },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Component içinden çağrılınca cookie yazılamaz; oturum
          // tazeleme zaten proxy'de yapılıyor (lib/supabase/proxy.ts).
        }
      },
    },
  });
}

export type KarpanelLock = "pending" | "frozen" | "closed" | "demo_expired";

export interface KarpanelSession {
  user: User;
  tenant: {
    id: string;
    name: string;
    slug: string;
    status: string;
    demo_expires_at: string | null;
    subscription_until: string | null;
  } | null;
  role: "owner" | "staff" | null;
  /** null: kilit yok, panel açılır. */
  lock: KarpanelLock | null;
  mustChangePassword: boolean;
}

/**
 * Oturum + tenant eşlemesi + kilit kararı tek yerde. user yoksa null döner
 * (çağıran girişe yönlendirir). Oturum var ama tenant eşlemesi yoksa
 * tenant null kalır — hesap KârPanel'e bağlı değil demektir.
 */
export async function loadKarpanelSession(): Promise<KarpanelSession | null> {
  const auth = await createSupabaseServerClient();
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user) return null;

  const data = await createKarpanelDataClient();
  const { data: membership } = await data
    .from("tenant_users")
    .select("role, tenant_id, tenants ( id, name, slug, status, demo_expires_at, subscription_until )")
    .eq("auth_user_id", user.id)
    .limit(1)
    .maybeSingle();

  const tenantRaw = (membership as { tenants?: unknown } | null)?.tenants;
  const tenant = (Array.isArray(tenantRaw) ? tenantRaw[0] : tenantRaw) as KarpanelSession["tenant"];
  const role = ((membership as { role?: string } | null)?.role ?? null) as KarpanelSession["role"];

  let lock: KarpanelLock | null = null;
  if (tenant) {
    if (tenant.status === "pending") lock = "pending";
    else if (tenant.status === "closed") lock = "closed";
    else if (tenant.status === "frozen") lock = "frozen";
    else if (tenant.status === "demo" && tenant.demo_expires_at && new Date(tenant.demo_expires_at) < new Date()) {
      lock = "demo_expired";
    }
  }

  return {
    user,
    tenant: tenant ?? null,
    role,
    lock,
    mustChangePassword: Boolean((user.user_metadata as { must_change_password?: boolean } | null)?.must_change_password),
  };
}
