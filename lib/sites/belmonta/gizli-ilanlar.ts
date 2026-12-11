import type { BelmontListing } from "./listings";

/* [belmonta] Gizli portföy ilanları — HERKESE AÇIK LISTINGS dizisinden AYRIDIR (sitemap, bölge sayfaları,
   portföy listesi, rehberler ve İngilizce sayfalar bu diziyi okumaz). Yalnız kodla açılan /gizli-portfoy
   sayfaları kullanır. Fotoğraflar `public/` DIŞINDA (lib/sites/belmonta/gizli-foto/<slug>/) durur ve
   yalnız çerez doğruysa /gizli-portfoy/foto/... yolundan sunulur. FİYAT YOKTUR.
   Numaralar: BLM-028…032 (BLM-033…036 herkese açık yeni ilanlarda kullanıldı; hiçbiri tekrar etmez). */

/** Gizli ilan fotoğraf adresi (korumalı yol). `cover` ya da 2 haneli sıra: 01..NN. */
export const gizliFotoUrl = (slug: string, file: string) => `/gizli-portfoy/foto/${slug}/${file}`;

export function gizliGalleryImages(l: BelmontListing): string[] {
  return Array.from({ length: l.galleryCount }, (_, i) => gizliFotoUrl(l.slug, String(i + 1).padStart(2, "0")));
}

const COVER = (slug: string) => gizliFotoUrl(slug, "cover");

export const GIZLI_LISTINGS: readonly BelmontListing[] = [
  {
    portfolioNo: "BLM-028",
    slug: "fener-ultra-luks-mustakil-villa",
    title: "Tam Müstakil Ultra Lüks Villa",
    district: "Fener · Çeşme",
    status: "satilik",
    tag: "Gizli Portföy",
    specs: ["4+2", "755 m² Arsa", "350 m² Net", "3 Katlı", "Asansör"],
    cover: COVER("fener-ultra-luks-mustakil-villa"),
    sahibindenUrl: null,
    description: [
      "Fener bölgesinde, 755 m² arsa içinde konumlanan tam müstakil, üç katlı ultra lüks villa. 350 m² net kullanım alanlı 4+2 planın her odasında ebeveyn banyosu bulunur.",
      "Evin içinde asansör ve spor salonu yer alır; bahçede bağımsız barbekü alanı ve ayrı bir pro lounge bulunur. Altı araçlık otopark, geniş yaşam alanları ve yüksek mahremiyet bu mülkü seçkin kılar.",
    ],
    features: ["Tam müstakil", "3 katlı", "Asansör", "Spor salonu", "Bağımsız pro lounge", "Bağımsız barbekü alanı", "6 araçlık otopark", "Her odada ebeveyn banyosu", "Özel havuz"],
    galleryCount: 24,
  },
  {
    portfolioNo: "BLM-029",
    slug: "fenerburnu-denize-sifir-villa",
    title: "Denize Sıfır Deniz Manzaralı Villa",
    district: "Fenerburnu · Çeşme",
    status: "satilik",
    tag: "Gizli Portföy",
    specs: ["5 Oda 2 Salon", "Denize Sıfır", "Özel Havuz", "Geniş Bahçe"],
    cover: COVER("fenerburnu-denize-sifir-villa"),
    sahibindenUrl: null,
    description: [
      "Fenerburnu'nda denize sıfır konumda, kesintisiz deniz manzaralı villa. Özel havuzu ve geniş bahçesiyle gün batımını evin her noktasından yaşatır.",
      "Giriş katında salon ve ebeveyn odası, üst katta iki oda, alt katta ise iki oda ile ikinci bir salon bulunur. Beş oda ve iki salonlu bu yerleşim, geniş ailelere ve misafirperver yaşama uygundur.",
    ],
    features: ["Denize sıfır", "Full deniz manzarası", "Özel havuz", "Geniş bahçe", "5 oda 2 salon", "Giriş katında ebeveyn odası", "Gün batımı manzarası"],
    galleryCount: 24,
  },
  {
    portfolioNo: "BLM-030",
    slug: "ovacik-havuzlu-malikane",
    title: "Termal Sulu Malikane",
    district: "Ovacık · Çeşme",
    status: "satilik",
    tag: "Gizli Portföy",
    specs: ["7 Oda 2 Salon", "6.700 m² Arazi", "1.050 m² Kapalı Alan", "Kapalı + Açık Havuz"],
    cover: COVER("ovacik-havuzlu-malikane"),
    sahibindenUrl: null,
    description: [
      "Ovacık'ta 6.700 m² arazi üzerinde, 1.050 m² kapalı alanlı malikane. Yedi oda ve iki salonlu ana yapının yanında 2+1 bakıcı evi bulunur.",
      "Hem kapalı hem açık havuza sahip mülkte termal su vardır. Bahçedeki açık alanda, 40 kişilik ekipmanlı endüstriyel mutfak bulunur; bu sayede büyük organizasyonlar ve davetler rahatça ağırlanır.",
    ],
    features: ["6.700 m² arazi", "1.050 m² kapalı alan", "Termal su", "Kapalı havuz", "Açık havuz", "40 kişilik endüstriyel mutfak", "2+1 bakıcı evi", "7 oda 2 salon"],
    galleryCount: 10,
  },
  {
    portfolioNo: "BLM-031",
    slug: "mamurbaba-gizli-ultra-luks-villa",
    title: "Tam Müstakil Ultra Lüks Villa",
    district: "Mamurbaba · Çeşme",
    status: "satilik",
    tag: "Gizli Portföy",
    specs: ["4+1", "878 m² Arsa", "280 m² Net", "Özel Havuz"],
    cover: COVER("mamurbaba-gizli-ultra-luks-villa"),
    sahibindenUrl: null,
    description: [
      "Mamurbaba'da 878 m² arsa içinde, tamamen müstakil, 280 m² net kullanım alanlı 4+1 villa. Dört yatak odasının hepsinde ebeveyn banyosu bulunur.",
      "Özel yüzme havuzu ve geniş peyzajlı bahçesiyle yüksek mahremiyet sunar.",
    ],
    features: ["Tam müstakil", "Özel havuz", "4 yatak odası", "Her odada ebeveyn banyosu", "Geniş peyzaj", "Yüksek mahremiyet"],
    galleryCount: 16,
  },
  {
    portfolioNo: "BLM-032",
    slug: "dalyan-denize-yurume-mesafesinde-villa",
    title: "Denize Yürüme Mesafesinde Ultra Lüks Villa",
    district: "Dalyan · Çeşme",
    status: "satilik",
    tag: "Gizli Portföy",
    specs: ["4+1", "600 m² Özel Bahçe", "280 m² Net", "Full Deniz Manzarası"],
    cover: COVER("dalyan-denize-yurume-mesafesinde-villa"),
    sahibindenUrl: null,
    description: [
      "Çeşme Dalyan'da, denize yürüme mesafesinde, site içindeki tek müstakil villa. 600 m² özel bahçe içinde 280 m² net kullanım alanlı 4+1 plan ve full deniz manzarası sunar.",
      "Yerden ısıtma ve akıllı ev sistemi bulunur; peyzajlı bahçe ve sitenin ortak yüzme havuzu yaşamı tamamlar. Yedi gün yirmi dört saat güvenlik ve kontrollü giriş vardır; siteye ait özel denize giriş alanı ve iskele sahiplere açıktır.",
    ],
    features: ["Site içinde tek müstakil", "Full deniz manzarası", "Denize yürüme mesafesi", "600 m² özel bahçe", "Yerden ısıtma", "Akıllı ev", "Ortak yüzme havuzu", "7/24 güvenlik", "Özel denize giriş ve iskele"],
    galleryCount: 31,
  },
];
