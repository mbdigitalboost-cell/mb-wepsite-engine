import Link from "next/link";
import { storeBase } from "@/lib/sites/store-href";
import { storefrontDisplayClasses } from "@/lib/utils/storefront-typography";
import { StoreContainer as Container } from "@/components/commerce/public/store-container";
import type { StorefrontHomeProps } from "@/lib/commerce/public/storefront-showcase-types";
import {
  SilahiniSecBridgeSection,
  KydexCollectionSection,
  FeaturedProductsSection,
  AllProductsSection,
  BrandStatementSection,
  OtherCategoriesSection,
  TrustBadgesSection,
  InstagramSection,
} from "@/lib/sites/taktikalp46/homepage-sections";

/**
 * Taktikalp46 ana sayfa gövdesi: hero + güven şeridi + Kydex bölümleri.
 *
 * Faz 39 Adım 2.4 — bu JSX önceden ortak mağaza sayfasının
 * (app/store/[storeSlug]/page.tsx) içindeydi; ikinci bir mağaza açılsa aynı
 * hero'yu ve aynı bölümleri gösterirdi. BİREBİR taşındı: metin, sınıf, sıra
 * ve görsel aynı; üretilen HTML değişmez. Veriler (markalar, kategoriler,
 * ürünler, kargo/iade iddiaları) hâlâ ortak sayfadan, mağazanın kendi
 * veritabanı kayıtlarından gelir.
 *
 * Tasarım notları (eski yerinden korunarak):
 * - Hero: tam genişlik arka plan fotoğrafı + soldan sağa koyulaşan gradyan +
 *   metin fotoğrafın üzerinde (Faz 7.3 devam #2 kompozisyonu; iki sütunlu
 *   deneme kullanıcı geri bildirimiyle geri alındı). Büyük başlık sayfanın
 *   tek <h1>'idir.
 * - İstatistik şeridi BİLEREK yok (uydurma sayı yasağı).
 * - Güven şeridi hero'nun hemen altında (tasarım kanvasındaki konumu).
 * - Bölüm sırası (Vitrin V2): öne çıkan ürünler → Silahını Seç köprüsü →
 *   Kydex koleksiyonu → tüm ürünler (öne çıkanlar hariç) → marka cümlesi →
 *   diğer kategoriler → Instagram. "Neden Kydex?" kaldırıldı.
 *   Verisi olmayan bölüm kendi içinde null döner; Instagram, profilde adres
 *   yoksa hiç çağrılmaz (linksiz render edilmeyi desteklemez).
 */
export function StorefrontHome({
  storeSlug,
  brands,
  topLevelCategories,
  featuredProducts,
  latestProducts,
  shippingSettings,
  instagramUrl,
  freeShippingClaim,
  returnsEnabled,
}: StorefrontHomeProps) {
  const featuredIds = new Set(featuredProducts.map((product) => product.id));
  return (
    <>
      <section className="relative isolate overflow-hidden bg-neutral-950">
        <div className="relative h-[600px] w-full sm:h-[640px] lg:h-[720px]">
          {/*
            Vitrin V2 — yeni hero: mobil (1080×1350) ve masaüstü (1920×1080) ayrı kadraj.
            <picture> + fetchPriority="high": LCP görseli ilk istekte, doğru boyutta iner.
            Eski /images/hero/kydex-* dosyası silinmedi, yalnız burada kullanılmıyor.
          */}
          <picture>
            <source media="(max-width: 639px)" type="image/webp" srcSet="/images/taktikalp46/hero/t46-hero-mobile.webp" />
            <source media="(max-width: 639px)" srcSet="/images/taktikalp46/hero/t46-hero-mobile.jpg" />
            <source type="image/webp" srcSet="/images/taktikalp46/hero/t46-hero-desktop.webp" />
            <img
              src="/images/taktikalp46/hero/t46-hero-desktop.jpg"
              alt="Taktikalp46 Kydex tabanca kılıfı, sahada taktik kemer üzerinde"
              width={1920}
              height={1080}
              fetchPriority="high"
              loading="eager"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-center sm:object-[75%_center] lg:object-[85%_center]"
            />
          </picture>
          {/* Masaüstü: soldan (#0A0A0A) sağa saydamlaşan gradyan — metin solda okunur. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden sm:block"
            style={{ background: "linear-gradient(90deg, #0A0A0A 0%, rgba(10,10,10,0.85) 30%, rgba(10,10,10,0.35) 60%, rgba(10,10,10,0) 100%)" }}
          />
          {/* Mobil: metin altta; aşağıdan yukarı koyulaşan gradyan. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 sm:hidden"
            style={{ background: "linear-gradient(0deg, #0A0A0A 0%, rgba(10,10,10,0.88) 38%, rgba(10,10,10,0.25) 70%, rgba(10,10,10,0.1) 100%)" }}
          />

          <div className="relative flex h-full items-end sm:items-center">
            <Container className="pb-10 sm:pb-0">
              <h1
                className={`${storefrontDisplayClasses} max-w-2xl text-3xl font-bold uppercase leading-tight text-white sm:text-5xl lg:text-6xl`}
              >
                SAHADA GÜVEN, HER PARÇADA <span className="text-(--store-accent-text)">KALİTE</span>
              </h1>
              <p className="mt-4 max-w-md text-sm text-white/80 sm:text-base lg:text-lg">
                Kydex&apos;in hassasiyeti. Sahaya hazır performans.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href={`${storeBase(storeSlug)}/silahini-sec`}
                  className={`${storefrontDisplayClasses} inline-flex h-14 w-full items-center justify-center rounded-full bg-(--store-accent) px-8 text-base font-semibold text-(--store-accent-ink) transition-colors hover:bg-(--store-accent-hover) sm:w-auto`}
                >
                  Silahını Seç
                </Link>
                <Link
                  href={`${storeBase(storeSlug)}/kategoriler`}
                  className={`${storefrontDisplayClasses} inline-flex h-14 w-full items-center justify-center rounded-full border-2 border-white px-8 text-base font-semibold text-white transition-colors hover:bg-white/10 sm:w-auto`}
                >
                  Tüm Kategoriler
                </Link>
              </div>
            </Container>
          </div>

          <div className="absolute bottom-5 right-5 hidden max-w-[200px] rounded-[14px] border border-white/15 bg-black/50 px-4 py-3 backdrop-blur-sm sm:block">
            <p className={`${storefrontDisplayClasses} text-xs font-semibold text-white`}>Isıl Şekillendirilmiş Kydex</p>
          </div>
        </div>
      </section>

      <TrustBadgesSection freeShippingClaim={freeShippingClaim} returnsEnabled={returnsEnabled} />

      <div>
        {/* Vitrin V2 — "Neden Kydex?" kaldırıldı; Öne Çıkan Ürünler güven şeridinin hemen altında. */}
        <FeaturedProductsSection storeSlug={storeSlug} products={featuredProducts} shippingSettings={shippingSettings} headingFont={storefrontDisplayClasses} />
        <SilahiniSecBridgeSection storeSlug={storeSlug} brands={brands} headingFont={storefrontDisplayClasses} />
        <KydexCollectionSection storeSlug={storeSlug} categories={topLevelCategories} headingFont={storefrontDisplayClasses} />
        {/* Aynı ürün iki listede görünmesin: Tüm Ürünler öne çıkanları tekrar etmez. */}
        <AllProductsSection storeSlug={storeSlug} products={latestProducts.filter((product) => !featuredIds.has(product.id))} shippingSettings={shippingSettings} headingFont={storefrontDisplayClasses} />
        <BrandStatementSection headingFont={storefrontDisplayClasses} />
        <OtherCategoriesSection storeSlug={storeSlug} categories={topLevelCategories} headingFont={storefrontDisplayClasses} />
        {instagramUrl ? <InstagramSection instagramUrl={instagramUrl} headingFont={storefrontDisplayClasses} /> : null}
      </div>
    </>
  );
}
