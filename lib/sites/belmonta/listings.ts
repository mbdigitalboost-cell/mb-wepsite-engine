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
  /** Belmont'a özel portföy numarası (BLM-001…). Kalıcıdır: ilan silinse de
   *  numara başka ilana verilmez. Müşteri bu numarayla sorar. */
  portfolioNo: string;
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
  /** Panelden (veritabanından) gelen ilanda galeri adresleri (kapak hariç). Yoksa galleryCount'tan türetilir. */
  photos?: readonly string[];
  /** Panelden gelen İngilizce metin; yoksa listings-en.ts'e bakılır. */
  en?: { title: string; tag: string; specs: readonly string[]; intro: string; highlights: readonly string[] };
  /** Detay sayfası açıklama paragrafları (kullanıcının ilan metninden). */
  description: readonly string[];
  /** Detay sayfası özellik listesi (çipler). */
  features: readonly string[];
  /** Galeri foto sayısı — dosyalar public/sites/belmonta/ilan/<slug>/01..NN.jpg. */
  galleryCount: number;
  /** Detay sayfasında gösterilecek uyarı/notlar (ör. 10 no'lu ilanda video notu). */
  note?: string;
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
export function waLink(listingTitle?: string, portfolioNo?: string): string {
  const base = `https://wa.me/${BELMONT_WHATSAPP}`;
  if (!listingTitle) return base;
  const ref = portfolioNo ? ` (Portföy No: ${portfolioNo})` : "";
  return `${base}?text=${encodeURIComponent(`Merhaba, "${listingTitle}"${ref} ilanı hakkında bilgi almak istiyorum.`)}`;
}

/** İlanın sahibinden linki; ilan no'su ya da linki olmayan ilanda null —
 *  o ilanda yalnız WhatsApp butonu gösterilir (kullanıcı kuralı 2026-12-08). */
export function sahibindenLink(listing: BelmontListing): string | null {
  if (listing.sahibindenUrl) return listing.sahibindenUrl;
  if (listing.ilanNo) return `https://www.sahibinden.com/arama?query_text=${listing.ilanNo}`;
  return null;
}

const COVER = (slug: string) => `/sites/belmonta/ilan/${slug}.jpg`;

/** Detay galerisi yolları (kapak + 01..NN). */
export function galleryImages(listing: BelmontListing): string[] {
  if (listing.photos) return [...listing.photos];
  return Array.from({ length: listing.galleryCount }, (_, i) =>
    `/sites/belmonta/ilan/${listing.slug}/${String(i + 1).padStart(2, "0")}.jpg`,
  );
}

export function findListing(slug: string): BelmontListing | undefined {
  return LISTINGS.find((l) => l.slug === slug);
}

/** Portföy filtresi için bölge listesi (district'in ilk parçası). */
export function listingDistricts(list: readonly BelmontListing[] = LISTINGS): string[] {
  return [...new Set(list.map((l) => l.district.split("·")[0].trim()))];
}

export const LISTINGS: readonly BelmontListing[] = [
  {
    portfolioNo: "BLM-011",
    slug: "mamurbaba-dogal-tas-villa",
    title: "Doğal Taş Kaplı Müstakil Villa",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Doğal Taş",
    specs: ["6+2", "800 m² Arsa", "350 m² Kapalı Alan", "Bodrum Kat", "2 Araçlık Kapalı Garaj"],
    cover: COVER("mamurbaba-dogal-tas-villa"),
    sahibindenUrl: null,
    description: [
      "Çeşme Mamurbaba'da, 800 m² arsa üzerinde 350 m² kapalı kullanım alanına sahip, tam müstakil 6+2 villa. Cephelerdeki doğal taşların tamamı silver traverten.",
      "Bodrum katı, 2 araçlık kapalı garajı ve bahçede havuz duşu ile WC'si bulunur. Yerden ısıtma, merkezi klima ve tam akıllı ev otomasyonuyla donatılmıştır.",
    ],
    features: ["Tam müstakil", "Silver traverten cephe", "Özel havuz", "Bodrum kat", "2 araçlık kapalı garaj", "Havuz duşu ve WC", "Yerden ısıtma", "Merkezi klima", "Tam akıllı ev otomasyonu"],
    galleryCount: 30,
  },
  {
    portfolioNo: "BLM-012",
    slug: "pasalimani-deniz-manzarali-villa",
    title: "Deniz Manzaralı 4 Katlı Villa",
    district: "Paşalimanı · Çeşme",
    status: "satilik",
    tag: "Deniz Manzarası",
    specs: ["7+2", "360 m² Arsa", "540 m² Kapalı Alan", "4 Kat", "Özel Havuz"],
    cover: COVER("pasalimani-deniz-manzarali-villa"),
    sahibindenUrl: null,
    description: [
      "Paşalimanı'nda, 360 m² arsa üzerinde 540 m² kapalı alana sahip, 4 katlı 7+2 villa.",
      "Gün batımına bakan geniş terasları, deniz manzaralı yatak odaları ve havuzuyla kalabalık aileler için ferah bir yaşam alanı sunar.",
    ],
    features: ["Deniz manzarası", "Gün batımı manzarası", "Özel havuz", "Geniş teraslar", "4 kat", "7+2 oda", "Giyinme odası"],
    galleryCount: 30,
  },
  {
    portfolioNo: "BLM-013",
    slug: "alacati-gobene-modern-villa",
    title: "Göbene Modern Villa",
    district: "Alaçatı · Göbene",
    status: "satilik",
    tag: "Modern Villa",
    specs: ["4+1", "3 Banyo", "Özel Havuz", "Ilıca Plajına 700 m"],
    cover: COVER("alacati-gobene-modern-villa"),
    sahibindenUrl: null,
    description: [
      "Alaçatı Göbene'de, Mamurbaba bölgesinde; Ağaçlı Yol ve Medicana arasından kolay ulaşımla Ilıca Plajı'na 700 metre mesafede 4+1, 3 banyolu villa.",
      "Cephelerde ve banyolarda ithal porselen, tüm vitrifiyelerde Grohe tercih edilmiştir. Tüm odalarda mimari tasarım giyinme dolapları ve yatak başlıkları; salonda masif ahşap kaplama vestiyer, şarap dolabı ve mikrobeton TV ünitesi bulunur.",
      "Rehau yerden ısıtma, mutfak dahil her odada tavan tipi klima, şömine, akıllı ev sistemi ve Siemens 6'lı ankastre set (buzdolabı, bulaşık makinesi, ocak, fırın, davlumbaz, mikrodalga).",
    ],
    features: ["Özel havuz", "Ilıca Plajına 700 m", "Grohe vitrifiye", "İthal porselen", "Rehau yerden ısıtma", "Tavan tipi klima", "Şömine", "Akıllı ev", "Siemens ankastre set", "Şarap dolabı"],
    galleryCount: 30,
  },
  {
    portfolioNo: "BLM-014",
    slug: "alacati-koyici-tripleks-villa",
    title: "Köyiçi Tripleks Ultra Lüks Villa",
    district: "Alaçatı · Köyiçi",
    status: "satilik",
    tag: "Tripleks",
    specs: ["6+2 Tripleks", "300 m² Arsa", "240 m² Kapalı Alan", "Özel Havuz"],
    cover: COVER("alacati-koyici-tripleks-villa"),
    sahibindenUrl: null,
    description: [
      "Alaçatı Köyiçi'nde, 300 m² arsa üzerinde 240 m² kapalı alanlı, 6+2 tripleks ultra lüks villa.",
      "Havuzlu bahçesi, geniş yaşam alanları ve modern iç tasarımıyla Alaçatı'nın kalbinde, köyün sokaklarına yürüme mesafesinde.",
    ],
    features: ["Ultra lüks", "Tripleks", "Özel havuz", "Bahçe", "6+2 oda", "Köy merkezine yürüme mesafesi"],
    galleryCount: 29,
  },
  {
    portfolioNo: "BLM-015",
    slug: "dalyan-deniz-manzarali-villa",
    title: "Full Deniz Manzaralı Villa",
    district: "Dalyan · Çeşme",
    status: "satilik",
    tag: "Deniz Manzarası",
    specs: ["5+1", "790 m² Arsa", "280 m² Net", "Özel Havuz"],
    cover: COVER("dalyan-deniz-manzarali-villa"),
    sahibindenUrl: null,
    description: [
      "Çeşme Dalyan'da, full deniz manzaralı, 790 m² arsa üzerinde 280 m² net kullanım alanlı villa.",
      "Tamamı ebeveyn banyolu 5 oda, geniş salon ve Amerikan mutfak. Havuz, yerden ısıtma, VRF klima, kamera güvenlik sistemi, kapalı otopark ve akıllı ev otomasyonu.",
    ],
    features: ["Full deniz manzarası", "Özel havuz", "Tüm odalar ebeveyn banyolu", "Amerikan mutfak", "Yerden ısıtma", "VRF klima", "Kamera güvenlik sistemi", "Kapalı otopark", "Akıllı ev otomasyonu"],
    galleryCount: 30,
  },
  {
    portfolioNo: "BLM-016",
    slug: "cift-cepheli-ultra-luks-villa",
    title: "Çift Cepheli Ultra Lüks Villa",
    district: "Çeşme Yarımadası",
    status: "satilik",
    tag: "Ultra Lüks",
    specs: ["4+1", "680 m² Arsa", "280 m² Net", "Özel Havuz", "Krediye Uygun"],
    cover: COVER("cift-cepheli-ultra-luks-villa"),
    sahibindenUrl: null,
    description: [
      "680 m² arsa üzerinde, 350 m² brüt / 280 m² net kullanım alanlı, tam müstakil tek yapı 4+1 ultra lüks villa. Çift cepheli yapısı sayesinde gün boyu ışık alır.",
      "Geniş ve aydınlık salon, açık plan modern mutfak, giyinme odalı ebeveyn yatak odası ve 4 banyo. Yüksek tavanlar ve modern mimari detaylar, birinci sınıf işçilik.",
      "VRF klima, yerden ısıtma, akıllı ev otomasyonu, güvenlik kamerası, kapalı otopark, otomatik panjur, Linea Rossa alüminyum doğrama ve LED aydınlatma. Krediye uygundur.",
    ],
    features: ["Özel yüzme havuzu", "Çift cephe", "Tam müstakil", "Giyinme odası", "4 banyo", "VRF klima", "Yerden ısıtma", "Akıllı ev", "Otomatik panjur", "Linea Rossa doğrama", "Kapalı otopark", "Krediye uygun"],
    galleryCount: 30,
  },
  {
    portfolioNo: "BLM-001",
    slug: "alacati-hacimemis-tas-villa",
    title: "Müstakil Taş Villa",
    district: "Alaçatı · Hacımemiş",
    status: "satilik",
    tag: "Taş Villa",
    specs: ["4+1 Dubleks", "485 m² Arsa", "160 m² Oturum", "40 m² Havuz", "Şömine"],
    cover: COVER("alacati-hacimemis-tas-villa"),
    ilanNo: "1336758169",
    sahibindenUrl: null,
    description: [
      "Alaçatı Hacımemiş'te, 485 m² arsa içinde 160 m² oturumlu, 40 m² özel havuzlu tam müstakil taş villa. Şömineli geniş salonu, full donanımlı mutfağı ve pergolalı bahçe terasıyla Alaçatı taş mimarisinin dubleks bir örneği.",
      "250 m² peyzajlı bahçe, 20 m² minibar alanı, Fransız balkonlu yatak odası ve taş dokulu banyosuyla hem yazlık hem dört mevsim yaşam için uygundur. Krediye uygundur.",
    ],
    features: ["Şömine", "Jakuzili banyo", "Cumba detayları", "Fransız balkon", "20 m² minibar alanı", "250 m² peyzaj", "Alarm sistemi", "Merkezi müzik sistemi", "Krediye uygun"],
    galleryCount: 23,
  },
  {
    portfolioNo: "BLM-002",
    slug: "alacati-koyici-ultra-luks-villa",
    title: "Köyiçi Ultra Lüks Villa",
    district: "Alaçatı · Köyiçi",
    status: "satilik",
    tag: "Ultra Lüks",
    specs: ["5+1", "160 m² Net", "480 m² Açık Alan", "Özel Havuz", "Bağımsız 2+1 Daire"],
    cover: COVER("alacati-koyici-ultra-luks-villa"),
    ilanNo: "1272364078",
    sahibindenUrl: null,
    description: [
      "Alaçatı Köyiçi'nde, 480 m² açık alana sahip, özel yüzme havuzlu ultra lüks villa. 160 m² net alanlı 5+1 ana yapıya ek olarak bağımsız girişli 2+1 daire içerir.",
      "Ebeveyn banyoları, Amerikan mutfak ve yerden ısıtmasıyla sıfır, oturuma hazır teslim. Bağımsız 2+1 bölüm ayrı kiraya verilebilir — yatırım için de uygundur. Müstakil tapulu, krediye uygundur.",
    ],
    features: ["Özel yüzme havuzu", "Bağımsız girişli 2+1", "5 banyo", "Ebeveyn banyoları", "Amerikan mutfak", "Yerden ısıtma", "Müstakil tapu", "Özel peyzaj", "Krediye uygun"],
    galleryCount: 9,
  },
  {
    portfolioNo: "BLM-003",
    slug: "ciftlikkoy-deniz-manzarali-villa",
    title: "Full Deniz Manzaralı Villa",
    district: "Çiftlikköy · Çeşme",
    status: "satilik",
    tag: "Deniz Manzarası",
    specs: ["4+2", "180 m² Net", "30 m² Havuz", "Akıllı Ev", "Marinaya 5 dk"],
    cover: COVER("ciftlikkoy-deniz-manzarali-villa"),
    ilanNo: "1338069155",
    sahibindenUrl: null,
    description: [
      "Çeşme Çiftlikköy'de, her odasından deniz manzaralı 4+2 villa. 250 m² arsa içinde 180 m² net alan, 30 m² havuz, 4 banyo ve 2 salon.",
      "Akıllı ev sistemi, yerden ısıtma, ısı pompası, kanal tipi klima ve Siemens ankastre donanımıyla modern bir yaşam sunar. Marinaya 5 dakika mesafededir.",
    ],
    features: ["Her odadan deniz manzarası", "Akıllı ev sistemi", "Yerden ısıtma", "Isı pompası", "Kanal tipi klima", "Siemens ankastre", "Ebeveyn banyosu", "Marinaya 5 dk"],
    galleryCount: 22,
  },
  {
    portfolioNo: "BLM-004",
    slug: "dalyan-ultra-luks-villa",
    title: "Dalyan Ultra Lüks Villa",
    district: "Dalyan · Çeşme",
    status: "satilik",
    tag: "Tam Müstakil",
    specs: ["5+1", "600 m² Arsa", "300 m² Net", "Özel Havuz", "Sauna"],
    cover: COVER("dalyan-ultra-luks-villa"),
    sahibindenUrl: null,
    description: [
      "Çeşme Dalyan'da, 600 m² müstakil arsa üzerinde 300 m² net alanlı, 5+1 tam müstakil ultra lüks villa.",
      "Özel havuzu, saunası, kapalı garajı ve peyzajlı bahçesiyle dört mevsim kullanıma uygun modern bir malikane.",
    ],
    features: ["Özel havuz", "Sauna", "Ebeveyn banyosu", "Kapalı garaj", "Peyzajlı bahçe", "Tam müstakil", "Modern mimari", "Dört mevsim kullanım"],
    galleryCount: 9,
  },
  {
    portfolioNo: "BLM-005",
    slug: "alacati-port-invictus-loft",
    title: "Invictus Residence Loft",
    district: "Alaçatı · Port Alaçatı",
    status: "satilik",
    tag: "Eşyalı Loft",
    specs: ["1+1 Loft", "55 m² Net", "Deniz & Marina Manzarası", "Geniş Teras", "Eşyalı"],
    cover: COVER("alacati-port-invictus-loft"),
    ilanNo: "1332361835",
    sahibindenUrl: null,
    description: [
      "Alaçatı Port Invictus Residence'ta, full deniz ve marina manzaralı, eşyalı teslim 1+1 loft daire. 55 m² net, 65 m² brüt.",
      "Loft mimari tasarım, geniş teras ve balkon, açık Amerikan mutfak, yerden ısıtma ve klima. 24 saat güvenlikli sitede, marina karşısında, köye 5 dakika.",
    ],
    features: ["Loft mimari", "Full deniz manzarası", "Marina manzarası", "Geniş teras", "Açık Amerikan mutfak", "Yerden ısıtma", "Klima", "Eşyalı teslim", "24 saat güvenlik"],
    galleryCount: 19,
  },
  {
    portfolioNo: "BLM-006",
    slug: "mamurbaba-mustakil-villa",
    title: "Tam Müstakil Çift Cepheli Villa",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Çift Cepheli",
    specs: ["5+1", "800 m² Arsa", "350 m² Net", "45 m² Özel Havuz", "Akıllı Ev"],
    cover: COVER("mamurbaba-mustakil-villa"),
    ilanNo: "1332355425",
    sahibindenUrl: null,
    description: [
      "Çeşme Mamurbaba'da, 800 m² arsa içinde 350 m² net alanlı, çift cepheli 5+1 tam müstakil villa. 45 m² özel havuz.",
      "VRF klima, yerden ısıtma, akıllı ev sistemi ve artezyen suyu; şömineli, loft tavanlı salonu ve açık Amerikan mutfağıyla birinci sınıf işçilik. Ebeveyn banyolu yatak odaları ve giyinme odası mevcuttur.",
    ],
    features: ["VRF klima", "Yerden ısıtma", "Akıllı ev", "Artezyen su", "Şömine", "Loft tavan", "Amerikan mutfak", "Giyinme odası", "LED aydınlatma", "Çift cephe"],
    galleryCount: 20,
  },
  {
    portfolioNo: "BLM-007",
    slug: "mamurbaba-malikane",
    title: "Mamurbaba Malikane",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Malikane",
    specs: ["4 Oda · 5 Banyo", "880 m² Parsel", "225 m² Net", "Klorsuz Havuz", "Gaggenau Mutfak"],
    cover: COVER("mamurbaba-malikane"),
    ilanNo: "1292848107",
    sahibindenUrl: null,
    description: [
      "Çeşme Mamurbaba'da, 880 m² parsel üzerinde 225 m² net alanlı, 4 odalı 5 banyolu ultra lüks malikane. 15 m² müştemilat.",
      "Gaggenau ankastre, Samsung VRF, Rehau yerden ısıtma, JC Bordelet şömine ve Alumil Ghost doğrama gibi seçkin markalarla donatılmıştır. Ozon + tuz sistemli (klorsuz) havuz, çift su arıtma, buatsız elektrik tesisatı ve peyzajlı iç avlu.",
    ],
    features: ["Gaggenau ankastre", "Samsung VRF", "Rehau yerden ısıtma", "JC Bordelet şömine", "Alumil Ghost doğrama", "Klorsuz havuz", "2 su arıtma", "Peyzajlı iç avlu"],
    galleryCount: 18,
  },
  {
    portfolioNo: "BLM-008",
    slug: "alacati-butik-otel",
    title: "Lüks Butik Otel — Hazır İşletme",
    district: "Alaçatı · Hacımemiş",
    status: "satilik",
    tag: "Ticari",
    specs: ["15 Oda", "450 m² Kapalı", "660 m² Açık Alan", "60 m² Havuz", "Ticari Ruhsatlı"],
    cover: COVER("alacati-butik-otel"),
    ilanNo: "1249675218",
    sahibindenUrl: null,
    description: [
      "Alaçatı Köyiçi Hacımemiş'te, ticari ruhsatlı, hazır işletme butik otel. Ortalama 20 m² 15 oda, 2 katta 450 m² kapalı alan, 660 m² açık alan, 60 m² havuz ve 45 m² restoran.",
      "Profesyonel mutfak, özel bar alanı, 60 KW jeneratör, artezyen kuyusu ve su arıtma sistemiyle devralıp aynı sezon açılabilir. Alaçatı köyiçinde ticari ruhsatlı tesis nadirdir; bu yaya trafiğinde neredeyse hiç çıkmaz. Müstakil tapulu, krediye uygundur.",
    ],
    features: ["Ticari ruhsatlı", "15 oda", "Profesyonel mutfak", "Özel bar", "60 KW jeneratör", "Artezyen kuyusu", "Su arıtma", "Müstakil tapu", "Krediye uygun"],
    galleryCount: 12,
  },
  {
    portfolioNo: "BLM-009",
    slug: "jardin-eden-sifne-villa",
    title: "Jardin Eden Ultra Lüks Villa",
    district: "Şifne · Jardin Eden",
    status: "satilik",
    tag: "Ödüllü Proje",
    specs: ["4+1 + 1+1 Müştemilat", "915 m² Arsa", "220 m² Net", "Siteye Özel Plaj", "Deniz Manzarası"],
    cover: COVER("jardin-eden-sifne-villa"),
    ilanNo: "1278230156",
    sahibindenUrl: null,
    description: [
      "Şifne Jardin Eden sitesinde, 915 m² arsa içinde 220 m² net alanlı 4+1 ultra lüks villa; ayrıca 1+1 müştemilat. Sign of the City Award ödüllü projede yer alır.",
      "Özel yüzme havuzu, deniz manzarası, şömine, yerden ısıtma ve barbekü alanı. 24 saat güvenlikli sitede; siteye özel plaj, tenis kortu ve spor salonu kullanımı.",
    ],
    features: ["Özel yüzme havuzu", "Deniz manzarası", "1+1 müştemilat", "Şömine", "Yerden ısıtma", "Barbekü alanı", "24 saat güvenlik", "Siteye özel plaj", "Tenis & spor salonu"],
    galleryCount: 7,
  },
  {
    portfolioNo: "BLM-010",
    slug: "mamurbaba-luks-villa-projesi",
    title: "Mamurbaba Ultra Lüks Villa",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Proje",
    specs: ["4+1 / 5+1", "Villa Başına 1000 m² Arsa", "Çatı Terası", "Cam Asansör", "Scavolini Mutfak"],
    cover: COVER("mamurbaba-luks-villa-projesi"),
    sahibindenUrl: null,
    description: [
      "Çeşme Mamurbaba'da, her biri kendi 1000 m² arsası üzerinde konumlanan müstakil lüks villa projesi. 4+1 ve 5+1 seçenekleri.",
      "Özel havuz, çatı terası, panoramik cam cephe ve deniz manzarası; cam asansör, Gaggenau ankastre, Scavolini mutfak, şarap dolabı ve Villeroy & Boch banyo donanımları. Peyzaj ve cephe aydınlatmasıyla teslim.",
    ],
    features: ["Özel havuz", "Çatı terası", "Panoramik cam cephe", "Deniz manzarası", "Cam asansör", "Gaggenau ankastre", "Scavolini mutfak", "Şarap dolabı", "Villeroy & Boch banyo"],
    galleryCount: 34,
  },
  {
    portfolioNo: "BLM-017",
    slug: "jardin-eden-sifne-3-1-villa",
    title: "Jardin Eden Full Deniz Manzaralı Villa",
    district: "Şifne · Jardin Eden",
    status: "satilik",
    tag: "Ödüllü Proje",
    specs: ["3+1", "720 m² Arsa", "220 m² Net", "Özel Havuz", "Full Deniz Manzarası"],
    cover: COVER("jardin-eden-sifne-3-1-villa"),
    ilanNo: "1337634041",
    sahibindenUrl: null,
    description: [
      "Şifne'deki Jardin Eden sitesinde, 720 m² arsa içinde 220 m² net alana sahip, tam müstakil 3+1 villa. Proje, uluslararası bir yarışmada \"En İyi Müstakil Konut Projesi\" ödülü almıştır. Villa sitenin en ön sırasında yer alır ve deniz ile doğaya açılır.",
      "Üç yatak odasının tamamında ebeveyn banyosu bulunur. Özel havuz, geniş teras, peyzajlı bahçe ve barbekü alanı dış mekânı tamamlar; kendine özel garaj ve bağımsız müştemilat ise günlük yaşamı kolaylaştırır. Müştemilatta banyo ve WC'si olan 1+1 ayrı bir yaşam alanı vardır, misafir ya da personel için uygundur.",
      "24 saat güvenlikli, bariyerli ve kameralı sitede yaşam; siteye 750 metre mesafedeki özel plaj, tenis kortu, basketbol sahası ve spor salonu kullanımıyla birlikte gelir. Alaçatı çarşıya ve Ilıca Plajı'na 5 km uzaklıktadır.",
    ],
    features: ["Tam müstakil", "Full deniz manzarası", "Özel havuz", "3 ebeveyn banyolu yatak odası", "Özel garaj", "1+1 müştemilat", "Şömine ve ısıtma sistemi", "Barbekü alanı", "Müstakil alarm sistemi", "24 saat güvenlik", "750 m mesafede özel plaj", "Tenis kortu ve spor salonu"],
    galleryCount: 29,
  },
  {
    portfolioNo: "BLM-018",
    slug: "dalyan-terasli-deniz-manzarali-villa",
    title: "Teraslı Full Deniz Manzaralı Villa",
    district: "Dalyan · Çeşme",
    status: "satilik",
    tag: "Deniz Manzarası",
    specs: ["6+2", "730 m² Arsa", "380 m² Net", "190 m² Teras", "Özel Havuz"],
    cover: COVER("dalyan-terasli-deniz-manzarali-villa"),
    sahibindenUrl: null,
    description: [
      "Çeşme Dalyan'da, 730 m² arsa üzerinde 380 m² net kullanım alanlı, full deniz manzaralı 6+2 villa. 190 m² teras, evin hem deniz hem havuz tarafına açılan geniş bir yaşam katmanı oluşturur.",
      "Her odada ebeveyn banyosu bulunur. Yerden ısıtma, merkezi klima ve akıllı ev otomasyonuyla dört mevsim konforlu bir yaşam sunar. Modern, yalın çizgili mimarisi ve uzun havuzuyla Dalyan'ın öne çıkan yapılarından biridir.",
    ],
    features: ["Full deniz manzarası", "190 m² teras", "Özel havuz", "6+2 oda", "Her odada ebeveyn banyosu", "Yerden ısıtma", "Merkezi klima", "Akıllı ev otomasyonu"],
    galleryCount: 20,
  },
  {
    portfolioNo: "BLM-019",
    slug: "pasalimani-ikiz-triplex-villa",
    title: "İkiz Triplex Deniz Manzaralı Villa",
    district: "Paşalimanı · Çeşme",
    status: "satilik",
    tag: "İkiz Villa",
    specs: ["5+2 Triplex", "300 m² Kapalı Alan", "360 ve 460 m² Arsa", "Full Deniz", "Özel Havuz"],
    cover: COVER("pasalimani-ikiz-triplex-villa"),
    sahibindenUrl: null,
    description: [
      "Paşalimanı'nda, full deniz manzaralı, ikiz yapıda iki villadan oluşan proje. Her biri 300 m² kapalı alana sahip, 5+2 triplex planlıdır. Sağ taraftaki villa 460 m², sol taraftaki 360 m² arsa üzerinde konumlanır.",
      "Cam korkuluklu geniş teraslar ve bahçeye açılan oturma alanları gün batımına bakar. Havuzlu bahçe, yüksek tavanlı salon ve üç katı birbirine bağlayan cam korkuluklu merdivenle ferah bir iç mekân kurgulanmıştır. İki villanın farkları için lütfen bizimle iletişime geçin.",
    ],
    features: ["İkiz villa", "5+2 triplex", "Full deniz manzarası", "Gün batımı manzarası", "Özel havuz", "Geniş teraslar", "Peyzajlı bahçe", "300 m² kapalı alan"],
    galleryCount: 29,
  },
  {
    portfolioNo: "BLM-020",
    slug: "mamurbaba-ultra-luks-mustakil-villa",
    title: "Mamurbaba Ultra Lüks Müstakil Villa",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Ultra Lüks",
    specs: ["4 Oda · 5 Banyo", "880 m² Arsa Payı", "Özel Havuz", "Teknik Oda", "Müştemilat"],
    cover: COVER("mamurbaba-ultra-luks-mustakil-villa"),
    sahibindenUrl: null,
    description: [
      "Mamurbaba'da 880 m² arsa payı içinde konumlanan ultra lüks müstakil villa. Dört oda, beş banyo ve teknik odanın yanı sıra, müştemilat içinde bağımsız bir oda ve banyo bulunur.",
      "Beyaz ve ahşap tonlardaki modern mimari, geniş çatı çıkmaları, yüksek tavanlı ve cam cepheli salon, askıda görünen basamaklı cam korkuluklu merdiveni ve uzun havuzlu bahçesiyle öne çıkar.",
    ],
    features: ["Ultra lüks", "Özel havuz", "4 oda 5 banyo", "Teknik oda", "Bağımsız müştemilat", "Yüksek tavanlı salon", "Peyzajlı bahçe"],
    galleryCount: 9,
  },
  {
    portfolioNo: "BLM-021",
    slug: "alacati-koyici-mustakil-havuzlu-villa",
    title: "Köyiçi Müstakil Havuzlu Villa",
    district: "Alaçatı · Köyiçi",
    status: "satilik",
    tag: "Müstakil",
    specs: ["5+1", "300 m² Arsa", "Her Oda Ebeveyn Banyolu", "Özel Havuz", "2 Araçlık Kapalı Otopark"],
    cover: COVER("alacati-koyici-mustakil-havuzlu-villa"),
    sahibindenUrl: null,
    description: [
      "Alaçatı köy içinde, 300 m² arsa üzerinde tek müstakil 5+1 villa. Taş duvarlı bahçesi, havuzu ve kırmızı panjurlu Alaçatı mimarisiyle köyün sokaklarına yakın bir konumdadır.",
      "Tüm odalar ebeveyn banyolu olup, iki araçlık kapalı otopark günlük kullanımı kolaylaştırır.",
    ],
    features: ["Tek müstakil", "Alaçatı köy içi", "Özel havuz", "5+1 oda", "Her odada ebeveyn banyosu", "2 araçlık kapalı otopark"],
    galleryCount: 19,
  },
  {
    portfolioNo: "BLM-022",
    slug: "alacati-koyici-ticari-imarli-kose-villa",
    title: "Köşe Konumlu Ticari İmarlı Villa",
    district: "Alaçatı · Köyiçi",
    status: "satilik",
    tag: "Ticari İmarlı",
    specs: ["4+1", "370 m² Arsa", "Köşe Parsel", "Ticari İmarlı", "Tek Müstakil"],
    cover: COVER("alacati-koyici-ticari-imarli-kose-villa"),
    sahibindenUrl: null,
    description: [
      "Alaçatı Köyü içinde, köşe konumda ve tek müstakil olarak yer alan 4+1 villa. 370 m² arsa üzerindedir; önündeki yeşil alan da kullanım alanına dahildir. Ticari imarı sayesinde hem konut hem de ticari kullanım için değerlendirilebilir.",
      "Taş duvarlı iç mekânları, ebeveyn banyolu odaları ve havuzlu bahçesiyle köyün merkezinde karakterli bir mülktür.",
    ],
    features: ["Köşe parsel", "Ticari imarlı", "Tek müstakil", "4+1 oda", "Ebeveyn banyosu", "Önünde yeşil alan", "Özel havuz", "Alaçatı köy içi"],
    galleryCount: 19,
  },
  {
    portfolioNo: "BLM-023",
    slug: "pasalimani-denize-sifir-triplex-villa",
    title: "Denize Sıfır Triplex Villa",
    district: "Paşalimanı · Çeşme",
    status: "satilik",
    tag: "Denize Sıfır",
    specs: ["Triplex", "520 m² Arsa", "290 m² Net", "Özel Havuz", "Full Deniz Manzarası"],
    cover: COVER("pasalimani-denize-sifir-triplex-villa"),
    sahibindenUrl: null,
    description: [
      "Paşalimanı'nda denize sıfır konumda, 520 m² arsa üzerinde 290 m² net alanlı triplex villa.",
      "Giriş katında geniş salon, kapalı mutfak, çamaşır odası, yardımcı odası ve şömine; birinci katta iki ebeveyn banyolu ve iki ortak banyolu yatak odası; üst katta ebeveyn banyolu geniş bir yatak odası bulunur. Her katın teras alanı full deniz manzaralıdır, en üst terasta spor aletleri hazırdır. Klima sistemi ve otomatik panjur sistemi mevcuttur.",
    ],
    features: ["Denize sıfır", "Full deniz manzaralı teraslar", "Özel havuz", "Triplex", "Şömine", "Klima sistemi", "Otomatik panjur", "Yardımcı odası", "Çamaşır odası"],
    galleryCount: 26,
  },
  {
    portfolioNo: "BLM-024",
    slug: "alacati-esyali-deniz-manzarali-villa",
    title: "Eşyalı Deniz Manzaralı Villa",
    district: "Alaçatı · Ilıca Yakını",
    status: "satilik",
    tag: "Eşyalı",
    specs: ["4+1", "500 m² Bahçe", "50 m² Özel Havuz", "Tam Eşyalı", "Ilıca Plajına 800 m"],
    cover: COVER("alacati-esyali-deniz-manzarali-villa"),
    sahibindenUrl: null,
    description: [
      "Alaçatı bölgesinde, 500 m² bahçe içinde deniz manzaralı, full eşyalı 4+1 villa. Ilıca Plajı'na 800 metre, Alaçatı çarşıya 2 km mesafededir.",
      "Tüm odalarda ebeveyn banyosu bulunur. Her villanın 50 m² özel havuzu vardır; özel güvenlikli bir yapılanmada, müstakil villalar arasında yer alır.",
    ],
    features: ["Tam eşyalı", "Deniz manzarası", "50 m² özel havuz", "Her odada ebeveyn banyosu", "Müstakil villa", "Özel güvenlik", "Ilıca Plajına 800 m", "Alaçatı çarşıya 2 km"],
    galleryCount: 29,
  },
  {
    portfolioNo: "BLM-025",
    slug: "alacati-ilica-ikiz-villa",
    title: "Ilıca Ayrık İkiz Villa",
    district: "Alaçatı · Ilıca",
    status: "satilik",
    tag: "Yeni Yapı",
    specs: ["4+1", "200 m² Kullanım", "80 m² Teras", "45 m² Özel Havuz", "Denize 700 m"],
    cover: COVER("alacati-ilica-ikiz-villa"),
    sahibindenUrl: null,
    description: [
      "Ilıca'da, 1000 m² arsa üzerinde tamamlanmış \"ayrık ikiz\" villa projesi. Birbirinin aynası iki ayrı yapı, bir çardakla birleşir. Zemin kat günlük ortak yaşama, üst kat özel yaşama ayrılmıştır. Salon, çardak ve havuz arka cephede arka arkaya dizilerek bahçeye ve deniz manzarasına açılır.",
      "Her villa 4+1, 4 banyolu ve 200 m² kullanım alanlıdır; 80 m² teras ve 45 m² özel havuz içerir. Her oda ve banyo ayrı tasarlanmıştır. Denize 700 metre, Alaçatı çarşıya 1,5 km uzaklıktadır.",
      "Rehau yerden ısıtma, her odada Samsung VRF klima, KNX altyapılı akıllı ev, kamera ve alarm sistemi, asansörlü şömine, Schüco doğrama, bakır çatı, termowood cephe ve Franke ankastre set başlıca donanımlardır.",
    ],
    features: ["Ayrık ikiz tasarım", "Özel havuz", "80 m² teras", "Rehau yerden ısıtma", "Samsung VRF klima", "KNX akıllı ev", "Kamera ve alarm sistemi", "Asansörlü şömine", "Franke ankastre set", "Isı ve ses yalıtımlı cam", "Denize 700 m"],
    galleryCount: 28,
  },
  {
    portfolioNo: "BLM-026",
    slug: "pasalimani-proje-deniz-manzarali-villa",
    title: "Deniz Manzaralı Proje Villa",
    district: "Paşalimanı · Çeşme",
    status: "satilik",
    tag: "Proje",
    specs: ["Full Deniz Manzarası", "Özel Havuz", "Çok Katlı Teraslar", "Modern Mimari"],
    cover: COVER("pasalimani-proje-deniz-manzarali-villa"),
    sahibindenUrl: null,
    description: [
      "Paşalimanı'nda, full deniz manzaralı modern bir villa projesi. Yamaca oturan yapı, katlara yayılan teras ve bahçe düzeniyle manzarayı her seviyeden kullanır.",
      "Havuz, geniş teraslar ve peyzajlı çevre düzeni tasarımın ana parçalarıdır. Detaylar için lütfen iletişime geçin.",
    ],
    features: ["Full deniz manzarası", "Özel havuz", "Çok katlı teraslar", "Modern mimari", "Peyzajlı çevre"],
    galleryCount: 5,
    note: "Bu ilandaki görseller proje tasarım görselleridir (3 boyutlu çizim)."
  },
  {
    portfolioNo: "BLM-027",
    slug: "alacati-hacimemis-havuzlu-tas-villa",
    title: "Havuzlu Müstakil Taş Villa",
    district: "Alaçatı · Hacımemiş",
    status: "satilik",
    tag: "Taş Villa",
    specs: ["4+1", "280 m² Arsa", "130 m² Net", "Özel Havuz", "Ebeveyn Banyolu"],
    cover: COVER("alacati-hacimemis-havuzlu-tas-villa"),
    sahibindenUrl: null,
    description: [
      "Alaçatı Hacımemiş'te, 280 m² arsa içinde 130 m² net alanlı, tek müstakil 4+1 taş villa. Havuzlu bahçesi, ahşap pergolası ve taş duvar dokusuyla Alaçatı'nın klasik mimarisini taşır.",
      "Odalar ebeveyn banyolu, ahşap kirişli salon geniş ve aydınlıktır.",
    ],
    features: ["Tek müstakil", "Taş mimari", "Özel havuz", "4+1 oda", "Ebeveyn banyosu", "Pergolalı bahçe"],
    galleryCount: 17,
  },
  {
    portfolioNo: "BLM-033",
    slug: "alacati-ozel-tasarim-esyali-villa",
    title: "Özel Tasarım Eşyalı Ultra Lüks Villa",
    district: "Alaçatı · Çarşı Yakını",
    status: "satilik",
    tag: "Eşyalı",
    specs: ["3+1", "370 m² Yaşam Alanı", "Isıtmalı Havuz", "Tam Eşyalı", "3 Şömine"],
    cover: COVER("alacati-ozel-tasarim-esyali-villa"),
    sahibindenUrl: null,
    description: [
      "Alaçatı'nın seçkin bölgesinde, çarşıya yalnızca 500 metre mesafede, özel tasarım 3+1 villa. 370 m² yaşam alanı sunan ev, tamamen eşyalı olarak satılıktır.",
      "Üst segment malzeme ve işçilikle kurgulanan villada üç şömine, iki tam donanımlı mutfak ve ayrı çamaşır odası bulunur. Isı pompalı havuz 40°C'ye kadar ısıtılabilir; bahçede ateş çukuru, dört mevsim kullanıma uygun kış bahçesi, entegre ses sistemi, elektrikli araç şarj istasyonu, şifreli giriş ile kamera ve güvenlik sistemi yer alır.",
    ],
    features: ["Çarşıya 500 m", "Tam eşyalı satış", "Isı pompalı havuz", "3 şömine", "2 tam donanımlı mutfak", "Kış bahçesi", "Ateş çukuru", "Bahçe ses sistemi", "Araç şarj istasyonu", "Şifreli giriş", "Kamera ve güvenlik"],
    galleryCount: 14,
  },
  {
    portfolioNo: "BLM-034",
    slug: "mamurbaba-duz-ayak-mustakil-malikane",
    title: "Düz Ayak Müstakil Malikane",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Malikane",
    specs: ["4+1 Düz Ayak", "850 m² Arsa", "400 m² Net", "Özel Havuz", "Akıllı Ev"],
    cover: COVER("mamurbaba-duz-ayak-mustakil-malikane"),
    sahibindenUrl: null,
    description: [
      "Mamurbaba'da 850 m² arsa içinde, 400 m² net kullanım alanlı, Amerikan düz ayak planlı tam müstakil 4+1 malikane. Yüksek hacimli geniş salonu, özel havuzu ve peyzajlı bahçesiyle öne çıkar.",
      "Her odada klima, dört banyo, master odada giyinme odası, akıllı ev otomasyonu, kamera sistemi ve üst segment ankastre set bulunur. Linea Rossa alüminyum doğrama, otomatik panjur ve yüksek ısı-ses yalıtımıyla birinci sınıf işçilikle yapılmıştır.",
    ],
    features: ["Tam müstakil", "Düz ayak", "Özel havuz", "4+1", "4 banyo", "Giyinme odası", "Akıllı ev otomasyonu", "Kamera sistemi", "Linea Rossa doğrama", "Otomatik panjur", "Isı ve ses yalıtımı"],
    galleryCount: 18,
  },
  {
    portfolioNo: "BLM-035",
    slug: "ilica-yuksek-tavanli-mustakil-villa",
    title: "Yüksek Tavanlı 7+1 Ultra Lüks Villa",
    district: "Ilıca · Çeşme",
    status: "satilik",
    tag: "Ultra Lüks",
    specs: ["7+1", "800 m² Arsa Payı", "450 m² Net", "Özel Havuz", "6,5 m Tavan"],
    cover: COVER("ilica-yuksek-tavanli-mustakil-villa"),
    sahibindenUrl: null,
    description: [
      "Ilıca'da, Ilıca Plajı'na ve Alaçatı'ya yakın konumda, 800 m² arsa payı içinde yaklaşık 450 m² net kullanım alanlı tam müstakil villa. Yedi oda ve yedi banyo ile 12 ay kesintisiz yaşam için tasarlanmıştır.",
      "Salon ve yemek alanında 6,50 metre tavan yüksekliği, askılı tavan ve mimari şömine bulunur; geniş teras havuzla bütünleşir. Akıllı ev otomasyonu, Samsung VRF klima, Rehau yerden ısıtma, Dekton mutfak tezgâhı, Siemens ankastre ekipmanlar, Grohe armatürler ve tüm alanlarda kamera sistemi teknik donanımı tamamlar.",
    ],
    features: ["Tam müstakil", "Özel havuz", "7 oda 7 banyo", "6,5 m tavan yüksekliği", "Akıllı ev otomasyonu", "Samsung VRF klima", "Rehau yerden ısıtma", "Dekton mutfak yüzeyi", "Siemens ankastre", "Grohe armatür", "2 araçlık otopark", "Profesyonel peyzaj"],
    galleryCount: 21,
  },
  {
    portfolioNo: "BLM-036",
    slug: "ciftlikkoy-full-deniz-manzarali-malikane",
    title: "Full Deniz Manzaralı Ultra Lüks Malikane",
    district: "Çiftlikköy · Çeşme",
    status: "satilik",
    tag: "Malikane",
    specs: ["4+1", "3.640 m² Arsa", "800 m² Net", "90 m² Havuz", "200 m² Spor Salonu"],
    cover: COVER("ciftlikkoy-full-deniz-manzarali-malikane"),
    sahibindenUrl: null,
    description: [
      "Çiftlikköy'de, doğa ve denizle iç içe, kesintisiz full deniz manzaralı tam müstakil malikane. 3.640 m² arsa içinde 800 m² net kullanım alanı sunar; 4+1 planlı ev tamamen eşyalı olarak satılıktır.",
      "200 m² kış bahçesi, 100 m² müştemilat (2+1), iki araçlık 100 m² kapalı garaj, Technogym ekipmanlı 200 m² spor salonu, 90 m² yüzme havuzu ve jakuzi yer alır. Her odada ebeveyn banyosu bulunur; Fendi, Roberto Cavalli, Miele, BTicino akıllı ev sistemi ve 28 kameralı güvenlik gibi seçkin donanımla gelir.",
      "Villa jeneratör, regülatör ve UPS ile kesintisiz enerji altyapısına, su arıtma ve bir haftalık su deposuna sahiptir. Portföy, firmamıza tek yetkili olarak aittir.",
    ],
    features: ["Full deniz manzarası", "Tam müstakil", "Tamamen eşyalı", "200 m² kış bahçesi", "90 m² havuz", "200 m² Technogym spor salonu", "Müştemilat 2+1", "Kapalı garaj", "Jakuzi", "Akıllı ev otomasyonu", "28 kameralı güvenlik", "Jeneratör ve UPS", "Tek yetkili portföy"],
    galleryCount: 26,
  },
  {
    portfolioNo: "BLM-037",
    slug: "ilica-invictus-sunset-deniz-manzarali-villa",
    title: "Full Deniz Manzaralı Site İçi Villa",
    district: "Ilıca · Çeşme",
    status: "satilik",
    tag: "Villa",
    specs: ["4+1", "400 m² Arsa", "185 m² Net", "Müstakil Havuz", "Full Deniz Manzarası"],
    cover: COVER("ilica-invictus-sunset-deniz-manzarali-villa"),
    sahibindenUrl: null,
    description: [
      "Ilıca'da, İnvictus Sunset sitesi içinde, 400 m² arsa üzerinde yükselen 185 m² net kullanım alanlı 4+1 villa. Bütün yaşam alanlarından açılan kesintisiz deniz manzarası evin en güçlü yanıdır.",
      "Siemens ankastre mutfak, VRF klima sistemi, açık ve kapalı otopark ile müstakil havuz sunar. Sitede ayrıca ortak havuz, sosyal tesisler ve yedi gün yirmi dört saat güvenlik hizmeti bulunur.",
    ],
    features: ["Full deniz manzarası", "Site içinde", "Müstakil havuz", "Ortak havuz ve sosyal tesisler", "Siemens ankastre mutfak", "VRF klima", "Açık ve kapalı otopark", "7/24 güvenlik"],
    galleryCount: 21,
  },
  {
    portfolioNo: "BLM-038",
    slug: "fenerburnu-full-deniz-manzarali-esyali-villa",
    title: "Eşyalı Anahtar Teslim Deniz Manzaralı Villa",
    district: "Fenerburnu · Çeşme",
    status: "satilik",
    tag: "Villa",
    specs: ["4+1", "610 m² Arsa", "260 m² Net", "35 m² Havuz", "Plaja 100 m"],
    cover: COVER("fenerburnu-full-deniz-manzarali-esyali-villa"),
    sahibindenUrl: null,
    description: [
      "Fenerburnu'nda 610 m² arsa içinde, plaja yaklaşık 100 metre mesafede, full deniz manzaralı 4+1 villa. 260 m² net kullanım alanlı ev, eşyalı ve anahtar teslim olarak satılıktır.",
      "35 m² yüzme havuzu, hamam, sauna ve jakuzi ile bütün yıl keyifli bir yaşam sunar. Franke mutfak, VRF klima, yerden ısıtma ve akıllı ev sistemi bulunur; dört araçlık otopark ailenin ve misafirlerin ihtiyacını karşılar.",
    ],
    features: ["Full deniz manzarası", "Eşyalı, anahtar teslim", "Plaja 100 m", "35 m² havuz", "Hamam, sauna, jakuzi", "Franke mutfak", "VRF klima", "Yerden ısıtma", "Akıllı ev", "4 araçlık otopark"],
    galleryCount: 20,
  },
  {
    portfolioNo: "BLM-039",
    slug: "fenerburnu-6-1-deniz-manzarali-villa",
    title: "Full Deniz Manzaralı 6+1 Villa",
    district: "Fenerburnu · Çeşme",
    status: "satilik",
    tag: "Villa",
    specs: ["6+1", "600 m² Arsa", "Full Deniz Manzarası"],
    cover: COVER("fenerburnu-6-1-deniz-manzarali-villa"),
    sahibindenUrl: null,
    description: [
      "Fenerburnu'nda 600 m² arsa içinde, altı oda ve bir salondan oluşan, full deniz manzaralı geniş villa. Cephesindeki yüksek camlar ve geniş teraslar manzarayı iç mekâna taşır.",
      "Geniş aileler ve konuk ağırlamayı seven alıcılar için ferah, çok odalı bir yaşam planı sunar. Ayrıntılı bilgi ve randevu için bizimle iletişime geçebilirsiniz.",
    ],
    features: ["Full deniz manzarası", "600 m² arsa", "6+1 geniş plan", "Geniş teraslar", "Yüksek cam cephe"],
    galleryCount: 21,
  },
  {
    portfolioNo: "BLM-040",
    slug: "dalyan-ozel-havuzlu-mustakil-villa",
    title: "Özel Havuzlu Müstakil Villa",
    district: "Dalyan · Çeşme",
    status: "satilik",
    tag: "Villa",
    specs: ["4 Oda", "650 m² Arsa", "Özel Havuz", "Yerden Isıtma", "Akıllı Ev"],
    cover: COVER("dalyan-ozel-havuzlu-mustakil-villa"),
    sahibindenUrl: null,
    description: [
      "Dalyan'da 650 m² arsa içinde, özel havuzlu, tam müstakil villa. Giriş katında bir oda, üst katta her biri ebeveyn banyolu üç oda yer alır; geniş salon ve yemek alanı bahçeye ve havuza açılır.",
      "Yerden ısıtma ve akıllı ev sistemiyle konforlu bir yaşam sunar. Peyzajlı bahçe, havuz başı oturma alanı ve pergola yaz aylarını açık havada geçirmek isteyenler için düşünülmüştür.",
    ],
    features: ["Tam müstakil", "650 m² arsa", "Özel havuz", "Üç ebeveyn banyolu oda", "Yerden ısıtma", "Akıllı ev", "Peyzajlı bahçe", "Pergola"],
    galleryCount: 22,
  },
];

/** Büyük harfe çevrilen yerlerde Türkçe "i→İ" kuralı İngilizce özel adları
 *  bozar (JARDİN EDEN). Bu adlar lang="en" ile ayrı yazılır. */
export type PropertyType = "Villa" | "Loft" | "Butik Otel";
export const PROPERTY_TYPES: readonly PropertyType[] = ["Villa", "Loft", "Butik Otel"];

/** Arama çubuğu için mülk türü — başlıktan türetilir (ilan verisine yeni alan eklenmez). */
export function listingType(l: BelmontListing): PropertyType {
  const t = `${l.title} ${l.slug}`.toLowerCase();
  if (t.includes("otel")) return "Butik Otel";
  if (t.includes("loft")) return "Loft";
  return "Villa";
}

export const LATIN_NAME_PARTS: ReadonlySet<string> = new Set(["Jardin Eden"]);
