import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { getCurrentMemberships } from "@/lib/auth/get-memberships";
import { isStoreAdminTierRole, isStoreWriteRole } from "@/lib/auth/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { EditStoreForm } from "../edit-store-form";
import { setStoreStatusAction } from "@/app/dashboard/stores/actions";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { NoticeBox } from "@/components/dashboard/ui/notice-box";
import { adminButtonClasses } from "@/components/dashboard/ui/button-classes";
import { HUB_GROUPS, buildSettingsHub, type HubTone } from "@/components/dashboard/settings/settings-hub";
import { loadSettingsHubInput } from "@/components/dashboard/settings/load-settings-hub";

const TONE_CLASSES: Record<HubTone, string> = {
  ok: "text-[#166534]",
  warn: "text-[#92400e]",
  off: "text-[var(--admin-muted)]",
  unknown: "text-[var(--admin-muted)]",
};

/**
 * Ayarlar merkezi (Admin Yenileme Faz 5): her satır bir ayar, sağında şu
 * anki durumu. Kartların kendisi artık kendi alt sayfalarında
 * (settings/general, maintenance, returns, email; storefront-texts).
 *
 * Durumlar `loadSettingsHubInput` ile okunur: her okuma kendi hatasıyla
 * "—"ya düşer; API anahtarı, token ya da tam IBAN bu sayfaya gelmez.
 * Satırın görünmesi yetki vermez — her hedef sayfa kendi `require*`
 * kontrolünü yapar.
 */
export default async function StoreSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
  searchParams: Promise<{ iade?: string; vitrin?: string; eposta?: string }>;
}) {
  const { customerId, storeId } = await params;
  const { iade, vitrin, eposta } = await searchParams;
  // `isAdmin` = platform yöneticisi (mağaza adı/adresi ve pasifleştirme yalnız ona açık; işlemler de requireAdmin ile korunur).
  const { user, isAdmin, customerId: storeCustomerId } = await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id, name, slug, status").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  const memberships = await getCurrentMemberships(user.id);
  const inStore = memberships.filter((membership) => membership.customerId === storeCustomerId);
  const base = `/dashboard/customers/${customerId}/stores/${storeId}`;
  const rows = buildSettingsHub(
    await loadSettingsHubInput(supabase, storeId, store.slug, {
      isAdmin,
      canEdit: isAdmin || inStore.some((membership) => isStoreWriteRole(membership.role)),
      canAdminister: isAdmin || inStore.some((membership) => isStoreAdminTierRole(membership.role)),
    }),
    base,
  );

  // Eski bağlantılar (yer imi, eski yönlendirme): kart artık kendi sayfasında, sonuç parametresi oraya taşınır.
  const moved = [
    eposta ? { label: "E-posta bildirimleri", href: `${base}/settings/email?eposta=${encodeURIComponent(eposta)}#eposta` } : null,
    iade ? { label: "İade ayarları", href: `${base}/settings/returns?iade=${encodeURIComponent(iade)}` } : null,
    vitrin ? { label: "Vitrin metinleri", href: `${base}/storefront-texts?vitrin=${encodeURIComponent(vitrin)}#vitrin-metinleri` } : null,
  ].filter((item): item is { label: string; href: string } => item !== null);

  return (
    <div className="space-y-4">
      <AdminPageHeader title="Ayarlar" />

      {moved.map((item) => (
        <NoticeBox key={item.href} tone="info">
          Bu ayar artık kendi sayfasında:{" "}
          <Link href={item.href} className="font-medium underline underline-offset-2">
            {item.label} →
          </Link>
        </NoticeBox>
      ))}

      {HUB_GROUPS.map((group) => {
        const groupRows = rows.filter((row) => row.group === group);
        if (groupRows.length === 0) return null;
        return (
          <AdminCard key={group} title={group} padded={false}>
            <ul className="divide-y divide-[var(--admin-border-soft)] border-t border-[var(--admin-border-soft)]">
              {groupRows.map((row) => (
                <li key={row.key}>
                  <Link href={row.href} className="admin-focus flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 hover:bg-[var(--admin-border-soft)]">
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-[var(--admin-text)]">{row.label}</span>
                      <span className="block text-xs text-[var(--admin-muted)]">{row.description}</span>
                    </span>
                    <span className="flex items-center gap-3 text-sm">
                      <span className={TONE_CLASSES[row.tone]}>{row.status}</span>
                      <span aria-hidden="true" className="text-[var(--admin-muted)]">
                        ›
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </AdminCard>
        );
      })}

      {/* Admin Yenileme Faz 4 — mağaza adı/adresi (form ve işlem aynı). */}
      {isAdmin ? (
        <AdminCard title="Mağaza adı ve adresi">
          <EditStoreForm customerId={customerId} storeId={storeId} initialValues={{ name: store.name, slug: store.slug }} />
          <p className="mt-3 text-xs text-[var(--admin-muted)]">Adres (slug) değişirse mağaza linkleri değişir.</p>
        </AdminCard>
      ) : null}

      {/*
        Admin Yenileme Faz 4 — pasifleştirme iki adımlı: önce kapalı bölüm açılır,
        sonra düğmeye basılır. İşlem (setStoreStatusAction) aynı.
      */}
      {isAdmin ? (
        <AdminCard tone="warning" title="Tehlikeli bölge">
          <details>
            <summary className="admin-focus cursor-pointer rounded text-sm font-medium text-[#7c2d12]">
              {store.status === "active" ? "Mağazayı pasifleştir" : "Mağazayı yeniden aktifleştir"}
            </summary>
            <p className="mt-3 text-sm text-[#7c2d12]">Pasif mağaza ziyaretçilere kapanır; siparişler ve veriler silinmez.</p>
            <form action={setStoreStatusAction.bind(null, customerId, storeId, store.status === "active" ? "inactive" : "active")} className="mt-3">
              <button type="submit" className={adminButtonClasses("danger")}>
                {store.status === "active" ? "Mağazayı pasifleştir" : "Mağazayı yeniden aktifleştir"}
              </button>
            </form>
          </details>
        </AdminCard>
      ) : null}
    </div>
  );
}
