import { notFound } from "next/navigation";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { ReturnSettingsCard } from "../return-settings-card";

/** Ayarlar → "İade ayarları" (Admin Yenileme Faz 5). Kart ve işlem aynı; kaydetme store_admin+. */
export default async function StoreReturnSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
  searchParams: Promise<{ iade?: string }>;
}) {
  const { customerId, storeId } = await params;
  const { iade } = await searchParams;
  await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  return (
    <div className="space-y-4">
      <AdminPageHeader title="İade ayarları" back={{ href: `/dashboard/customers/${customerId}/stores/${storeId}/settings`, label: "Ayarlar" }} />
      <AdminCard>
        {/* Kartın eski tek sayfa düzeninden kalan üst boşluğu ve çizgisi burada sıfırlanır; bileşen aynı. */}
        <div className="[&>div]:mt-0 [&>div]:border-t-0 [&>div]:pt-0">
          <ReturnSettingsCard customerId={customerId} storeId={storeId} status={iade} />
        </div>
      </AdminCard>
    </div>
  );
}
