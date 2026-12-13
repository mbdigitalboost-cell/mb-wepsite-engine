import { storeBase } from "@/lib/sites/store-href";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { getPublicBrandBySlug } from "@/lib/commerce/public/brands";
import { getPublicProducts } from "@/lib/commerce/public/products";
import { toListingProducts } from "@/lib/commerce/public/listing";
import { getShippingFeeSettings } from "@/lib/commerce/public/shipping-fee-settings";
import { ProductCardGrid } from "@/components/commerce/public/product-card";
import { StoreContainer } from "@/components/commerce/public/store-container";
import { SilahiniSecBreadcrumb, SelectedBrandChip } from "@/components/commerce/public/silahini-sec-progress";
import { StorefrontCtaBand } from "@/components/commerce/public/storefront-cta-band";
import { storefrontDisplayClasses } from "@/lib/utils/storefront-typography";

/**
 * FAZ 7.2 — "Silahını Seç" akışı, adım 3: sonuçlar. `?model=` yoksa bu
 * markanın TÜM ürünleri (model listesi boş markalar için kaçış yolu, o
 * markanın kendi page.tsx'inden gelinir) — `?model=` varsa brand+model
 * eşleşen ürünler. getPublicProducts (lib/commerce/public/products.ts)
 * zaten brandId/model filtrelerini destekliyordu (Faz 2C STEP 33) — yeni
 * bir filtre parametresi eklemeye gerek yoktu. Aynı ProductGrid
 * (kategori sayfasının da kullandığı) yeniden kullanılıyor, kopyalanmadı.
 *
 * Faz 12 devamı (A) — ProductGrid artık KENDİSİ koyu tema (bkz.
 * product-grid.tsx'in kendi doc comment'i, /kategori/[categorySlug] ile
 * paylaşılıyor, o sayfa da bu fazda koyulaştırıldı) — bu yüzden önceki
 * turda burada geçici olarak eklenen açık renkli "kart" sarmalayıcı
 * (bg-[#F5F5F5]) artık gereksiz ve kaldırıldı; ProductGrid doğrudan
 * sayfanın #0A0A0A zemini üzerinde kendi başına okunur.
 */
export default async function StoreChooseWeaponResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string; brandSlug: string }>;
  searchParams: Promise<{ model?: string }>;
}) {
  const { storeSlug, brandSlug } = await params;
  const { model } = await searchParams;

  const store = await getStoreBySlug(storeSlug);
  if (!store) notFound();

  const brand = await getPublicBrandBySlug(store.id, brandSlug);
  if (!brand) notFound();

  // Vitrin V1 — ortak ProductCard; görseller tek sorgu + tek toplu imzalama (toListingProducts).
  const [products, shippingSettings] = await Promise.all([
    getPublicProducts(store.id, { brandId: brand.id, model: model || undefined }).then((list) => toListingProducts(store.id, list)),
    getShippingFeeSettings(store.id),
  ]);

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <StoreContainer className="py-10">
        <SilahiniSecBreadcrumb storeSlug={storeSlug} activeStep={3} brandName={brand.name} />
        <Link
          href={`${storeBase(storeSlug)}/silahini-sec/${brandSlug}`}
          className="mt-3 inline-block text-xs text-[#A3A3A3] hover:text-[#F5F5F5] hover:underline"
        >
          ← {brand.name}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className={`${storefrontDisplayClasses} text-2xl font-bold tracking-tight text-[#F5F5F5]`}>
            {brand.name}
            {model ? ` — ${model}` : ""}
          </h1>
          <SelectedBrandChip brandName={brand.name} />
        </div>

        {products.length === 0 ? (
          <p className="mt-6 text-sm text-[#A3A3A3]">Henüz ürün eklenmemiş.</p>
        ) : (
          <ProductCardGrid storeSlug={storeSlug} products={products} shippingSettings={shippingSettings} prioritizeFirst className="mt-6" />
        )}
      </StoreContainer>

      {/* Faz 12 devamı — bandın kendi py-14'üne dokunmadan, üstündeki ürün grid'iyle arasına nefes payı. */}
      <div className="mt-16">
        <StorefrontCtaBand storeId={store.id} storeSlug={storeSlug} />
      </div>
    </div>
  );
}
