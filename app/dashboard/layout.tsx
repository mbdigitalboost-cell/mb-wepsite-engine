import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/dashboard/shell/admin-shell";
import { loadShellData } from "@/components/dashboard/shell/load-shell-data";
import { requireSession } from "@/lib/auth/require-session";
import { getCurrentMemberships } from "@/lib/auth/get-memberships";
import { getAalStatus, needsMfaChallenge } from "@/lib/auth/mfa";
import { adminFontClassName } from "./_fonts/admin-fonts";
import "./admin-theme.css";

export const metadata: Metadata = {
  title: "Panel",
  // Internal panel should never be indexed by search engines.
  robots: { index: false, follow: false },
};

// Every /dashboard/* response is per-user and must never be served from a
// static/CDN cache. Explicit, rather than relying on Next's automatic
// "calling cookies() makes a route dynamic" detection — that detection
// only kicks in once Supabase env vars exist; before that,
// requireSession() short-circuits before touching cookies() at all,
// which would otherwise let this get statically prerendered (and its
// /login redirect baked in as a static response for everyone).
export const dynamic = "force-dynamic";

/**
 * Single choke point for the entire /dashboard/* tree: `requireSession()`
 * redirects to /login before anything below this ever renders if there
 * is no valid session. Individual dashboard pages do not need to (and
 * should not need to) repeat this check.
 */
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { user } = await requireSession();

  // Güvenlik (Phase 1, MFA): bir kullanıcının doğrulanmış bir TOTP
  // faktörü varsa ama BU oturum henüz onu tamamlamadıysa (ör. şifreyle
  // yeni giriş yapıldı, ikinci faktör henüz girilmedi), dashboard'un
  // HİÇBİR sayfası/içeriği render edilmeden önce buraya bakılıyor — tek
  // kontrol noktası, tek yerde. Faktörü olmayan bir kullanıcı için
  // `needsMfaChallenge` her zaman false döner (nextLevel hiç "aal2"
  // olmaz), yani MFA kurmamış biri için hiçbir davranış değişmiyor.
  const aal = await getAalStatus();
  if (needsMfaChallenge(aal)) {
    redirect("/mfa-challenge");
  }

  // Admin Kullanıcı Oluşturma devir metni — MFA gate'iyle AYNI tek
  // kontrol noktası deseni (proxy.ts'teki middleware DEĞİL, araştırma
  // sonucu burasının doğru yer olduğu teyit edildi: MFA gate'i zaten
  // burada yaşıyor, aynı mantıkla bu da burada). Admin'in (createUserAction)
  // oluşturduğu bir hesap `must_change_password: true` ile gelir — bu
  // flag temizlenene kadar /dashboard'un HİÇBİR sayfası render edilmeden
  // /auth/set-password'e yönlendirilir. `/auth/set-password` kendi ayrı
  // route ağacında (bu layout'un dışında) olduğu için döngü riski yok.
  if (user.user_metadata?.must_change_password === true) {
    redirect("/auth/set-password");
  }

  const memberships = await getCurrentMemberships(user.id);

  // Admin Yenileme Faz 1 — yeni kabuk. Kabuk verisi (erişilebilir mağazalar/
  // siteler, renk, yayın sitesi, bekleyen sipariş sayısı) kullanıcı oturumlu
  // istemciyle (RLS) burada bir kez yüklenir; "hangi mağazadayım" istemcide
  // adresten seçilir. Yukarıdaki oturum/MFA/şifre kontrolleri değişmedi ve
  // kabuktan ÖNCE çalışır; kabuk yetki vermez.
  const shellData = await loadShellData(memberships, user.email ?? null);

  return (
    <div className={`admin-root ${adminFontClassName}`}>
      <AdminShell data={shellData}>{children}</AdminShell>
    </div>
  );
}
