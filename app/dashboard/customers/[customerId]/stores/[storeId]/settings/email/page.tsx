import { notFound } from "next/navigation";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { EmailSettingsCard } from "../email-settings-card";

/** Ayarlar → "E-posta bildirimleri" (Admin Yenileme Faz 5). Kart (son 20 gönderim dahil) ve işlemler aynı; kaydetme ve test store_admin+. */
export default async function StoreEmailSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
  searchParams: Promise<{ eposta?: string }>;
}) {
  const { customerId, storeId } = await params;
  const { eposta } = await searchParams;
  await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  return (
    <div className="space-y-4">
      <AdminPageHeader title="E-posta bildirimleri" back={{ href: `/dashboard/customers/${customerId}/stores/${storeId}/settings`, label: "Ayarlar" }} />
      <AdminCard>
        {/* Kartın eski tek sayfa düzeninden kalan üst boşluğu ve çizgisi burada sıfırlanır; bileşen aynı. */}
        <div className="[&>div]:mt-0 [&>div]:border-t-0 [&>div]:pt-0">
          <EmailSettingsCard customerId={customerId} storeId={storeId} status={eposta} />
        </div>
      </AdminCard>
    </div>
  );
}
