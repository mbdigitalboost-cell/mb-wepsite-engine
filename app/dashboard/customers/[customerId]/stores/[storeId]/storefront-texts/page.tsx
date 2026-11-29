import { notFound } from "next/navigation";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { StorefrontTextsCard } from "../settings/storefront-texts-card";

/** Mağaza vitrini → "Vitrin metinleri" (Admin Yenileme Faz 5): duyuru şeridi, sayfa sonu bandı, ürün rozeti. Kart ve işlem aynı; kaydetme store_admin+. */
export default async function StorefrontTextsPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
  searchParams: Promise<{ vitrin?: string }>;
}) {
  const { customerId, storeId } = await params;
  const { vitrin } = await searchParams;
  await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  return (
    <div className="space-y-4">
      <AdminPageHeader title="Vitrin metinleri" back={{ href: `/dashboard/customers/${customerId}/stores/${storeId}/homepage`, label: "Mağaza vitrini" }} />
      <AdminCard>
        {/* Kartın eski tek sayfa düzeninden kalan üst boşluğu ve çizgisi burada sıfırlanır; bileşen aynı. */}
        <div className="[&>div]:mt-0 [&>div]:border-t-0 [&>div]:pt-0">
          <StorefrontTextsCard customerId={customerId} storeId={storeId} status={vitrin} />
        </div>
      </AdminCard>
    </div>
  );
}
