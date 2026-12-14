import type { ReactNode } from "react";
import type { PublicBrandWithCount } from "@/lib/commerce/public/brands";
import type { PublicCategory } from "@/lib/commerce/public/categories";
import type { ListingProduct } from "@/lib/commerce/public/listing";
import type { ShippingFeeSettings } from "@/lib/commerce/shipping-fee";
import type { StoreTheme } from "@/lib/commerce/public/store-theme";
import type { CategoryShelf } from "@/lib/commerce/public/category-shelves-rules";

/**
 * Faz 39 Adım 2.4–2.5 — MAĞAZA VİTRİNİ sözleşmesi (yalnız tipler).
 *
 * Ortak mağaza motoru bir mağazanın özel ana sayfa tasarımını ve repo'daki
 * yedek marka dosyalarını BİLMEZ; mağaza bunları kendi klasöründe
 * (lib/sites/<siteKey>/showcase.tsx) bu sözleşmeye uyan bir nesne olarak
 * tanımlar, motor da onu storefront-showcases.ts kaydından okur.
 */

/** Repo'daki yedek marka dosyaları (admin Profil'den logo/favicon yüklenmediyse kullanılır). */
export interface StoreBrandFallback {
  favicon: string;
  icon: string;
  icon192: string;
  appleIcon: string;
  /** Koyu zemin için logo; genişlik/yükseklik 1x ölçüsüdür. */
  logo: string;
  logoWidth: number;
  logoHeight: number;
}

/** Ortak ana sayfanın vitrine verdiği veriler (hepsi mağazanın kendi veritabanı kayıtları). */
export interface StorefrontHomeProps {
  storeSlug: string;
  /** Tüm aktif markalar, gerçek ürün sayılarıyla. */
  brands: PublicBrandWithCount[];
  /** Üst düzey kategoriler. */
  topLevelCategories: PublicCategory[];
  /** İlk ürünler (en fazla 4), kart verisiyle (birincil + hover görseli, stok). */
  featuredProducts: ListingProduct[];
  /**
   * Vitrin V2 — üst kategori rafları (menü sırasıyla, yalnız ürünü olanlar):
   * her rafta en fazla 4 ürün (en yeni önce), gerçek ürün sayısı ve dolu alt
   * kategoriler. Seçim kuralı: lib/commerce/public/category-shelves-rules.ts.
   */
  categoryShelves: CategoryShelf<ListingProduct>[];
  /** Vitrin V1 — kartlardaki "Ücretsiz Kargo" rozeti için mağazanın kargo ayarı. */
  shippingSettings: ShippingFeeSettings;
  /** Profildeki Instagram adresi; yoksa null. */
  instagramUrl: string | null;
  /** Kargo ayarından türeyen ücretsiz kargo iddiası; yoksa null. */
  freeShippingClaim: string | null;
  returnsEnabled: boolean;
  /**
   * Vitrin V3 — ortak CTA bandı (StorefrontCtaBand), ana sayfada nereye
   * konacağına vitrin karar versin diye hazır düğüm olarak gelir. Bandın
   * başlığı ayarlarda boşsa bileşen kendi içinde null döner.
   */
  ctaBand: ReactNode;
}

/**
 * Vitrin V3 — CTA bandının arka plan fotoğrafı. Yollar mağazanın kendi
 * public/ klasöründen; filtre ve katman CSS değerleri vitrinin kendi tasarımı.
 */
export interface StoreCtaBandBackground {
  webp: string;
  jpg: string;
  /** CSS filter, ör. "grayscale(.6) brightness(.75)". */
  filter: string;
  /** Fotoğrafın üstündeki renk katmanı (CSS background), metnin okunması için. */
  overlay: string;
}

export interface StorefrontShowcase {
  /** Bu vitrinin ait olduğu mağazanın slug'ı. */
  storeSlug: string;
  /** Mağazanın özel ana sayfa gövdesi (genel bölümlerin altında gösterilir). */
  Home: (props: StorefrontHomeProps) => ReactNode;
  brandFallback: StoreBrandFallback | null;
  /** Vitrin V2 — mağazanın vurgu rengi teması; yoksa varsayılan (globals.css). */
  theme?: StoreTheme | null;
  /** Vitrin V3 — CTA bandının arka plan fotoğrafı; yoksa düz tema gradyanı. */
  ctaBandBackground?: StoreCtaBandBackground | null;
  /** Vitrin V3 — ürün sayfasında kampanya kartları (havale / hoş geldin / kargo) gösterilsin mi. */
  campaignBanners?: boolean;
  /**
   * CTA bandının butonu. Tanımlıysa buton mağaza içindeki bu yola gider
   * (Instagram'a değil); yoksa eski davranış: Instagram adresi, o da yoksa /silahini-sec.
   */
  ctaBandLink?: StoreCtaBandLink | null;
}

/** CTA bandı butonunun yazısı ve mağaza içi yolu (ör. "/kategoriler"). */
export interface StoreCtaBandLink {
  label: string;
  /** Mağaza kökünden itibaren yol; "/" ile başlar. */
  path: string;
}
