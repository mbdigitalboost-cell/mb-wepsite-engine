import { notFound } from "next/navigation";
import { requireStoreEditorAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { StatusPill } from "@/components/dashboard/ui/status-pill";
import { createDraftProductAction } from "../actions";
import { NewProductButton } from "../new-product-button";

/**
 * Faz 27 Kısım B — eski /products/new adresi (yer imleri için). Sayfa
 * açılınca KENDİLİĞİNDEN satır oluşturmaz (GET'te yan etki, link
 * prefetch'lerinde istenmeyen taslaklar üretirdi); tek buton taslak ürünü
 * POST ile oluşturup tek sayfa formuna yönlendirir. Ürün listesindeki
 * "+ Ürün ekle" butonu aynı action'ı doğrudan çağırır.
 *
 * Admin Yenileme Faz 3 — yalnız görünüm (ortak başlık ve kart); işlem aynı.
 */
export default async function NewProductPage({ params }: { params: Promise<{ customerId: string; storeId: string }> }) {
  const { customerId, storeId } = await params;
  await requireStoreEditorAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id, name").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Yeni ürün"
        back={{ href: `/dashboard/customers/${customerId}/stores/${storeId}/products`, label: "Ürünler" }}
        meta={<StatusPill variant="neutral">Taslak</StatusPill>}
      />
      <div className="max-w-lg">
        <AdminCard>
          <p className="text-sm text-[var(--admin-text)]">
            Yeni ürün bir <strong>taslak</strong> olarak oluşturulur: mağazada görünmez. Görsel, renk, kategori ve fiyatı tek sayfada ekleyip hazır
            olunca &quot;Yayınla&quot;ya basarsınız.
          </p>
          <form action={createDraftProductAction.bind(null, customerId, storeId)} className="mt-4">
            <NewProductButton label="Taslak oluştur ve düzenle" />
          </form>
        </AdminCard>
      </div>
    </div>
  );
}
