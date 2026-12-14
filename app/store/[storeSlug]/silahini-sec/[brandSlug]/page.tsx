import { storeBase } from "@/lib/sites/store-href";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildStorePageMetadata } from "@/lib/sites/store-metadata";
import Image from "next/image";
import Link from "next/link";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { getPublicBrandBySlug, getPublicBrandModelCards } from "@/lib/commerce/public/brands";
import { getPublicProducts } from "@/lib/commerce/public/products";
import { StoreContainer } from "@/components/commerce/public/store-container";
import { SilahiniSecBreadcrumb, SelectedBrandChip } from "@/components/commerce/public/silahini-sec-progress";
import { StorefrontCtaBand } from "@/components/commerce/public/storefront-cta-band";
import { storefrontButtonClasses } from "@/lib/utils/storefront-button-classes";
import { storefrontDisplayClasses, storefrontMonoClasses } from "@/lib/utils/storefront-typography";

/** Faz 28 — mutlak canonical + OG url (lib/sites/store-metadata.ts). */
export async function generateMetadata({ params }: { params: Promise<{ storeSlug: string; brandSlug: string }> }): Promise<Metadata> {
  const { storeSlug, brandSlug } = await params;
  return buildStorePageMetadata({ storeSlug, path: `/silahini-sec/${brandSlug}`, imagePath: "/paylasim" });
}

/**
 * FAZ 7.2 — "Silahını Seç" akışı, adım 2: model seçimi. Model listesi
 * BOŞSA (bu markada henüz hiçbir üründe model girilmemişse — Faz 7.1'in
 * admin "Model" alanı boş bırakılmış olabilir) akışı tıkamıyor: bir boş
 * durum mesajı + o markanın TÜM ürünlerini gösteren bir link sunuyor
 * (aynı /sonuclar sayfası, sadece ?model= olmadan).
 *
 * Site Tasarımı v3 + Silahını Seç Sistemi devir metni, Kısım B — SAVUNMA
 * DERİNLİĞİ: /silahini-sec'in kendi marka ızgarası artık 0 ürünlü bir
 * markayı (SARSILMAZ/GLOCK) hiç tıklanabilir yapmıyor, ama biri BU
 * sayfaya doğrudan bir linkle gelirse (ör. paylaşılmış URL) GERÇEKTEN
 * 0 ürünü olan bir marka için model/sonuç akışına hiç girmeden nazik
 * bir boş-durum ekranı gösteriliyor — kanvasın kendi boş-durum kart
 * dili (components/commerce/public/product-grid.tsx'in "Henüz ürün
 * eklenmemiş" paterniyle AYNI ton) yeniden kullanıldı, yeni bir dil
 * icat edilmedi.
 *
 * Faz 12 devamı — v2 koyu tema (bkz. silahini-sec-progress.tsx'in doc
 * comment'i: bu akış tenant-bağımsız/genel).
 */
export default async function StoreChooseWeaponBrandPage({
  params,
}: {
  params: Promise<{ storeSlug: string; brandSlug: string }>;
}) {
  const { storeSlug, brandSlug } = await params;

  const store = await getStoreBySlug(storeSlug);
  if (!store) notFound();

  const brand = await getPublicBrandBySlug(store.id, brandSlug);
  if (!brand) notFound();

  const [models, products] = await Promise.all([
    // Görselli model kartları (tek toplu okuma); aktif ürünü olmayan model listelenmez.
    getPublicBrandModelCards(store.id, brand.id, storeBase(storeSlug)),
    getPublicProducts(store.id, { brandId: brand.id }),
  ]);

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <StoreContainer className="py-10">
        <SilahiniSecBreadcrumb storeSlug={storeSlug} activeStep={2} brandName={brand.name} />
        <Link
          href={`${storeBase(storeSlug)}/silahini-sec`}
          className="mt-3 inline-block text-xs text-[#A3A3A3] hover:text-[#F5F5F5] hover:underline"
        >
          ← Markalar
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className={`${storefrontDisplayClasses} text-2xl font-bold tracking-tight text-[#F5F5F5]`}>{brand.name}</h1>
          <SelectedBrandChip brandName={brand.name} />
        </div>

        {products.length === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-4 rounded-[14px] border border-[#292929] bg-[#171717] px-6 py-12 text-center">
            <p className="text-sm text-[#A3A3A3]">Bu markada henüz ürün yok.</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href={`${storeBase(storeSlug)}/silahini-sec`} className={storefrontButtonClasses}>
                Silahını Seç&apos;e Dön
              </Link>
              <Link
                href={`${storeBase(storeSlug)}/kategoriler`}
                className="text-sm font-medium text-(--store-accent-text) hover:text-(--store-accent-text-hover)"
              >
                Tüm Kategoriler&apos;e Göz At
              </Link>
            </div>
          </div>
        ) : models.length === 0 ? (
          <div className="mt-6">
            <p className="text-sm text-[#A3A3A3]">Bu markada henüz model girilmemiş.</p>
            <Link
              href={`${storeBase(storeSlug)}/silahini-sec/${brandSlug}/sonuclar`}
              className="mt-3 inline-block text-sm font-medium text-(--store-accent-text) underline-offset-2 hover:text-(--store-accent-text-hover) hover:underline"
            >
              Tüm {brand.name} Ürünlerini Gör →
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm text-[#A3A3A3]">Bir model seçin.</p>
            <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {models.map((model) => (
                <li key={model.name}>
                  <Link
                    href={`${storeBase(storeSlug)}/silahini-sec/${brandSlug}/sonuclar?model=${encodeURIComponent(model.name)}`}
                    className={
                      model.imageUrl
                        ? "group flex h-full flex-col overflow-hidden rounded-[14px] border border-[#292929] bg-[#171717] transition-colors hover:border-(--store-accent-text)"
                        : `${storefrontDisplayClasses} flex h-20 items-center justify-center rounded-[14px] border border-[#292929] bg-[#171717] p-4 text-center text-sm font-semibold text-[#F5F5F5] transition-colors hover:border-(--store-accent-text)`
                    }
                  >
                    {model.imageUrl ? (
                      <>
                        <span className="relative block aspect-square overflow-hidden bg-[#0F0F0F]">
                          <Image
                            src={model.imageUrl}
                            alt={`${brand.name} ${model.name}`}
                            fill
                            unoptimized
                            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </span>
                        <span className="flex flex-col gap-0.5 px-3 py-3">
                          <span className={`${storefrontDisplayClasses} text-sm font-semibold text-[#F5F5F5]`}>{model.name}</span>
                          <span className={`${storefrontMonoClasses} text-[11px] text-[#A3A3A3]`}>{model.productCount} ürün</span>
                        </span>
                      </>
                    ) : (
                      model.name
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </StoreContainer>

      {/* Faz 12 devamı — bandın kendi py-14'üne dokunmadan, üstündeki grid'le arasına nefes payı. */}
      <div className="mt-16">
        <StorefrontCtaBand storeId={store.id} storeSlug={storeSlug} />
      </div>
    </div>
  );
}
