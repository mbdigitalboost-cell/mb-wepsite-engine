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
  return Array.from({ length: listing.galleryCount }, (_, i) =>
    `/sites/belmonta/ilan/${listing.slug}/${String(i + 1).padStart(2, "0")}.jpg`,
  );
}

export function findListing(slug: string): BelmontListing | undefined {
  return LISTINGS.find((l) => l.slug === slug);
}

/** Portföy filtresi için bölge listesi (district'in ilk parçası). */
export function listingDistricts(): string[] {
  return [...new Set(LISTINGS.map((l) => l.district.split("·")[0].trim()))];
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
    title: "Lüks Villa Projesi",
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
