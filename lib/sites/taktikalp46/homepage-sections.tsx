import { storeBase } from "@/lib/sites/store-href";
import Link from "next/link";
import { Truck, ShieldCheck, RotateCcw, Headphones } from "lucide-react";
import type { ListingProduct } from "@/lib/commerce/public/listing";
import type { CategoryShelf } from "@/lib/commerce/public/category-shelves-rules";
import type { ShippingFeeSettings } from "@/lib/commerce/shipping-fee";
import { storefrontDisplayClasses, storefrontMonoClasses } from "@/lib/utils/storefront-typography";
import { StoreContainer as Container } from "@/components/commerce/public/store-container";
import { ProductCard, ProductCardGrid } from "@/components/commerce/public/product-card";

/**
 * FAZ 7.3 follow-up — Taktikalp46'nın v2 ana sayfa bölümleri (hero'nun
 * altı). Kasıtlı olarak `components/commerce/public/homepage-sections/
 * store-homepage-sections.tsx`'in İÇİNE değil, tamamen AYRI bir dosyaya
 * kondu — o bileşen hâlâ jenerik/tenant-agnostic kalmak zorunda (her
 * mağazanın store_homepage_sections satırlarını render eder), bu dosya
 * ise açıkça Taktikalp46'ya özel, hardcoded bir tasarım. Sadece
 * app/store/[storeSlug]/page.tsx'ten çağrılıyor; layout.tsx'e ya da başka
 * hiçbir route'a eklenmedi, yani /kategoriler, /silahini-sec gibi diğer
 * sayfalar bundan etkilenmiyor.
 *
 * Her bölüm PROPS üzerinden gerçek veri alıyor (page.tsx zaten
 * getPublicCategories/getPublicBrandsWithProducts/getPublicProducts/
 * getPublicStoreProfile'ı çağırmış durumda) — burada yeni bir Supabase
 * sorgusu YOK. Veri yoksa (marka/ürün/Instagram linki) ilgili bölüm hiç
 * render edilmiyor; sahte veri asla eklenmedi (bkz. her bölümün kendi
 * erken-dönüş kontrolü).
 */

/** `headingFont` çağıranlardan storefrontDisplayClasses geliyor (uppercase/tracking-wide zaten onun içinde) — burada SADECE kalınlık ekleniyor, çakışan bir ikinci uppercase/tracking class'ı YOK. */
const HEADING = "font-bold";


/**
 * 4. Öne Çıkan Kydex Ürünler — gerçek ürünler (page.tsx en fazla 4
 * gönderiyor), yıldız YOK. Ürün yoksa render edilmez.
 *
 * FAZ 7.3 follow-up — `imageUrl` artık page.tsx'te her ürün için ayrıca
 * çözülen gerçek birincil ürün fotoğrafı (getPublicProductImages,
 * product-images bucket'ından imzalı URL) — önceden burada hardcoded boş
 * bir <div> vardı. Görseli olmayan (nadir) bir ürün için sahte bir görsel
 * uydurmak yerine nötr bir ikon (ImageOff) gösteriliyor.
 */
export function FeaturedProductsSection({
  storeSlug,
  products,
  shippingSettings,
  headingFont,
}: {
  storeSlug: string;
  products: ListingProduct[];
  shippingSettings: ShippingFeeSettings;
  headingFont: string;
}) {
  if (products.length === 0) return null;

  // Vitrin V1 — ortak ProductCard (kartın tamamı bağlantı; ayrı "İncele" butonu kaldırıldı).
  return (
    <div className="bg-[#0A0A0A] py-14">
      <Container>
        <h2 className={`${HEADING} ${headingFont} mb-6 text-[26px] text-[#F5F5F5]`}>Öne Çıkan Kydex Ürünler</h2>
        <ProductCardGrid storeSlug={storeSlug} products={products} shippingSettings={shippingSettings} />
      </Container>
    </div>
  );
}

/** 6. "Güvenle Taşı." marka statement — statik. */
export function BrandStatementSection({ headingFont }: { headingFont: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 bg-[#0A0A0A] py-20 text-center">
      <h2 className={`${HEADING} ${headingFont} text-[44px] text-white`}>Güvenle Taşı.</h2>
      <div className={`${headingFont} text-sm font-semibold tracking-wide text-(--store-accent-text)`}>TAKTİKALP46</div>
      <p className="mt-2 max-w-md text-[13px] text-[#A3A3A3]">
        Günlük taşıma, saha kullanımı ve ekipman ihtiyaçları için tasarlanan ürünler.
      </p>
    </div>
  );
}

/**
 * Vitrin V2 — kategori rafları: ürünü olan her üst kategori için bir bölüm
 * (menü sırasıyla). Başlık kategori adı; sağda "Tümünü Gör (N) →" (N = kategori
 * + alt kategorilerdeki aktif ürün sayısı). Dolu alt kategoriler çip olarak.
 * En fazla 4 ürün, ortak ProductCard. Masaüstü (md+) tek satır 4 sütun;
 * mobilde yatay kaydırmalı şerit (snap, kart ≈ %75 genişlik, kaydırma çubuğu
 * gizli) — şerit kendi içinde kayar, sayfa yatay taşmaz. Veri ve seçim kuralı
 * ortak motorda (lib/commerce/public/category-shelves-rules.ts).
 */
export function CategoryShelvesSection({
  storeSlug,
  shelves,
  shippingSettings,
  headingFont,
}: {
  storeSlug: string;
  shelves: CategoryShelf<ListingProduct>[];
  shippingSettings: ShippingFeeSettings;
  headingFont: string;
}) {
  if (shelves.length === 0) return null;

  return (
    <div className="bg-[#0A0A0A] pb-6">
      {shelves.map((shelf) => {
        const href = `${storeBase(storeSlug)}/kategori/${shelf.category.slug}`;
        return (
          <section key={shelf.category.id} aria-labelledby={`raf-${shelf.category.id}`} className="py-8">
            <Container>
              <div className="mb-4 flex items-end justify-between gap-4">
                <h2 id={`raf-${shelf.category.id}`} className={`${HEADING} ${headingFont} text-[22px] text-[#F5F5F5] sm:text-[26px]`}>
                  {shelf.category.name}
                </h2>
                <Link
                  href={href}
                  className={`${headingFont} shrink-0 text-xs font-semibold text-(--store-accent-text) hover:text-(--store-accent-text-hover)`}
                >
                  Tümünü Gör ({shelf.productCount}) →
                </Link>
              </div>
              {shelf.subcategories.length > 0 ? (
                <ul className="mb-5 flex flex-wrap gap-2">
                  {shelf.subcategories.map((sub) => (
                    <li key={sub.id}>
                      <Link
                        href={`${storeBase(storeSlug)}/kategori/${sub.slug}`}
                        className="inline-flex h-8 items-center rounded-full border border-[#292929] bg-[#171717] px-3.5 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-(--store-accent-text)"
                      >
                        {sub.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
                {shelf.products.map((product) => (
                  <li key={product.id} className="w-[75%] shrink-0 snap-start md:w-auto">
                    <ProductCard storeSlug={storeSlug} product={product} shippingSettings={shippingSettings} />
                  </li>
                ))}
              </ul>
            </Container>
          </section>
        );
      })}
    </div>
  );
}

/**
 * Güven rozetleri — teyitsiz sayı yok ("14 gün"/"2-4 iş günü" gibi),
 * sadece teyitli/nötr ifadeler (aynı 4 ifade, duyuru şeridinde de
 * kullanılıyor — iki yerde de BİREBİR aynı metin, birbirinden sapmasın).
 *
 * Devir metni v2 — kanvasta (Main.dc.html) hero'nun ALTINDA, 4 sütun +
 * aralarında ince dikey ayraç olan bir "trust bar" var ("Hızlı Kargo /
 * 2-4 iş günü teslim" gibi başlık+alt metin ikilisi) — bu bölüm ÖNCEDEN
 * sayfanın daha aşağısında (Diğer Kategoriler'den sonra) tek satırlık
 * ikon+etiket olarak duruyordu. Artık hero'nun hemen altına taşındı
 * (bkz. page.tsx) ve kanvasın dikey ayraç düzeni eklendi — ama kanvasın
 * kendi alt metinleri ("2–4 iş günü teslim", "%100 garantili" gibi)
 * TEYİT EDİLMEMİŞ iddialar olduğu için KOPYALANMADI, sadece üstteki 4
 * GERÇEK/onaylı ifade kullanıldı (tek satır başlık, uydurma alt metin
 * yok).
 *
 * Site Tasarımı v3 devir metni — "ince, ikon+metin, ayraç çizgili TEK
 * SATIR" talimatı: önceki 2×2/4 sütunlu GRID (mobilde 2 satır) artık
 * tek bir flex satırı — geniş ekranda hep tek satır, dar ekranda sadece
 * gerektiğinde sarıyor (grid'in zorladığı sabit 2 sütun YOK). Dikey
 * ayraçlar artık ekran genişliğinden bağımsız (sm: öneki kaldırıldı).
 */
const STATIC_TRUST_BADGES = [
  { Icon: ShieldCheck, label: "Güvenli Ödeme" },
  { Icon: RotateCcw, label: "Kolay İade" },
  { Icon: Headphones, label: "Müşteri Desteği" },
];

/** Faz 31 — ücretsiz kargo rozeti mağaza ayarından; iddia yoksa rozet gösterilmez. */
export function TrustBadgesSection({ freeShippingClaim, returnsEnabled }: { freeShippingClaim: string | null; returnsEnabled: boolean }) {
  // Faz 37 Kısım D — "Kolay İade" yalnız iade açıkken (duyuru şeridiyle aynı kural).
  const staticBadges = returnsEnabled ? STATIC_TRUST_BADGES : STATIC_TRUST_BADGES.filter((badge) => badge.label !== "Kolay İade");
  const TRUST_BADGES = freeShippingClaim ? [{ Icon: Truck, label: freeShippingClaim }, ...staticBadges] : staticBadges;
  return (
    <div className="border-b border-[#292929] bg-[#0A0A0A] py-5">
      <Container className="flex flex-wrap items-center justify-center gap-y-3">
        {TRUST_BADGES.map(({ Icon, label }, index) => (
          <div
            key={label}
            className={`flex items-center gap-2.5 px-5 ${index < TRUST_BADGES.length - 1 ? "border-r border-[#292929]" : ""}`}
          >
            <Icon size={18} strokeWidth={1.6} className="shrink-0 text-(--store-accent-text)" aria-hidden="true" />
            <span className={`${storefrontDisplayClasses} text-xs font-semibold text-[#F5F5F5]`}>{label}</span>
          </div>
        ))}
      </Container>
    </div>
  );
}

/**
 * 9. Instagram ızgarası — 6 kare (masaüstü tek sıra, mobil 3×2). Kareler
 * mağazanın kendi Instagram görselleri (public/images/taktikalp46/instagram),
 * her biri profile gider. Profil adresi koda yazılmaz: page.tsx'in
 * store_profiles.social_links.instagram'dan okuduğu adres gelir; kullanıcı
 * adı da o adresten çıkarılır.
 */
const INSTAGRAM_TILES = [
  { src: "/images/taktikalp46/instagram/t46-ig-01-konfor-kilif.webp", alt: "Canik uyumlu Kydex konfor taşıma kılıfı" },
  { src: "/images/taktikalp46/instagram/t46-ig-02-sar9-lv2.webp", alt: "Sarsılmaz SAR9 / SAR9 METE uyumlu LV2 alçak taşıma görev kılıfı" },
  { src: "/images/taktikalp46/instagram/t46-ig-03-bicak-v3.webp", alt: "Taktikalp Bıçak V3 (Kılıflı)" },
  { src: "/images/taktikalp46/instagram/t46-ig-04-ikili-sarjor.webp", alt: "Kydex 2'li şarjör kütüklüğü" },
  { src: "/images/taktikalp46/instagram/t46-ig-05-palaska.webp", alt: "Palaska" },
  { src: "/images/taktikalp46/instagram/t46-ig-06-atolye.webp", alt: "Atölyede üretimdeki Kydex kılıflar" },
];

/** "https://www.instagram.com/kullanici/" → "@kullanici"; çıkarılamazsa null. */
function instagramHandle(url: string): string | null {
  try {
    const first = new URL(url).pathname.split("/").filter(Boolean)[0];
    return first ? `@${first}` : null;
  } catch {
    return null;
  }
}

function InstagramGlyph({ size }: { size: number }) {
  // lucide-react 1.x marka ikonlarını (Instagram) kaldırdı; aynı çizgi stilinde sade glif.
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function InstagramSection({ instagramUrl, headingFont }: { instagramUrl: string; headingFont: string }) {
  const handle = instagramHandle(instagramUrl);
  return (
    <div className="bg-[#111111] py-14">
      <Container>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className={`${storefrontMonoClasses} text-[11px] uppercase tracking-[0.2em] text-(--store-accent-text)`}>Instagram</p>
            {handle ? <h2 className={`${HEADING} ${headingFont} mt-1 text-xl text-[#F5F5F5] sm:text-2xl`}>{handle}</h2> : null}
          </div>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener"
            className={`${headingFont} shrink-0 text-sm font-semibold text-[#F5F5F5] transition-colors hover:text-(--store-accent-text)`}
          >
            Takip Edin →
          </a>
        </div>
        <ul className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
          {INSTAGRAM_TILES.map((tile) => (
            <li key={tile.src}>
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener"
                aria-label={`${tile.alt} — Instagram'da gör`}
                className="group relative block aspect-square overflow-hidden rounded-md border border-[#292929] bg-[#171717]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- hazır boyutlanmış 800px webp, sayfa sonunda tembel yüklenir; optimizasyon katmanı gereksiz. */}
                <img
                  src={tile.src}
                  alt={tile.alt}
                  width={800}
                  height={800}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/65 text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                  <InstagramGlyph size={22} />
                  <span className={`${storefrontMonoClasses} text-[10px] uppercase tracking-[0.15em]`}>Instagram&apos;da Gör</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Container>
    </div>
  );
}

/* 10. Footer — Faz 24'te components/commerce/public/store-footer.tsx'e taşındı, layout.tsx'ten site geneli render ediliyor. */
