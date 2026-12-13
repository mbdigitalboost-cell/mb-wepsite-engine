import { storeBase } from "@/lib/sites/store-href";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { buildStorePageMetadata } from "@/lib/sites/store-metadata";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { getShippingFeeSettings } from "@/lib/commerce/public/shipping-fee-settings";
import { searchPublicProducts } from "@/lib/commerce/public/search";
import { toListingProducts } from "@/lib/commerce/public/listing";
import { normalizeSearchQuery, SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from "@/lib/commerce/search-query";
import { ProductCardGrid } from "@/components/commerce/public/product-card";
import { StoreContainer } from "@/components/commerce/public/store-container";
import { storefrontDisplayClasses } from "@/lib/utils/storefront-typography";

/** Vitrin V1 — arama sonuçları dizine alınmaz ve sitemap'e girmez. */
export async function generateMetadata({ params }: { params: Promise<{ storeSlug: string }> }): Promise<Metadata> {
  const { storeSlug } = await params;
  const store = await getStoreBySlug(storeSlug);
  return buildStorePageMetadata({
    storeSlug,
    path: "/ara",
    storeName: store?.name,
    title: "Ürün Ara",
    description: null,
    noindex: true,
    imagePath: "/paylasim",
  });
}

/**
 * Vitrin V1 — /ara?q=… mağaza içi ürün araması (header'daki arama formu).
 * Aktif ürünlerde ad, SKU ve uyumlu modeller (lib/commerce/public/search.ts).
 * En az 2 karakter; sonuçlar ortak ProductCard ızgarasıyla; sonuç yoksa
 * "Silahını Seç" yönlendirmesi.
 */
export default async function StoreSearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { storeSlug } = await params;
  const { q } = await searchParams;

  const store = await getStoreBySlug(storeSlug);
  if (!store) notFound();

  const query = normalizeSearchQuery(q);
  const rawValue = (Array.isArray(q) ? q[0] : q)?.slice(0, SEARCH_MAX_LENGTH) ?? "";
  const [results, shippingSettings] = await Promise.all([
    query ? searchPublicProducts(store.id, query).then((products) => toListingProducts(store.id, products)) : Promise.resolve([]),
    getShippingFeeSettings(store.id),
  ]);
  const base = storeBase(storeSlug);

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <StoreContainer className="py-10">
        <h1 className={`${storefrontDisplayClasses} text-2xl font-bold tracking-tight text-[#F5F5F5]`}>
          {query ? `“${query}” için sonuçlar` : "Ürün Ara"}
        </h1>

        <form action={`${base}/ara`} method="get" role="search" className="mt-5 flex max-w-xl gap-2">
          <label htmlFor="search-page-input" className="sr-only">
            Ürün, model ya da stok kodu ara
          </label>
          <input
            id="search-page-input"
            type="search"
            name="q"
            defaultValue={rawValue}
            required
            minLength={SEARCH_MIN_LENGTH}
            maxLength={SEARCH_MAX_LENGTH}
            placeholder="Ürün, model ya da stok kodu (ör. TP9)"
            className="h-11 min-w-0 flex-1 rounded-full border-[1.5px] border-[#3A3A3A] bg-[#171717] px-4 text-sm text-[#F5F5F5] placeholder:text-[#6B6B6B] focus:border-(--store-accent-text) focus:outline-none"
          />
          <button
            type="submit"
            className={`${storefrontDisplayClasses} inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-(--store-accent) px-5 text-sm font-semibold text-(--store-accent-ink) transition-colors hover:bg-(--store-accent-hover)`}
          >
            <Search size={16} aria-hidden="true" />
            Ara
          </button>
        </form>

        {!query ? (
          <p className="mt-6 text-sm text-[#A3A3A3]">Aramak için en az {SEARCH_MIN_LENGTH} karakter yazın.</p>
        ) : results.length > 0 ? (
          <>
            <p className="mt-6 text-sm text-[#A3A3A3]">{results.length} ürün bulundu.</p>
            <ProductCardGrid storeSlug={storeSlug} products={results} shippingSettings={shippingSettings} prioritizeFirst className="mt-4" />
          </>
        ) : (
          <div className="mt-8 flex flex-col items-center gap-4 rounded-[14px] border border-[#292929] bg-[#171717] px-6 py-12 text-center">
            <p className="text-sm text-[#A3A3A3]">“{query}” ile eşleşen ürün bulunamadı. Silahınızın markasını ve modelini seçerek uyumlu ürünleri görebilirsiniz.</p>
            <Link
              href={`${base}/silahini-sec`}
              className={`${storefrontDisplayClasses} rounded-full bg-(--store-accent) px-6 py-3 text-sm font-semibold text-(--store-accent-ink) transition-colors hover:bg-(--store-accent-hover)`}
            >
              Silahını Seç
            </Link>
          </div>
        )}
      </StoreContainer>
    </div>
  );
}
