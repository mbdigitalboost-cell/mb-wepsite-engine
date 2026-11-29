import { notFound } from "next/navigation";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StoreBrandingForm } from "./branding-form";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { NoticeBox } from "@/components/dashboard/ui/notice-box";

export default async function StoreBrandingPage({
  params,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
}) {
  const { customerId, storeId } = await params;
  await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id, name").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  const { data: branding } = await supabase
    .from("store_branding")
    .select("primary_color, secondary_color, accent_color, button_style, typography, color_mode, theme_config")
    .eq("store_id", storeId)
    .maybeSingle();

  const themeConfig = (branding?.theme_config as Record<string, string>) ?? {};

  return (
    <div>
      <AdminPageHeader title="Renkler (kullanılmıyor)" back={{ href: `/dashboard/customers/${customerId}/stores/${storeId}/homepage`, label: "Mağaza vitrini" }} />
      {/* Kullanım notu koddan doğrulandı: bu tabloyu vitrinde okuyan kod yok (getPublicStoreBranding hiçbir yerden çağrılmıyor); yalnız panelin mağaza seçicisi vurgu rengini okur. */}
      <NoticeBox tone="info" className="mt-3">
        Bu renk ayarları şu an mağaza tasarımında kullanılmıyor. Logo ve iletişim bilgileri &quot;Mağaza bilgileri&quot; sayfasındadır. Vurgu rengi
        (yoksa ana renk) yalnız bu panelde, mağaza seçicideki renkli işarette kullanılır.
      </NoticeBox>

      <div className="mt-6">
        <StoreBrandingForm
          customerId={customerId}
          storeId={storeId}
          initialValues={{
            primaryColor: branding?.primary_color ?? "",
            secondaryColor: branding?.secondary_color ?? "",
            accentColor: branding?.accent_color ?? "",
            buttonStyle: branding?.button_style ?? "",
            typography: branding?.typography ?? "",
            colorMode: branding?.color_mode ?? "light",
            themeConfig: { hoverColor: themeConfig.hoverColor ?? "" },
          }}
        />
      </div>
    </div>
  );
}
