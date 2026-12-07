/**
 * [belmonta] v1 — statik ilan verisi.
 *
 * Kullanıcı kararları (2026-12-07):
 *  - Portföy KİRALIK + SATILIK iki kategoridir.
 *  - FİYAT SİTEDE GÖSTERİLMEZ (hiçbir ilanda; "fiyat için WhatsApp" modeli).
 *  - Her ilanda WhatsApp butonu ve o ilanın sahibinden linki bulunur.
 *
 * Gerçek ilanlar panel entegrasyonuna (Faz 2: platform DB + admin ekranı)
 * kadar burada durur. `sahibindenUrl` null ise buton mağaza sayfasına gider;
 * kullanıcı ilan linklerini verdikçe buraya yazılır.
 */

export type ListingStatus = "satilik" | "kiralik";

export interface BelmontListing {
  slug: string;
  title: string;
  /** Mahalle/bölge — kart üstünde "<district> · Satılık" biçiminde görünür. */
  district: string;
  status: ListingStatus;
  /** Kart görselinin köşe etiketi (ör. "Deniz Manzarası"). */
  tag: string;
  /** Oda, m², öne çıkan özellikler — fiyat ASLA burada yer almaz. */
  specs: readonly string[];
  /** Görsel varyantı (v1 çizim sahneleri). */
  art: "dusk" | "night" | "marina" | "stone" | "city" | "shore";
  sahibindenUrl: string | null;
}

export const BELMONT_WHATSAPP = "905324028529";
export const BELMONT_WHATSAPP_DISPLAY = "0532 402 85 29";
export const BELMONT_INSTAGRAM_HANDLE = "@erencam.belmont";
export const BELMONT_INSTAGRAM = "https://www.instagram.com/erencam.belmont/";
export const BELMONT_SAHIBINDEN_STORE = "https://belmontgayrimenkulrealestate.sahibinden.com";
export const AGENCY_INSTAGRAM = "https://www.instagram.com/mbdigitalboost/";

/** İlan başlığıyla hazır mesajlı WhatsApp linki; başlıksız çağrıda düz sohbet. */
export function waLink(listingTitle?: string): string {
  const base = `https://wa.me/${BELMONT_WHATSAPP}`;
  if (!listingTitle) return base;
  return `${base}?text=${encodeURIComponent(`Merhaba, "${listingTitle}" ilanı hakkında bilgi almak istiyorum.`)}`;
}

export function sahibindenLink(listing: BelmontListing): string {
  return listing.sahibindenUrl ?? BELMONT_SAHIBINDEN_STORE;
}

export const LISTINGS: readonly BelmontListing[] = [
  {
    slug: "alacati-havuzlu-tas-villa",
    title: "Havuzlu Taş Villa",
    district: "Alaçatı",
    status: "satilik",
    tag: "Deniz Manzarası",
    specs: ["5+2", "420 m²", "Havuz", "Deniz Manzarası"],
    art: "dusk",
    sahibindenUrl: null,
  },
  {
    slug: "cesme-dalyan-marina-konagi",
    title: "Modern Marina Konağı",
    district: "Çeşme · Dalyan",
    status: "satilik",
    tag: "Site İçi",
    specs: ["6+2", "540 m²", "Havuz", "Marina Yanı"],
    art: "marina",
    sahibindenUrl: null,
  },
  {
    slug: "ilica-plaja-yakin-villa",
    title: "Plaja Yürüme Mesafesinde Villa",
    district: "Ilıca",
    status: "satilik",
    tag: "Yatırım Fırsatı",
    specs: ["4+1", "310 m²", "Bahçe", "Plaj 400 m"],
    art: "night",
    sahibindenUrl: null,
  },
  {
    slug: "alacati-hacimemis-tas-ev",
    title: "Restore Edilmiş Taş Ev",
    district: "Alaçatı · Hacımemiş",
    status: "satilik",
    tag: "Taş Ev",
    specs: ["4+1", "260 m²", "Avlu", "Merkeze 300 m"],
    art: "stone",
    sahibindenUrl: null,
  },
  {
    slug: "cesme-merkez-penthouse",
    title: "Marina Manzaralı Penthouse",
    district: "Çeşme Merkez",
    status: "satilik",
    tag: "Penthouse",
    specs: ["3+1", "170 m²", "Geniş Teras", "Marina Manzarası"],
    art: "city",
    sahibindenUrl: null,
  },
  {
    slug: "dalyan-sahil-yali-konak",
    title: "Denize Sıfır Yalı Konak",
    district: "Dalyan Sahil",
    status: "satilik",
    tag: "Denize Sıfır",
    specs: ["7+2", "640 m²", "Özel İskele", "Denize Sıfır"],
    art: "shore",
    sahibindenUrl: null,
  },
  {
    slug: "alacati-sezonluk-tas-villa",
    title: "Sezonluk Havuzlu Taş Villa",
    district: "Alaçatı",
    status: "kiralik",
    tag: "Sezonluk",
    specs: ["4+1", "280 m²", "Havuz", "Haftalık / Sezonluk"],
    art: "dusk",
    sahibindenUrl: null,
  },
  {
    slug: "cesme-boyalik-rezidans",
    title: "Denize Yürüme Mesafesinde Rezidans",
    district: "Çeşme · Boyalık",
    status: "kiralik",
    tag: "Denize Yakın",
    specs: ["3+1", "160 m²", "Teras", "Aylık / Sezonluk"],
    art: "marina",
    sahibindenUrl: null,
  },
];
