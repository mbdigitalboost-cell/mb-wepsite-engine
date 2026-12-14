import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { ImageOff, Play } from "lucide-react";
import { storeBase } from "@/lib/sites/store-href";
import type { ListingProduct } from "@/lib/commerce/public/listing";
import { productQualifiesForFreeShipping, type ShippingFeeSettings } from "@/lib/commerce/shipping-fee";
import { formatPrice } from "@/lib/utils/format-price";
import { storefrontDisplayClasses, storefrontMonoClasses } from "@/lib/utils/storefront-typography";

/**
 * Vitrin V1 — TEK ortak ürün kartı. Kategori, Silahını Seç sonuçları,
 * arama, ürün sayfasının Benzer/Çok Satanlar bölümleri ve mağaza vitrinleri
 * hep bunu kullanır (önceden üç ayrı kart kodu vardı).
 *
 *  - Kartın tamamı tek <Link>; içinde buton yok (iç içe interaktif eleman
 *    olmaz — önceki kartın erişilebilirlik kararı korunuyor).
 *  - Görsel kare (aspect-square, object-cover); masaüstünde hover'da varsa
 *    ikinci görsel yumuşak geçişle görünür. Görsel yoksa ImageOff.
 *  - Ürün adı 2 satır; fiyat bloğu kartın altına sabit → kart yükseklikleri eşit.
 *  - Rozetler YALNIZ gerçek veriden: indirim (compare-at), Tükendi (stok),
 *    Ücretsiz Kargo (mağazanın kargo ayarındaki eşik). "Yeni", "Çok satan",
 *    puan/yorum gibi keyfi rozet yok.
 *
 * Görseller kısa ömürlü imzalı URL'ler (her istekte değişir) — Next görsel
 * optimizasyonunun önbelleği işe yaramayacağı ve imza yolu remotePatterns'ta
 * olmadığı için `unoptimized` (ürün sayfasıyla aynı karar).
 */
export function ProductCard({
  storeSlug,
  product,
  shippingSettings,
  priority = false,
}: {
  storeSlug: string;
  product: ListingProduct;
  /** Ücretsiz Kargo rozeti için mağazanın gerçek kargo ayarı; verilmezse rozet yok. */
  shippingSettings?: ShippingFeeSettings | null;
  /** İlk ekrandaki kartlar için (en fazla ilk 4) — görsel tembel yüklenmez. */
  priority?: boolean;
}) {
  const { display } = product;
  const discountPercent =
    display.compareAtPrice !== null && display.compareAtPrice > display.price
      ? Math.round(((display.compareAtPrice - display.price) / display.compareAtPrice) * 100)
      : null;
  const freeShipping = shippingSettings ? productQualifiesForFreeShipping(display.price, shippingSettings) : false;
  const soldOut = !product.inStock;
  const sizes = "(min-width:1024px) 25vw, (min-width:768px) 33vw, 50vw";

  return (
    <Link
      href={`${storeBase(storeSlug)}/urun/${product.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-[14px] border border-[#292929] bg-[#171717] transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-(--store-accent-text) focus-visible:border-(--store-accent-text) focus-visible:outline-none"
    >
      <div className={`relative aspect-square w-full overflow-hidden bg-[#1D1D1B] ${soldOut ? "opacity-60" : ""}`}>
        {product.imageUrl ? (
          <>
            <Image
              src={product.imageUrl}
              alt={product.name}
              fill
              unoptimized
              priority={priority}
              sizes={sizes}
              className={`object-cover transition-opacity duration-500 ${product.secondaryImageUrl ? "lg:group-hover:opacity-0" : ""}`}
            />
            {product.secondaryImageUrl ? (
              <Image
                src={product.secondaryImageUrl}
                alt=""
                aria-hidden="true"
                fill
                unoptimized
                sizes={sizes}
                className="hidden object-cover opacity-0 transition-opacity duration-500 lg:block lg:group-hover:opacity-100"
              />
            ) : null}
          </>
        ) : (
          <div className="flex h-full items-center justify-center">
            <ImageOff size={28} strokeWidth={1.5} className="text-[#4A4A46]" aria-hidden="true" />
          </div>
        )}

        {discountPercent !== null || soldOut || freeShipping ? (
          <div className="absolute left-2 top-2 flex flex-col items-start gap-1.5">
            {soldOut ? <Badge tone="muted">Tükendi</Badge> : null}
            {discountPercent !== null ? <Badge tone="accent">%{discountPercent}</Badge> : null}
            {freeShipping && !soldOut ? <Badge tone="outline">Ücretsiz Kargo</Badge> : null}
          </div>
        ) : null}

        {/* Ürün videosu işareti: yalnız bilgi; kartın tamamı zaten ürün sayfasına gider. */}
        {product.video ? (
          <span
            data-video-indicator
            title="Bu ürünün videosu var"
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white ring-1 ring-white/20"
          >
            <Play size={12} fill="currentColor" aria-hidden="true" />
            <span className="sr-only">Videolu ürün</span>
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        {/* Marka satırı da her kartta yer tutar (markasız ürün kartı kısa kalmasın). */}
        <p className={`${storefrontMonoClasses} h-4 truncate text-[10px] uppercase leading-4 tracking-wider text-[#6B6B6B] sm:text-[11px]`}>{product.brand?.name ?? "\u00a0"}</p>
        <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-[13px] font-medium leading-5 text-[#F5F5F5] sm:text-sm">{product.name}</p>
        <div className="mt-auto pt-2.5">
          {/* Satır her kartta yer tutar (yoksa görünmez) — "Başlangıç"lı ve "Başlangıç"sız kartlar eşit yükseklikte kalır. */}
          <p className={`${storefrontMonoClasses} h-[15px] text-[10px] uppercase leading-[15px] tracking-wider text-[#A3A3A3]`} aria-hidden={!display.from}>
            {display.from ? "Başlangıç" : "\u00a0"}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className={`${storefrontMonoClasses} text-[15px] font-bold text-(--store-accent-text) sm:text-base`}>{formatPrice(display.price)}</span>
            {discountPercent !== null && display.compareAtPrice !== null ? (
              <span className={`${storefrontMonoClasses} text-xs text-[#6B6B6B] line-through`}>{formatPrice(display.compareAtPrice)}</span>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  );
}

function Badge({ tone, children }: { tone: "accent" | "muted" | "outline"; children: ReactNode }) {
  const toneClass =
    tone === "accent"
      ? "bg-(--store-accent) text-(--store-accent-ink)"
      : tone === "muted"
        ? "bg-[#0A0A0A]/85 text-[#F5F5F5] border border-[#3A3A3A]"
        : "bg-[#0A0A0A]/75 text-[#F5F5F5] border border-[#F5F5F5]/30";
  return <span className={`${storefrontMonoClasses} rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${toneClass}`}>{children}</span>;
}

/** Kart ızgarası: 2 sütun (mobil), 3 (md), 4 (lg). İlk 4 kart `priority`. */
export function ProductCardGrid({
  storeSlug,
  products,
  shippingSettings,
  prioritizeFirst = false,
  className = "",
}: {
  storeSlug: string;
  products: ListingProduct[];
  shippingSettings?: ShippingFeeSettings | null;
  /** Ekranın üst kısmındaki ızgaralar için ilk 4 görsel öncelikli yüklenir. */
  prioritizeFirst?: boolean;
  className?: string;
}) {
  return (
    <ul className={`grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-5 lg:grid-cols-4 ${className}`}>
      {products.map((product, index) => (
        <li key={product.id} className="h-full">
          <ProductCard storeSlug={storeSlug} product={product} shippingSettings={shippingSettings} priority={prioritizeFirst && index < 4} />
        </li>
      ))}
    </ul>
  );
}

/** Başlıklı kart bölümü (Benzer Ürünler, Çok Satanlar …). Ürün yoksa hiçbir şey render edilmez. */
export function ProductCardSection({
  storeSlug,
  heading,
  products,
  shippingSettings,
  action,
}: {
  storeSlug: string;
  heading: string;
  products: ListingProduct[];
  shippingSettings?: ShippingFeeSettings | null;
  /** Başlığın sağındaki isteğe bağlı bağlantı (ör. "Tümünü Gör"). */
  action?: ReactNode;
}) {
  if (products.length === 0) return null;
  return (
    <section className="mt-14">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <h2 className={`${storefrontDisplayClasses} text-lg font-bold text-[#F5F5F5] sm:text-xl`}>{heading}</h2>
        {action}
      </div>
      <ProductCardGrid storeSlug={storeSlug} products={products} shippingSettings={shippingSettings} />
    </section>
  );
}
