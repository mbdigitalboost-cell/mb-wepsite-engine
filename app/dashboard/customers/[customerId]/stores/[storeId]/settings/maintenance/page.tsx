import { notFound } from "next/navigation";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { MaintenanceForm } from "../maintenance-form";

/** Ayarlar → "Bakım modu" (Admin Yenileme Faz 5). Form ve işlem aynı: kritik işlem, her kayıtta şifre ister; store_admin+. */
export default async function StoreMaintenancePage({ params }: { params: Promise<{ customerId: string; storeId: string }> }) {
  const { customerId, storeId } = await params;
  await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  const { data: settings } = await supabase.from("store_settings").select("maintenance_mode, maintenance_message").eq("store_id", storeId).maybeSingle();

  return (
    <div className="space-y-4">
      <AdminPageHeader title="Bakım modu" back={{ href: `/dashboard/customers/${customerId}/stores/${storeId}/settings`, label: "Ayarlar" }} />
      <AdminCard>
        <p className="mb-4 text-xs text-[var(--admin-muted)]">Kritik işlem — şifre onayı gerektirir.</p>
        <MaintenanceForm
          customerId={customerId}
          storeId={storeId}
          initialValues={{
            maintenanceMode: settings?.maintenance_mode ?? false,
            maintenanceMessage: settings?.maintenance_message ?? "",
          }}
        />
      </AdminCard>
    </div>
  );
}
