/**
 * [belmonta] v1 — statik ilan verisi (GERÇEK ilanlar, kullanıcı teslimi 2026-12-07/08:
 * "BELMONT_TUM_ILANLAR" listesi + ilan başına fotoğraf zip'i; kapaklar
 * public/sites/belmonta/ilan/<slug>.jpg olarak optimize edildi).
 *
 * Kurallar (kullanıcı):
 *  - Portföy KİRALIK + SATILIK iki kategoridir (bugün tüm ilanlar satılık;
 *    kiralık sekmesi boş-durum mesajı gösterir).
 *  - FİYAT SİTEDE GÖSTERİLMEZ — fiyatlar bilerek bu dosyada YOKTUR.
 *  - Her ilanda WhatsApp (hazır mesajlı) + sahibinden linki. İlanın kendi
 *    linki girilene kadar: ilan no varsa sahibinden aramasına, yoksa mağaza
 *    sayfasına gidilir (Faz 2'de panelden gerçek link girilecek).
 *
 * Ofis (sitede görünen): 16 Eylül Mh. 3001 Sk. No:11/A Çeşme · Yetki Belge No 3504090.
 * Eksikler (siteyi etkilemez, sahibinden/reklam tarafı için): ilan no 04/10/11,
 * m² 10-11 — kullanıcı tamamlayacak.
 */

export type ListingStatus = "satilik" | "kiralik";

export interface BelmontListing {
  slug: string;
  title: string;
  /** Mahalle/bölge — kart üstünde "<district> · Satılık" biçiminde görünür. */
  district: string;
  status: ListingStatus;
  /** Kart görselinin köşe etiketi. */
  tag: string;
  /** Oda, m², öne çıkanlar — FİYAT ASLA burada yer almaz. */
  specs: readonly string[];
  /** Kapak görseli (public yolu). */
  cover: string;
  /** sahibinden ilan numarası (varsa). */
  ilanNo?: string;
  /** İlanın doğrudan sahibinden linki (panelden girilecek; şimdilik null). */
  sahibindenUrl: string | null;
}

export const BELMONT_WHATSAPP = "905324028529";
export const BELMONT_WHATSAPP_DISPLAY = "0532 402 85 29";
export const BELMONT_INSTAGRAM_HANDLE = "@erencam.belmont";
export const BELMONT_INSTAGRAM = "https://www.instagram.com/erencam.belmont/";
export const BELMONT_SAHIBINDEN_STORE = "https://belmontgayrimenkulrealestate.sahibinden.com";
export const BELMONT_OFFICE_ADDRESS = "16 Eylül Mh. 3001 Sk. No:11/A, Çeşme / İzmir";
export const BELMONT_YETKI_NO = "3504090";
export const AGENCY_INSTAGRAM = "https://www.instagram.com/mbdigitalboost/";

/** İlan başlığıyla hazır mesajlı WhatsApp linki; başlıksız çağrıda düz sohbet. */
export function waLink(listingTitle?: string): string {
  const base = `https://wa.me/${BELMONT_WHATSAPP}`;
  if (!listingTitle) return base;
  return `${base}?text=${encodeURIComponent(`Merhaba, "${listingTitle}" ilanı hakkında bilgi almak istiyorum.`)}`;
}

export function sahibindenLink(listing: BelmontListing): string {
  if (listing.sahibindenUrl) return listing.sahibindenUrl;
  if (listing.ilanNo) return `https://www.sahibinden.com/arama?query_text=${listing.ilanNo}`;
  return BELMONT_SAHIBINDEN_STORE;
}

const COVER = (slug: string) => `/sites/belmonta/ilan/${slug}.jpg`;

export const LISTINGS: readonly BelmontListing[] = [
  {
    slug: "alacati-hacimemis-tas-villa",
    title: "Müstakil Taş Villa",
    district: "Alaçatı · Hacımemiş",
    status: "satilik",
    tag: "Taş Villa",
    specs: ["4+1 Dubleks", "485 m² Arsa", "160 m² Oturum", "40 m² Havuz", "Şömine"],
    cover: COVER("alacati-hacimemis-tas-villa"),
    ilanNo: "1336758169",
    sahibindenUrl: null,
  },
  {
    slug: "alacati-koyici-ultra-luks-villa",
    title: "Köyiçi Ultra Lüks Villa",
    district: "Alaçatı · Köyiçi",
    status: "satilik",
    tag: "Ultra Lüks",
    specs: ["5+1", "160 m² Net", "480 m² Açık Alan", "Özel Havuz", "Bağımsız 2+1 Daire"],
    cover: COVER("alacati-koyici-ultra-luks-villa"),
    ilanNo: "1272364078",
    sahibindenUrl: null,
  },
  {
    slug: "ciftlikkoy-deniz-manzarali-villa",
    title: "Full Deniz Manzaralı Villa",
    district: "Çiftlikköy · Çeşme",
    status: "satilik",
    tag: "Deniz Manzarası",
    specs: ["4+2", "180 m² Net", "30 m² Havuz", "Akıllı Ev", "Marina'ya 5 dk"],
    cover: COVER("ciftlikkoy-deniz-manzarali-villa"),
    ilanNo: "1338069155",
    sahibindenUrl: null,
  },
  {
    slug: "dalyan-ultra-luks-villa",
    title: "Dalyan Ultra Lüks Villa",
    district: "Dalyan · Çeşme",
    status: "satilik",
    tag: "Tam Müstakil",
    specs: ["5+1", "600 m² Arsa", "300 m² Net", "Özel Havuz", "Sauna"],
    cover: COVER("dalyan-ultra-luks-villa"),
    sahibindenUrl: null,
  },
  {
    slug: "alacati-port-invictus-loft",
    title: "Invictus Residence Loft",
    district: "Alaçatı Port",
    status: "satilik",
    tag: "Eşyalı Loft",
    specs: ["1+1 Loft", "55 m² Net", "Deniz & Marina Manzarası", "Geniş Teras", "Eşyalı"],
    cover: COVER("alacati-port-invictus-loft"),
    ilanNo: "1332361835",
    sahibindenUrl: null,
  },
  {
    slug: "mamurbaba-mustakil-villa",
    title: "Tam Müstakil Çift Cepheli Villa",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Çift Cepheli",
    specs: ["5+1", "800 m² Arsa", "350 m² Net", "45 m² Özel Havuz", "Akıllı Ev"],
    cover: COVER("mamurbaba-mustakil-villa"),
    ilanNo: "1332355425",
    sahibindenUrl: null,
  },
  {
    slug: "mamurbaba-malikane",
    title: "Mamurbaba Malikane",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Malikane",
    specs: ["4 Oda · 5 Banyo", "880 m² Parsel", "225 m² Net", "Klorsuz Havuz", "Gaggenau Mutfak"],
    cover: COVER("mamurbaba-malikane"),
    ilanNo: "1292848107",
    sahibindenUrl: null,
  },
  {
    slug: "alacati-butik-otel",
    title: "Lüks Butik Otel — Hazır İşletme",
    district: "Alaçatı · Hacımemiş",
    status: "satilik",
    tag: "Ticari",
    specs: ["15 Oda", "450 m² Kapalı", "660 m² Açık Alan", "60 m² Havuz", "Ticari Ruhsatlı"],
    cover: COVER("alacati-butik-otel"),
    ilanNo: "1249675218",
    sahibindenUrl: null,
  },
  {
    slug: "jardin-eden-sifne-villa",
    title: "Jardin Eden Ultra Lüks Villa",
    district: "Şifne · Jardin Eden",
    status: "satilik",
    tag: "Ödüllü Proje",
    specs: ["4+1 (+1+1 Müştemilat)", "915 m² Arsa", "220 m² Net", "Siteye Özel Plaj", "Deniz Manzarası"],
    cover: COVER("jardin-eden-sifne-villa"),
    ilanNo: "1278230156",
    sahibindenUrl: null,
  },
  {
    slug: "sifne-deniz-manzarali-villa",
    title: "Full Deniz Manzaralı Müstakil Villa",
    district: "Şifne · Çeşme",
    status: "satilik",
    tag: "Deniz Manzarası",
    specs: ["4+1", "Yardımcı Odası", "4 Araçlık Otopark", "Tam Müstakil"],
    cover: COVER("sifne-deniz-manzarali-villa"),
    sahibindenUrl: null,
  },
  {
    slug: "mamurbaba-luks-villa-projesi",
    title: "Lüks Villa Projesi",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Proje",
    specs: ["4+1 / 5+1", "Villa Başına 1000 m² Arsa", "Çatı Terası", "Cam Asansör", "Scavolini Mutfak"],
    cover: COVER("mamurbaba-luks-villa-projesi"),
    sahibindenUrl: null,
  },
];
