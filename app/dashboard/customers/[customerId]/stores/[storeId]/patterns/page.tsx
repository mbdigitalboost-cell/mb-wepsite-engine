import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { storePageUrl } from "@/lib/sites/store-metadata";
import { createPatternAction, setPatternActiveAction, updatePatternAction } from "./actions";
import { EditPatternForm, NewPatternForm } from "./pattern-forms";

/**
 * Migration 0081 — mağazanın özel desenleri. Ürün seçeneklerinde "Desen
 * seçimi iste" işaretli bir değer seçildiğinde vitrin bu listedeki AKTİF
 * desenleri gösterir. Silme yerine pasif yapma: geçmiş siparişler desene
 * bağlıdır; pasif desen vitrinde görünmez, yeni siparişte kabul edilmez.
 */
export default async function StorePatternsPage({ params }: { params: Promise<{ customerId: string; storeId: string }> }) {
  const { customerId, storeId } = await params;
  await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id, name, slug").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  const [{ data: patterns }, { count: requiringCount }] = await Promise.all([
    supabase
      .from("store_patterns")
      .select("id, name, image_url, thumb_url, sort_order, is_active")
      .eq("store_id", storeId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase.from("option_values").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("requires_pattern", true),
  ]);

  // Başlangıç desenleri sitenin kendi statik dosyası ("/images/..."); önizleme için mağazanın adresine çevrilir.
  const previewUrl = (url: string) => (url.startsWith("/") ? storePageUrl(store.slug, url) : url);
  const rows = patterns ?? [];

  return (
    <div>
      <Link href={`/dashboard/customers/${customerId}/stores/${storeId}`} className="text-xs text-foreground/50 hover:text-foreground hover:underline">
        ← {store.name}
      </Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">Desenler</h1>
      <p className="mt-1 text-sm text-foreground/60">
        Müşteri, ürün seçeneklerinde &quot;Desen seçimi iste&quot; işaretli bir değeri (ör. &quot;Özel desen&quot;) seçince bu
        listedeki aktif desenlerden birini seçer. Seçilen desen sepette, siparişte, e-postada ve sipariş detayında yazar.
        Şu an {requiringCount ?? 0} seçenek değeri desen istiyor.
      </p>

      <div className="mt-6 rounded-lg border border-black/10 p-4">
        <h2 className="text-sm font-semibold tracking-tight">Yeni desen</h2>
        <div className="mt-3">
          <NewPatternForm action={createPatternAction.bind(null, customerId, storeId)} />
        </div>
        <p className="mt-2 text-xs text-foreground/50">Kare görsel önerilir. Yükleme mağaza yöneticisi (admin) yetkisi ister.</p>
      </div>

      <div className="mt-6 rounded-lg border border-black/10 p-4">
        {rows.length === 0 ? (
          <p className="text-sm text-foreground/60">Henüz desen yok.</p>
        ) : (
          <ul className="divide-y divide-black/10">
            {rows.map((pattern) => (
              <li key={pattern.id} data-pattern-row className="flex flex-wrap items-center gap-4 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- statik dosya ya da store-branding kovası; küçük panel önizlemesi. */}
                <img
                  src={previewUrl(pattern.thumb_url ?? pattern.image_url)}
                  alt={pattern.name}
                  className={`h-16 w-16 shrink-0 rounded-md border border-black/10 object-cover ${pattern.is_active ? "" : "opacity-40"}`}
                />
                <div className="min-w-[240px] flex-1">
                  <EditPatternForm name={pattern.name} sortOrder={pattern.sort_order} action={updatePatternAction.bind(null, customerId, storeId, pattern.id)} />
                </div>
                <form action={setPatternActiveAction.bind(null, customerId, storeId, pattern.id, !pattern.is_active)}>
                  <button
                    type="submit"
                    className={`rounded-full border px-3 py-1 text-xs ${
                      pattern.is_active ? "border-emerald-600/30 text-emerald-700 hover:bg-emerald-50" : "border-black/15 text-foreground/60 hover:bg-black/5"
                    }`}
                  >
                    {pattern.is_active ? "Aktif — pasif yap" : "Pasif — aktif yap"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
