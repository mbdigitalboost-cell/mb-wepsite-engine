import "server-only";

import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
import { publicEnv, serverEnv } from "@/lib/config/env";
import { KARDAYIM_ORIGIN, sendKardayimEmail } from "./email";

/**
 * [karpanel] Şifre sıfırlama — Supabase SMTP KULLANILMAZ (platformun bilinen
 * sorunu). Kendi tek kullanımlık token akışımız: Resend ile link gönderilir.
 *
 * signup.ts gibi belgeli bir service-role istisnasıdır. Yapabildikleri:
 * 1) e-postadan kullanıcı bulmak, 2) token kaydı yazmak/okumak
 * (karpanel.password_resets — yalnız service role erişir, ham token değil
 * sha256 hash'i durur), 3) token doğruysa şifreyi güncellemek.
 * YALNIZ Kârdayım'a bağlı hesaplar (tenant_users kaydı olanlar) sıfırlanır;
 * panel/mağaza kullanıcıları buradan şifre değiştiremez. "Kayıt yok" bilgisi
 * dışarı sızdırılmaz (hesap tarama koruması): sonuç her zaman aynıdır.
 */

const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 saat

function serviceKarpanel() {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) throw new Error("[karpanel-reset] Supabase env eksik.");
  return createClient(publicEnv.supabaseUrl, key, {
    db: { schema: "karpanel" },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
function servicePlatform() {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) throw new Error("[karpanel-reset] Supabase env eksik.");
  return createClient(publicEnv.supabaseUrl, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Her durumda sessizce döner; e-posta ancak hesap Kârdayım'a bağlıysa gider. */
export async function requestKarpanelPasswordReset(rawEmail: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !email.includes("@")) return;

  const platform = servicePlatform();
  const { data: profile } = await platform.from("profiles").select("id, full_name").eq("email", email).maybeSingle();
  if (!profile) return;

  const kp = serviceKarpanel();
  const { data: membership } = await kp
    .from("tenant_users")
    .select("tenant_id")
    .eq("auth_user_id", profile.id)
    .limit(1)
    .maybeSingle();
  if (!membership) return; // Kârdayım hesabı değil — başka ürünlerin kullanıcısına dokunma.

  const token = randomBytes(32).toString("hex");
  const { error } = await kp.from("password_resets").insert({
    auth_user_id: profile.id,
    token_hash: hashToken(token),
    expires_at: new Date(Date.now() + TOKEN_TTL_MS).toISOString(),
  });
  if (error) {
    console.error("[karpanel-reset] token yazılamadı:", error.message);
    return;
  }

  await sendKardayimEmail({
    to: email,
    subject: "Kârdayım — şifre sıfırlama",
    heading: "Şifreni sıfırlayalım",
    paragraphs: [
      `Merhaba${profile.full_name ? ` ${profile.full_name}` : ""},`,
      "Kârdayım hesabın için şifre sıfırlama isteği aldık. Aşağıdaki bağlantı 1 saat geçerlidir ve tek sefer kullanılır.",
      "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin — şifren değişmez.",
    ],
    cta: { label: "Yeni şifre belirle", url: `${KARDAYIM_ORIGIN}/sifre-yenile?token=${token}` },
  });
}

export async function resetKarpanelPassword(token: string, newPassword: string): Promise<string | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return "Bağlantı geçersiz — e-postadaki bağlantıyı aynen kullan.";
  if (newPassword.length < 8) return "Şifre en az 8 karakter olmalı.";

  const kp = serviceKarpanel();
  const { data: record } = await kp
    .from("password_resets")
    .select("id, auth_user_id, expires_at, used_at")
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (!record) return "Bağlantı geçersiz. Yeniden şifre sıfırlama isteyebilirsin.";
  if (record.used_at) return "Bu bağlantı zaten kullanılmış. Yeniden şifre sıfırlama isteyebilirsin.";
  if (new Date(record.expires_at).getTime() < Date.now()) return "Bağlantının süresi dolmuş (1 saat). Yeniden iste.";

  const platform = servicePlatform();
  const { error: updateError } = await platform.auth.admin.updateUserById(record.auth_user_id, {
    password: newPassword,
    user_metadata: { must_change_password: false },
  });
  if (updateError) return `Şifre güncellenemedi: ${updateError.message}`;

  await kp.from("password_resets").update({ used_at: new Date().toISOString() }).eq("id", record.id);
  return null;
}
