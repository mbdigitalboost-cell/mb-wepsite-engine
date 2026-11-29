import { notFound } from "next/navigation";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { StoreSettingsForm } from "../settings-form";

/** Ayarlar → "Para birimi, dil ve KDV" (Admin Yenileme Faz 5). Form ve işlem aynı; kaydetme store_admin+. */
export default async function StoreGeneralSettingsPage({ params }: { params: Promise<{ customerId: string; storeId: string }> }) {
  const { customerId, storeId } = await params;
  await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  const { data: settings } = await supabase.from("store_settings").select("currency, locale, tax_mode").eq("store_id", storeId).maybeSingle();

  return (
    <div className="space-y-4">
      <AdminPageHeader title="Para birimi, dil ve KDV" back={{ href: `/dashboard/customers/${customerId}/stores/${storeId}/settings`, label: "Ayarlar" }} />
      <AdminCard>
        <StoreSettingsForm
          customerId={customerId}
          storeId={storeId}
          initialValues={{
            currency: settings?.currency ?? "TRY",
            locale: settings?.locale ?? "tr-TR",
            taxMode: settings?.tax_mode ?? "excluded",
          }}
        />
      </AdminCard>
    </div>
  );
}
