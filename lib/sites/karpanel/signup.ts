import "server-only";

import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/config/env";

/**
 * [karpanel] Üye olma (self-signup) sağlayıcısı — kullanıcı isteği
 * (2026-11-30): "adam direkt ordan girip hesap açsın, biz panelden
 * onaylayalım".
 *
 * Uygulamanın geri kalanı service role KULLANMAZ (lib/sites/karpanel/auth.ts
 * yalnız anon + RLS). Bu dosya tek ve dar istisnadır, çünkü hesap açmak
 * Supabase Auth admin API'si ister ve e-postaya güvenmiyoruz (platformun
 * bilinen SMTP sorunu — hesap email_confirm:true ile doğrulanmış açılır,
 * hiç e-posta gitmez). Yapabildiği TEK şey: pending tenant + sahibi.
 * Açılan mağaza "pending" (onay bekliyor) durumunda KİLİTLİ başlar; onay
 * yalnız panelden verilir — kendi kendini aktifleştirme yolu yok.
 */

function serviceClient() {
  const serviceRoleKey = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !serviceRoleKey) {
    throw new Error("[karpanel-signup] Supabase env eksik.");
  }
  return createClient(publicEnv.supabaseUrl, serviceRoleKey, {
    db: { schema: "karpanel" },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** "Floriva Hediyelik" → "floriva-hediyelik" (Türkçe karakterler sadeleşir). */
export function slugifyStoreName(name: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", i: "i", ö: "o", ş: "s", ü: "u" };
  const slug = name
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıiöşü]/g, (ch) => map[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return slug.length >= 2 ? slug : `magaza-${slug}`.slice(0, 50);
}

export interface SignupResult {
  ok: boolean;
  error?: string;
}

export async function provisionKarpanelSignup(params: {
  storeName: string;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  /** Üye olurken seçilen plan NİYETİ; aboneliği MB başlatır. */
  planChoice: "demo" | "monthly";
}): Promise<SignupResult> {
  // Env eksikse kullanıcıya TEKNİK hata gösterme (2026-12-01 canlı bulgusu:
  // "Supabase ayarı eksik" ekranı). Sunucu loguna net yaz, müşteriye
  // anlaşılır bir mesaj ve kaçış yolu ver. Prebuild kontrolü (scripts/
  // check-site-env.mjs) bunun canlıya çıkmasını zaten engelliyor; bu ikinci
  // savunma hattı.
  if (!publicEnv.supabaseUrl || !serverEnv.supabaseServiceRoleKey) {
    console.error(
      "[karpanel-signup] ÜYE OL ÇALIŞMIYOR: SUPABASE_SERVICE_ROLE_KEY ya da NEXT_PUBLIC_SUPABASE_URL tanımlı değil. Vercel → karpanel → Settings → Environment Variables.",
    );
    return {
      ok: false,
      error: "Şu an başvuru alamıyoruz, kısa süreli bir aksaklık var. Birkaç dakika sonra tekrar dener misin? Acelen varsa Instagram'dan @mbdigitalboost'a yaz, hesabını elimizle açalım.",
    };
  }

  const kp = serviceClient();

  // Slug benzersizliği: ad çakışırsa -2, -3… denenir.
  const base = slugifyStoreName(params.storeName);
  let tenantId: string | null = null;
  let lastError = "";
  for (let attempt = 0; attempt < 5 && !tenantId; attempt += 1) {
    const slug = attempt === 0 ? base : `${base.slice(0, 46)}-${attempt + 1}`;
    const { data, error } = await kp
      .from("tenants")
      .insert({ name: params.storeName, slug, status: "pending", phone: params.phone, plan_choice: params.planChoice })
      .select("id")
      .single();
    if (data) tenantId = data.id as string;
    else {
      lastError = error?.message ?? "";
      if (error?.code !== "23505") break; // yalnız unique çakışmasında yeni slug dene
    }
  }
  if (!tenantId) return { ok: false, error: `Başvuru kaydedilemedi: ${lastError}` };

  const { data: created, error: userError } = await kp.auth.admin.createUser({
    email: params.email,
    password: params.password,
    email_confirm: true,
    user_metadata: { full_name: params.fullName },
  });
  if (userError || !created.user) {
    await kp.from("tenants").delete().eq("id", tenantId); // yarım kayıt bırakma
    const already = /already/i.test(userError?.message ?? "");
    return { ok: false, error: already ? "Bu e-posta zaten kayıtlı. Giriş yapmayı deneyin." : (userError?.message ?? "Hesap açılamadı.") };
  }

  const { error: mapError } = await kp
    .from("tenant_users")
    .insert({ tenant_id: tenantId, auth_user_id: created.user.id, role: "owner" });
  if (mapError) {
    return { ok: false, error: `Hesap açıldı ama mağazaya bağlanamadı: ${mapError.message}. Bize ulaşın: @mbdigitalboost` };
  }

  return { ok: true };
}
