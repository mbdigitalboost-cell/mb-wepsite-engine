import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StoreSettingsForm } from "./settings-form";
import { MaintenanceForm } from "./maintenance-form";
import { ReturnSettingsCard } from "./return-settings-card";
import { StorefrontTextsCard } from "./storefront-texts-card";
import { EmailSettingsCard } from "./email-settings-card";
import { EditStoreForm } from "../edit-store-form";
import { setStoreStatusAction } from "@/app/dashboard/stores/actions";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { adminButtonClasses } from "@/components/dashboard/ui/button-classes";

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
  const { isAdmin } = await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id, name, slug, status").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  const { data: settings } = await supabase
    .from("store_settings")
    .select("currency, locale, tax_mode, maintenance_mode, maintenance_message")
    .eq("store_id", storeId)
    .maybeSingle();

  return (
    <div>
      <Link
        href={`/dashboard/customers/${customerId}/stores/${storeId}`}
        className="text-xs text-foreground/50 hover:text-foreground hover:underline"
      >
        ← {store.name}
      </Link>

      <h1 className="mt-2 text-xl font-semibold tracking-tight">Ayarlar</h1>
      <p className="mt-1 text-sm text-foreground/60">Mağazanın genel ayarları.</p>

      {/* Admin Yenileme Faz 4 — mağaza adı/adresi ana sayfadan buraya taşındı (form ve işlem aynı). */}
      {isAdmin ? (
        <div className="mt-6">
          <AdminCard title="Mağaza adı ve adresi">
            <EditStoreForm customerId={customerId} storeId={storeId} initialValues={{ name: store.name, slug: store.slug }} />
            <p className="mt-3 text-xs text-[var(--admin-muted)]">Adres (slug) değişirse mağaza linkleri değişir.</p>
          </AdminCard>
        </div>
      ) : null}

      <div className="mt-6">
        <StoreSettingsForm
          customerId={customerId}
          storeId={storeId}
          initialValues={{
            currency: settings?.currency ?? "TRY",
            locale: settings?.locale ?? "tr-TR",
            taxMode: settings?.tax_mode ?? "excluded",
          }}
        />
      </div>

      <div className="mt-8 border-t border-black/10 pt-6">
        <h2 className="text-sm font-semibold tracking-tight">Bakım Modu</h2>
        <p className="mt-1 text-xs text-foreground/50">Kritik işlem — şifre onayı gerektirir.</p>
        <div className="mt-4">
          <MaintenanceForm
            customerId={customerId}
            storeId={storeId}
            initialValues={{
              maintenanceMode: settings?.maintenance_mode ?? false,
              maintenanceMessage: settings?.maintenance_message ?? "",
            }}
          />
        </div>
      </div>

      {/* Faz 30 — iptal/iade ayarları. */}
      <ReturnSettingsCard customerId={customerId} storeId={storeId} status={iade} />

      {/* Faz 39 — mağazaya özel vitrin metinleri (duyuru şeridi, sayfa sonu bandı, ürün rozeti). */}
      <StorefrontTextsCard customerId={customerId} storeId={storeId} status={vitrin} />

      {/* Faz 40 — mağaza başına e-posta göndereni, bildirim adresleri, test ve son gönderimler. */}
      <EmailSettingsCard customerId={customerId} storeId={storeId} status={eposta} />

      {/*
        Admin Yenileme Faz 4 — pasifleştirme ana sayfadaki tek tıklık bağlantıdan buraya taşındı.
        İki adımlı: önce kapalı bölüm açılır, sonra düğmeye basılır. İşlem (setStoreStatusAction) aynı.
      */}
      {isAdmin ? (
        <div className="mt-8">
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
        </div>
      ) : null}
    </div>
  );
}
