import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getBrandModelsSuggestionMap } from "@/lib/commerce/brand-models";
import { getAdminCategoryOptions, getProductCategoryLinks } from "@/lib/commerce/category-options";
import { getProductOrderCount } from "@/lib/commerce/product-order-history";
import { findStoreSiteBySlug } from "@/lib/sites/registry";
import { storePageUrl } from "@/lib/sites/store-metadata";
import { productReadiness } from "@/components/dashboard/products/product-checks";
import { adminButtonClasses } from "@/components/dashboard/ui/button-classes";
import {
  ProductBasicsCard,
  ProductCard,
  ProductFormRoot,
  ProductInventoryCard,
  ProductOrganizationCard,
  ProductPricingCard,
  ProductVideoCard,
  ProductSeoCard,
  ProductStatusCard,
  ProductTitleBar,
} from "../product-form";
import { DeleteProductButton } from "../delete-product-button";
import { DuplicateProductButton } from "../duplicate-product-button";
import { updateProductAction, toggleProductActiveAction, deleteProductAction, duplicateProductAction } from "../actions";
import { ImagesTab } from "./images-tab";
import { VariantsTab } from "./variants-tab";
import { AddonsTab } from "./addons-tab";

/**
 * Faz 27 Kısım B — tek sayfa ürün formu (Shopify düzeni). Sekmeler kalktı:
 *  Sol: Temel bilgiler → Görseller → Fiyat → Stok → Renk ve seçenekler →
 *       Ek ürün alanları → Arama motoru görünümü.
 *  Sağ: Hazır mı? → Durum (Yayında / Taslak) → Ürün organizasyonu (çoklu
 *       kategori, marka, uyumlu modeller) → Kargo.
 *  Üstte yapışkan başlık çubuğu: geri, ad, durum, kayıt durumu, Mağazada
 *  gör, Kaydet (Admin Yenileme Faz 3; eski alttaki Kaydet çubuğunun yerine).
 *  Altında: Kopyala, Kalıcı Olarak Sil, Taslağa al / Yayınla (aynı işlemler).
 *
 * images-tab / variants-tab / addons-tab ve tüm action'ları DEĞİŞMEDEN
 * dikey bölümlere taşındı (Eylül'deki sekme birleştirmesiyle aynı mantık,
 * bu sefer sekme yerine bölüm). Temel alanlar ProductFormRoot'un tek
 * formuna `form` niteliğiyle bağlı — bkz. product-form.tsx.
 */
export default async function EditProductPage({
  params,
}: {
  params: Promise<{ customerId: string; storeId: string; productId: string }>;
}) {
  const { customerId, storeId, productId } = await params;
  const { isAdmin } = await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase.from("stores").select("id, name, slug").eq("id", storeId).eq("customer_id", customerId).maybeSingle();
  if (!store) notFound();

  const [{ data: product }, categoryOptions, { data: brands }, modelsByBrand, orderCount, categoryLinks, { data: variantRows }, { count: imageCount }] = await Promise.all([
    supabase.from("products").select("*").eq("id", productId).eq("store_id", storeId).maybeSingle(),
    getAdminCategoryOptions(storeId),
    supabase.from("brands").select("id, name").eq("store_id", storeId).order("name", { ascending: true }),
    getBrandModelsSuggestionMap(storeId),
    getProductOrderCount(storeId, productId),
    getProductCategoryLinks(storeId, productId),
    supabase.from("product_variants").select("id, stock, is_active").eq("product_id", productId).eq("store_id", storeId),
    // "Hazır mı?" için görsel sayısı (yalnız sayım).
    supabase.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", productId).eq("store_id", storeId),
  ]);
  if (!product) notFound();

  const toggleActive = toggleProductActiveAction.bind(null, customerId, storeId, productId, !product.is_active);
  const deleteAction = deleteProductAction.bind(null, customerId, storeId, productId);
  const duplicateAction = duplicateProductAction.bind(null, customerId, storeId, productId);
  // Faz 29 — arama önizlemesi mağazanın gerçek (temiz) adresini gösterir: t46store.com/urun/...
  const storeSite = findStoreSiteBySlug(store.slug);
  const storePathPrefix = storeSite ? new URL(storeSite.canonicalOrigin).host.replace(/^www\./, "") : `…/store/${store.slug}`;
  const variants = variantRows ?? [];
  const hasVariants = variants.length > 0;
  const productsPath = `/dashboard/customers/${customerId}/stores/${storeId}/products`;
  // "Mağazada gör": yalnız yayındaki üründe ve mağazanın yayın sitesi kayıtlıysa.
  const storefrontUrl = product.is_active && storeSite ? storePageUrl(store.slug, `/urun/${product.slug}`) : null;
  // "Hazır mı?" — yalnız kayıtlı veriden (uyarıdır; hiçbir şeyi engellemez).
  const readiness = productReadiness({
    imageCount: imageCount ?? 0,
    description: product.description,
    shortDescription: product.short_description,
    barcode: product.barcode,
    price: Number(product.price),
    isActive: product.is_active,
    hasVariantsWithoutStock: product.track_inventory && variants.some((variant) => variant.is_active && variant.stock <= 0),
  });

  return (
    <ProductFormRoot action={updateProductAction.bind(null, customerId, storeId, productId)}>
      <ProductTitleBar backHref={productsPath} title={product.name} isActive={product.is_active} storefrontUrl={storefrontUrl} saveLabel="Kaydet" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--admin-muted)]">
          {product.is_active
            ? "Görsel, renk ve ek alan değişiklikleri kendi bölümlerinde anında kaydedilir."
            : "Bu ürün taslak: mağazada görünmez. Bilgileri kaydedip hazır olunca “Yayınla”ya basın."}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <form action={duplicateAction}>
            <DuplicateProductButton action={duplicateAction} />
          </form>
          {isAdmin ? <DeleteProductButton productName={product.name} orderCount={orderCount} action={deleteAction} /> : null}
          <form action={toggleActive}>
            <button type="submit" className={adminButtonClasses(product.is_active ? "secondary" : "primary")}>
              {product.is_active ? "Taslağa al" : "Yayınla"}
            </button>
          </form>
        </div>
      </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="min-w-0 space-y-4">
            <ProductBasicsCard
              initial={{ name: product.name, shortDescription: product.short_description ?? "", description: product.description ?? "" }}
            />

            <ProductCard id="gorseller" title="Görseller" description="Birincil görsel kapak olur; liste sırası 'Sıra' ile belirlenir.">
              <ImagesTab customerId={customerId} storeId={storeId} productId={productId} />
            </ProductCard>

            <ProductVideoCard initialVideoUrl={product.video_url ?? ""} />

            <ProductPricingCard
              initial={{ price: Number(product.price), compareAtPrice: product.compare_at_price === null ? "" : Number(product.compare_at_price) }}
            />

            <ProductInventoryCard
              initial={{ sku: product.sku ?? "", barcode: product.barcode ?? "", stock: product.stock }}
              initialTrackInventory={product.track_inventory}
              hasVariants={hasVariants}
            />

            <ProductCard id="secenekler" title="Renk ve seçenekler">
              <details open={hasVariants} className="group">
                <summary className="cursor-pointer list-none rounded-lg border border-dashed border-[#D4D4D8] px-4 py-3 text-sm text-[#52525B] hover:border-[var(--admin-text)] group-open:mb-4">
                  {hasVariants ? "Renkler ve varyantlar" : "+ Beden veya renk gibi seçenekler ekleyin"}
                </summary>
                <VariantsTab customerId={customerId} storeId={storeId} productId={productId} />
              </details>
            </ProductCard>

            <ProductCard id="ek-alanlar" title="Ek ürün alanları" description="Kılıf üstü yazı gibi ücretli ekler.">
              <AddonsTab customerId={customerId} storeId={storeId} productId={productId} basePrice={Number(product.price)} />
            </ProductCard>

            <ProductSeoCard
              storePathPrefix={storePathPrefix}
              initialIsActive={product.is_active}
              initial={{
                name: product.name,
                slug: product.slug,
                seoTitle: product.seo_title ?? "",
                seoDescription: product.seo_description ?? "",
                sortOrder: product.sort_order,
              }}
            />
          </div>

          <aside className="space-y-4 lg:sticky lg:top-[136px]">
            <ProductCard title="Hazır mı?" description="Kayıtlı bilgilere göre; kaydettikten sonra güncellenir.">
              <ul className="space-y-2.5">
                {readiness.map((item) => (
                  <li key={item.key} className="flex items-start gap-2.5 text-sm">
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${item.ok ? "bg-[#dcfce7] text-[#166534]" : "bg-[#fef3c7] text-[#92400e]"}`}
                    >
                      {item.ok ? "✓" : "!"}
                    </span>
                    <span>
                      <span className="block text-[var(--admin-text)]">
                        {item.label}
                        <span className="sr-only">{item.ok ? " — tamam" : " — eksik"}</span>
                      </span>
                      {item.hint ? <span className="block text-xs text-[var(--admin-muted)]">{item.hint}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            </ProductCard>
            <ProductStatusCard initialIsActive={product.is_active} initialPersonalized={product.is_personalized_non_returnable} />
            <ProductOrganizationCard
              categoryOptions={categoryOptions}
              initialCategoryIds={categoryLinks.ids}
              initialPrimaryCategoryId={categoryLinks.primaryId ?? product.category_id}
              brandOptions={brands ?? []}
              initialBrandId={product.brand_id ?? ""}
              modelsByBrand={modelsByBrand}
              initialModels={product.models ?? []}
            />
            <ProductCard title="Kargo">
              <p className="text-xs text-[var(--admin-muted)]">
                Ürün bazlı desi alanı henüz yok; Basit Kargo gönderiminde mağazanın varsayılan desi/kg değeri kullanılır.{" "}
                <Link href={`/dashboard/customers/${customerId}/stores/${storeId}/shipping`} className="text-[var(--admin-text)] underline underline-offset-2">
                  Kargo ayarları →
                </Link>
              </p>
            </ProductCard>
          </aside>
        </div>
    </ProductFormRoot>
  );
}
