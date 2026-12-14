import { LISTINGS, type BelmontListing } from "./listings.ts";

/* [belmonta] Bölge sayfaları verisi (TR + EN). Metinler özgündür; bilgiler
   yalnız ilan verisinden ve sitedeki mevcut bölge tanımlarından türetilir.
   Kural: FİYAT, m² başı değer, getiri vaadi YAZILMAZ. */

export interface RegionFaq {
  q: string;
  a: string;
}

export interface RegionLang {
  /** Sayfa başlığı (H1). */
  h1: string;
  /** <title> için kısa başlık (site adı şablonla eklenir). */
  metaTitle: string;
  metaDescription: string;
  kicker: string;
  lead: string;
  paragraphs: readonly string[];
  highlights: readonly string[];
  suitable: string;
  faqs: readonly RegionFaq[];
}

export interface Region {
  slug: string;
  /** İlan district'inin başında aranan bölge adı. */
  name: string;
  /** Verilirse ilanlar district'inin başı yerine bu ifadeyi İÇERMESİYLE eşleşir (ör. "Alaçatı · Ilıca"). */
  match?: string;
  tr: RegionLang;
  en: RegionLang & { enSlug: string };
}

export const REGIONS: readonly Region[] = [
  {
    slug: "mamurbaba",
    name: "Mamurbaba",
    tr: {
      h1: "Mamurbaba'da Satılık Villa",
      metaTitle: "Mamurbaba Satılık Villa ve Malikane",
      metaDescription:
        "Mamurbaba'da satılık müstakil villa, malikane ve villa projeleri. Geniş arsalı, havuzlu lüks konutlar için Belmont Gayrimenkul portföyü.",
      kicker: "Doğa ve Geniş Arsa",
      lead: "Zeytinliklerin ve geniş parsellerin arasında, Çeşme'nin kalabalığından bir adım uzakta müstakil yaşam.",
      paragraphs: [
        "Mamurbaba, Çeşme'de geniş arsa üzerinde müstakil yaşamı arayanların ilk durağıdır. Bölgede villalar çoğunlukla büyük parsellerde yükselir; bahçe, havuz ve açık alan tasarımın merkezindedir ve komşu yapılarla arada ferah bir mesafe kalır.",
        "Portföyümüzdeki Mamurbaba mülkleri bu karakteri yansıtıyor: 800 m² arsalı doğal taş kaplı villalar, 880 m² parselde bir malikane ve her biri kendi 1000 m² arsasında konumlanan bir villa projesi. Yerden ısıtma, merkezi veya VRF klima ve akıllı ev sistemleri bu yapılarda sıkça görülen donanımlar.",
      ],
      highlights: [
        "800 ile 1000 m² arasında geniş arsalar",
        "Müstakil, gizliliği yüksek yaşam",
        "Özel havuzlu, çift cepheli ve malikane tipi yapılar",
        "Ağaçlı Yol üzerinden Ilıca ve Çeşme yönüne kolay ulaşım",
      ],
      suitable:
        "Gizlilik, geniş bahçe ve müstakil yaşam arayan aileler ile hem yazlık hem dört mevsim kullanımı birlikte düşünenler için uygun bir bölge.",
      faqs: [
        {
          q: "Mamurbaba'daki villalar genellikle ne büyüklükte arsalara kuruludur?",
          a: "Portföyümüzdeki Mamurbaba mülkleri 800 m² ile 1000 m² arasındaki arsalar üzerinde yer alıyor. Bölgede farklı büyüklükte parseller de bulunur; ihtiyacınıza göre seçenekleri birlikte tarayabiliriz.",
        },
        {
          q: "Mamurbaba yazlık için mi, dört mevsim yaşam için mi uygun?",
          a: "İkisine de uygun yapılar var. Yerden ısıtma, merkezi klima ve akıllı ev sistemi gibi donanımlar kışın da rahat kullanım sağlar. Hangi mülkte hangi donanımın olduğunu her ilanın sayfasında belirtiyoruz.",
        },
      ],
    },
    en: {
      enSlug: "mamurbaba",
      h1: "Villas for Sale in Mamurbaba",
      metaTitle: "Villas for Sale in Mamurbaba, Çeşme",
      metaDescription:
        "Detached villas, a manor house and villa projects for sale in Mamurbaba, Çeşme: large plots, private pools, discreet service by Belmont Real Estate.",
      kicker: "Nature and Generous Plots",
      lead: "Among olive groves and large plots, detached living a step away from the bustle of Çeşme.",
      paragraphs: [
        "Mamurbaba is where many buyers start when they want detached living on a generous plot in Çeşme. Villas here usually sit on large parcels, with the garden, pool and open space at the centre of the design and a comfortable distance to the neighbouring houses.",
        "Our Mamurbaba properties reflect that character: natural-stone villas on 800 m² plots, a manor house on an 880 m² parcel and a villa project where every house has its own 1,000 m² plot. Underfloor heating, central or VRF air conditioning and smart-home systems are common in these buildings.",
      ],
      highlights: [
        "Large plots between 800 and 1,000 m²",
        "Detached, high-privacy living",
        "Private pools, double-fronted villas and manor-style houses",
        "Easy access towards Ilıca and Çeşme via Ağaçlı Yol",
      ],
      suitable:
        "A good fit for families who value privacy, a large garden and detached living, and for buyers who want a home for both summers and the rest of the year.",
      faqs: [
        {
          q: "How large are the plots in Mamurbaba?",
          a: "Our Mamurbaba properties stand on plots between 800 m² and 1,000 m². Other parcel sizes exist in the area too, and we can search the market with you according to your needs.",
        },
        {
          q: "Is Mamurbaba suitable for year-round living?",
          a: "Yes, many houses are built for it. Underfloor heating, central air conditioning and smart-home systems make winter use comfortable. Each listing page states what the property includes.",
        },
      ],
    },
  },
  {
    slug: "ilica",
    name: "Ilıca",
    match: "Ilıca",
    tr: {
      h1: "Ilıca'da Satılık Villa",
      metaTitle: "Ilıca Satılık Villa ve Deniz Manzaralı Konut",
      metaDescription:
        "Ilıca ve çevresinde satılık deniz manzaralı villa seçenekleri: elit, prestijli ve sahile yakın bir adres. Belmont Gayrimenkul ile gizli portföy görüşmesi.",
      kicker: "Sahil ve Prestij",
      lead: "Deniz manzaralı, elit ve prestijli bir adres: Ilıca.",
      paragraphs: [
        "Ilıca, Çeşme'nin uzun kumsalı ve termal suyuyla bilinen sahil bölgesi. Deniz manzarası, sahile yakınlık ve seçkin çevresiyle yarımadanın en prestijli adreslerinden biri sayılır; Çeşme merkezi ve Alaçatı'ya kısa bir mesafede olması da bölgeyi hem yazlık hem yıl boyu yaşam için cazip kılar.",
        "Portföyümüzde Ilıca ve yakın çevresinde deniz manzaralı, eşyalı ve ikiz villa seçenekleri yer alıyor. Bu bölgedeki mülklerin önemli bir kısmı vitrine hiç çıkmadan el değiştirdiği için, gizli portföyümüzdeki seçenekleri birebir görüşmede paylaşıyoruz.",
      ],
      highlights: [
        "Deniz manzaralı, sahile yakın konum",
        "Elit ve prestijli çevre",
        "Çeşme merkezi ve Alaçatı'ya kısa mesafe",
        "Gizli portföy üzerinden erişilen seçenekler",
      ],
      suitable:
        "Deniz manzarasını, prestijli bir adresi ve sosyal hayata yakınlığı bir arada isteyen alıcılar için uygun.",
      faqs: [
        {
          q: "Ilıca'da hangi tür konutlar var?",
          a: "Portföyümüzde Ilıca ve yakın çevresinde deniz manzaralı eşyalı villa ve ikiz villa seçenekleri bulunuyor. Aradığınız özellikleri WhatsApp'tan iletirseniz uygun seçenekleri birlikte değerlendirebiliriz.",
        },
        {
          q: "Gizli portföy ne demek?",
          a: "Herkese açık yayınlanmayan, yalnızca birebir görüşmeyle paylaşılan mülklerdir. Mal sahibinin gizliliğini korumak için bu şekilde çalışıyoruz.",
        },
      ],
    },
    en: {
      enSlug: "ilica",
      h1: "Villas for Sale in Ilıca",
      metaTitle: "Sea-View Villas for Sale in Ilıca",
      metaDescription:
        "Sea-view villas for sale in and around Ilıca: an elite, prestigious address close to the shore. Private portfolio viewings with Belmont Real Estate.",
      kicker: "Coast and Prestige",
      lead: "A sea-view address with an elite, prestigious character: Ilıca.",
      paragraphs: [
        "Ilıca is the coastal area of Çeşme known for its long beach and thermal water. With sea views, closeness to the shore and a distinguished setting, it is regarded as one of the peninsula's most prestigious addresses; being a short distance from Çeşme town centre and Alaçatı makes it appealing for both summer and year-round living.",
        "Our portfolio includes sea-view, furnished and twin villas in and around Ilıca. Because many properties here change hands without ever being advertised, we share the options in our private portfolio in a one-to-one conversation.",
      ],
      highlights: [
        "Sea views and closeness to the shore",
        "An elite, prestigious setting",
        "Short distance to Çeşme town centre and Alaçatı",
        "Options available through the private portfolio",
      ],
      suitable:
        "Ideal for buyers who want sea views, a prestigious address and easy access to social life in one place.",
      faqs: [
        {
          q: "What kinds of homes are available in Ilıca?",
          a: "Our portfolio includes sea-view furnished villas and twin villas in and around Ilıca. Send us what you are looking for on WhatsApp and we can go through suitable options together.",
        },
        {
          q: "What is a private portfolio?",
          a: "Properties that are not advertised publicly and are shared only in a one-to-one conversation. We work this way to protect the owner's privacy.",
        },
      ],
    },
  },
  {
    slug: "alacati",
    name: "Alaçatı",
    tr: {
      h1: "Alaçatı'da Satılık Villa",
      metaTitle: "Alaçatı Satılık Villa, Taş Ev ve Butik Otel",
      metaDescription:
        "Alaçatı'da satılık taş villa, Köyiçi villaları, Port Alaçatı loft ve butik otel. Belmont Gayrimenkul'ün seçkin Alaçatı portföyü.",
      kicker: "Taş Evler ve Çarşı",
      lead: "Taş dokulu sokaklarıyla Ege'nin en çok aranan villa bölgesi: Alaçatı.",
      paragraphs: [
        "Alaçatı, taş mimarisi, dar sokakları, butik otelleri ve restoranlarıyla Çeşme Yarımadası'nın en bilinen yerleşimi. Rüzgâr sörfüyle anılan koyu ve her yıl bahar aylarında düzenlenen Ot Festivali ile de tanınır. Köyiçi'nde çarşıya yürüyerek ulaşabilmek, bölgedeki konutların en çok aranan özelliklerinden.",
        "Portföyümüzde Alaçatı'nın farklı yüzleri var: Hacımemiş'te şömineli müstakil taş villa, Köyiçi'nde tripleks ve ultra lüks villalar, Göbene'de modern bir villa ve Port Alaçatı'da marina manzaralı eşyalı loft. Ayrıca Hacımemiş'te ticari ruhsatlı, hazır işletme bir butik otel de portföyümüzde yer alıyor; Köyiçi'nde ruhsatlı tesisler seyrek çıkar.",
      ],
      highlights: [
        "Köyiçi'nde çarşıya ve restoranlara yürüme mesafesi",
        "Alaçatı taş mimarisinden modern villalara geniş seçenek",
        "Port Alaçatı'da marina manzaralı, güvenlikli site yaşamı",
        "Butik otel gibi ticari fırsatlar",
      ],
      suitable:
        "Yaz sezonunun içinde olmak isteyenler, çarşıya yakın yaşamı sevenler ve konut ile işletmeyi birlikte değerlendirmek isteyen yatırımcılar için uygun.",
      faqs: [
        {
          q: "Alaçatı'da taş villa mı modern villa mı tercih edilmeli?",
          a: "Bu tamamen yaşam tarzınıza bağlı. Taş villalar köyün dokusuyla uyumlu ve karakterli; modern villalar ise daha geniş ve ferah iç mekân, çağdaş donanım sunar. Portföyümüzde ikisinden de örnekler var, birlikte gezip karşılaştırabiliriz.",
        },
        {
          q: "Alaçatı'da ticari amaçlı gayrimenkul bulunur mu?",
          a: "Portföyümüzde Hacımemiş'te ticari ruhsatlı, hazır işletme bir butik otel bulunuyor. Detayları ve devir şartlarını birebir görüşmede paylaşıyoruz.",
        },
      ],
    },
    en: {
      enSlug: "alacati",
      h1: "Villas for Sale in Alaçatı",
      metaTitle: "Villas, Stone Houses and a Boutique Hotel for Sale in Alaçatı",
      metaDescription:
        "Stone villas, village-centre villas, a Port Alaçatı loft and a boutique hotel for sale in Alaçatı. Belmont Real Estate's Alaçatı portfolio.",
      kicker: "Stone Houses and the Old Town",
      lead: "With its stone-paved streets, Alaçatı is the Aegean's most sought-after villa area.",
      paragraphs: [
        "Alaçatı is the best-known settlement on the Çeşme Peninsula, with its stone architecture, narrow streets, boutique hotels and restaurants. It is also known for its windsurfing bay and for the Herb Festival held every spring. Being able to walk to the old town centre is among the most requested features here.",
        "Our portfolio shows several faces of Alaçatı: a detached stone villa with a fireplace in Hacımemiş, triplex and ultra-luxury villas in Köyiçi, a modern villa in Göbene and a furnished loft with marina views at Port Alaçatı. We also have a licensed, turnkey boutique hotel in Hacımemiş; licensed properties in the old town are rarely available.",
      ],
      highlights: [
        "Walking distance to the old town and restaurants in Köyiçi",
        "From traditional stone houses to modern villas",
        "Marina views and gated-community living at Port Alaçatı",
        "Commercial opportunities such as a boutique hotel",
      ],
      suitable:
        "Ideal for buyers who want to be in the middle of the summer season, enjoy living close to the old town, or are weighing a home alongside a business.",
      faqs: [
        {
          q: "Should I choose a stone villa or a modern villa in Alaçatı?",
          a: "It depends on your lifestyle. Stone villas blend with the village and have real character; modern villas offer more spacious interiors and contemporary equipment. We have both, and we can arrange viewings so you can compare.",
        },
        {
          q: "Are there commercial properties in Alaçatı?",
          a: "Yes. Our portfolio includes a licensed, turnkey boutique hotel in Hacımemiş. We share the details and handover terms in a private conversation.",
        },
      ],
    },
  },
  {
    slug: "boyalik",
    name: "Boyalık",
    tr: {
      h1: "Boyalık'ta Satılık Villa",
      metaTitle: "Boyalık Satılık Villa ve Lüks Konut",
      metaDescription:
        "Boyalık'ta satılık lüks villa ve konut seçenekleri: berrak koya yakın, sakin ve prestijli yaşam. Belmont Gayrimenkul ile gizli portföy görüşmesi.",
      kicker: "Huzur",
      lead: "Berrak koya yakın, sakin ve prestijli bir yaşam: Boyalık.",
      paragraphs: [
        "Boyalık, Çeşme'nin daha dingin tarafını arayanların tercih ettiği, berrak koya yakın bir yerleşim. Kalabalıktan uzak, sakin ve prestijli bir yaşam isteyenler için öne çıkıyor.",
        "Şu an sitemizde yayınlanan Boyalık ilanı bulunmuyor. Bölgedeki mülklerin önemli bir kısmı vitrine hiç çıkmadan el değiştirdiği için, gizli portföyümüzdeki seçenekleri birebir görüşmede paylaşıyoruz. Aradığınız özellikleri iletirseniz uygun mülk çıktığında size öncelikle haber veririz.",
      ],
      highlights: [
        "Berrak koya yakın konum",
        "Sakin, kalabalıktan uzak yaşam",
        "Prestijli, seçkin yerleşim",
        "Gizli portföy üzerinden erişilen seçenekler",
      ],
      suitable:
        "Sakinlik ve deniz yakınlığını bir arada isteyen, aceleye gelmeyen ve nitelikli seçeneği beklemeyi göze alan alıcılar için uygun.",
      faqs: [
        {
          q: "Boyalık'ta şu an yayında ilanınız var mı?",
          a: "Şu an sitemizde Boyalık'a ait ilan yok. Gizli portföyümüzde bölgeye uygun seçenekler çıkabiliyor; aradığınız özellikleri WhatsApp'tan iletirseniz sizi önceliklendiririz.",
        },
        {
          q: "Gizli portföy ne demek?",
          a: "Herkese açık yayınlanmayan, yalnızca birebir görüşmeyle paylaşılan mülklerdir. Mal sahibinin gizliliğini korumak için bu şekilde çalışıyoruz.",
        },
      ],
    },
    en: {
      enSlug: "boyalik",
      h1: "Villas for Sale in Boyalık",
      metaTitle: "Luxury Homes for Sale in Boyalık, Çeşme",
      metaDescription:
        "Luxury villas and homes in Boyalık, Çeşme: a calm, prestigious neighbourhood close to a clear bay. Off-market options through Belmont Real Estate.",
      kicker: "Tranquillity",
      lead: "A calm, prestigious way of life close to a clear bay: Boyalık.",
      paragraphs: [
        "Boyalık appeals to buyers who want the quieter side of Çeşme, close to a clear, clean bay. It stands out for people who want a peaceful, prestigious life away from the crowds.",
        "We currently have no Boyalık listing published on the website. Because many properties here change hands without ever being advertised, we share the options in our private portfolio in a one-to-one conversation. If you tell us what you are looking for, we will contact you first when a suitable property comes up.",
      ],
      highlights: [
        "Close to a clear bay",
        "Quiet living, away from the crowds",
        "A prestigious, select neighbourhood",
        "Options reached through our private portfolio",
      ],
      suitable:
        "Suited to buyers who want calm and proximity to the sea, are not in a hurry and are willing to wait for the right property.",
      faqs: [
        {
          q: "Do you have a Boyalık property listed right now?",
          a: "Not on the website at the moment. Suitable options sometimes appear in our private portfolio; message us on WhatsApp with what you are looking for and we will put you first in line.",
        },
        {
          q: "What does private portfolio mean?",
          a: "These are properties that are not advertised publicly and are shared only in a one-to-one conversation, to protect the owner's privacy.",
        },
      ],
    },
  },
  {
    slug: "pasalimani",
    name: "Paşalimanı",
    tr: {
      h1: "Paşalimanı'nda Satılık Villa",
      metaTitle: "Paşalimanı Satılık Deniz Manzaralı Villa",
      metaDescription:
        "Paşalimanı'nda satılık deniz manzaralı villa ve denize yakın konutlar. Gün batımına bakan teraslı, havuzlu villalar için Belmont Gayrimenkul.",
      kicker: "Plaj ve Gün Batımı",
      lead: "Kumsala yürüme mesafesinde, denize yakın konutlar: Paşalimanı.",
      paragraphs: [
        "Paşalimanı, denize yakınlığı ve plaj yaşamıyla öne çıkan bir Çeşme bölgesi. Burada konut ararken en çok öne çıkan ölçüt, deniz ve gün batımı manzarası ile kumsala yakınlık.",
        "Portföyümüzde Paşalimanı'nda 360 m² arsa üzerinde, 540 m² kapalı alana sahip 4 katlı bir villa var. Gün batımına bakan geniş terasları, deniz manzaralı yatak odaları ve özel havuzuyla kalabalık aileler için ferah bir yaşam alanı sunuyor.",
      ],
      highlights: [
        "Kumsala yakın, denizle iç içe yaşam",
        "Gün batımı ve deniz manzaralı teraslar",
        "Kalabalık aileler için çok katlı, geniş yapılar",
        "Özel havuzlu villa seçenekleri",
      ],
      suitable:
        "Denizi her gün görmek isteyenler, geniş aile ve misafir ağırlayanlar ile yaz boyunca plaj rutini olan alıcılar için uygun.",
      faqs: [
        {
          q: "Paşalimanı'ndaki villalar deniz manzaralı mı?",
          a: "Portföyümüzdeki Paşalimanı villası deniz ve gün batımı manzaralı. Bölgedeki her mülkün manzarası farklı olabilir; yer gösteriminde manzarayı yerinde birlikte değerlendiriyoruz.",
        },
        {
          q: "Paşalimanı'nda kalabalık aileler için uygun mülk var mı?",
          a: "Evet. Portföyümüzdeki 7+2 oda, 4 katlı villa geniş aileler ve misafir ağırlayanlar için tasarlanmış; giyinme odası ve geniş teraslar da içerir.",
        },
      ],
    },
    en: {
      enSlug: "pasalimani",
      h1: "Villas for Sale in Paşalimanı",
      metaTitle: "Sea-View Villas for Sale in Paşalimanı, Çeşme",
      metaDescription:
        "Sea-view villa and homes close to the beach in Paşalimanı, Çeşme: sunset terraces, private pools. Belmont Real Estate portfolio.",
      kicker: "Beach and Sunsets",
      lead: "Homes within walking distance of the beach: Paşalimanı.",
      paragraphs: [
        "Paşalimanı is a Çeşme neighbourhood known for its closeness to the sea and its beach life. When buyers look for a home here, the key criteria are sea and sunset views and a short distance to the sand.",
        "Our portfolio includes a four-storey villa in Paşalimanı with 540 m² of enclosed space on a 360 m² plot. Its wide terraces face the sunset, the bedrooms have sea views, and the private pool makes it a spacious home for large families.",
      ],
      highlights: [
        "Close to the beach, life by the sea",
        "Terraces with sunset and sea views",
        "Large multi-storey homes for big families",
        "Villas with private pools",
      ],
      suitable:
        "Ideal for those who want to see the sea every day, host a large family and guests, or keep a daily beach routine through the summer.",
      faqs: [
        {
          q: "Do the Paşalimanı villas have sea views?",
          a: "The Paşalimanı villa in our portfolio has sea and sunset views. Views differ from property to property, so we assess them together on site during a viewing.",
        },
        {
          q: "Is there a property for large families in Paşalimanı?",
          a: "Yes. The 7+2-room, four-storey villa in our portfolio is designed for big families and hosting guests, with a dressing room and wide terraces.",
        },
      ],
    },
  },
  {
    slug: "ciftlikkoy",
    name: "Çiftlikköy",
    tr: {
      h1: "Çiftlikköy'de Satılık Villa",
      metaTitle: "Çiftlikköy Satılık Deniz Manzaralı Villa",
      metaDescription:
        "Çiftlikköy'de satılık deniz manzaralı villa: marinaya birkaç dakika, akıllı ev sistemi, havuz. Belmont Gayrimenkul portföyü.",
      kicker: "Manzara",
      lead: "Deniz manzaralı yamaçlar, marinaya birkaç dakika: Çiftlikköy.",
      paragraphs: [
        "Çiftlikköy, yamaçlara yayılan konutlarıyla deniz manzarası sunan ve marinaya kısa sürede ulaşılan bir Çeşme bölgesi. Manzarayı ve deniz keyfini şehir yaşamına yakın bir noktada isteyenlerin tercihlerinden.",
        "Portföyümüzde Çiftlikköy'de her odasından deniz görünen 4+2 bir villa var: 250 m² arsa içinde 180 m² net alan, 30 m² havuz, 4 banyo ve 2 salon. Akıllı ev sistemi, yerden ısıtma ve ısı pompası gibi modern donanımlarıyla marinaya 5 dakika mesafede.",
      ],
      highlights: [
        "Deniz manzaralı yamaç konumlar",
        "Marinaya kısa mesafe",
        "Akıllı ev ve modern donanım",
        "Havuzlu, çok odalı aile villaları",
      ],
      suitable:
        "Manzara ile marina yaşamını bir arada isteyen, modern ve donanımlı bir villayı tercih eden aileler ve çiftler için uygun.",
      faqs: [
        {
          q: "Çiftlikköy'deki villa marinaya ne kadar yakın?",
          a: "Portföyümüzdeki Çiftlikköy villası ilan bilgilerine göre marinaya yaklaşık 5 dakika mesafede. Güncel ulaşım sürelerini yer gösteriminde birlikte deneyebiliriz.",
        },
        {
          q: "Çiftlikköy villasında hangi teknolojik donanım var?",
          a: "Akıllı ev sistemi, yerden ısıtma, ısı pompası, kanal tipi klima ve Siemens ankastre set mevcut. Ayrıntıları ilan sayfasında bulabilirsiniz.",
        },
      ],
    },
    en: {
      enSlug: "ciftlikkoy",
      h1: "Villas for Sale in Çiftlikköy",
      metaTitle: "Sea-View Villas for Sale in Çiftlikköy, Çeşme",
      metaDescription:
        "Sea-view villa for sale in Çiftlikköy, Çeşme: minutes from the marina, smart-home system, private pool. Belmont Real Estate portfolio.",
      kicker: "Views",
      lead: "Hillsides with sea views, a few minutes from the marina: Çiftlikköy.",
      paragraphs: [
        "Çiftlikköy is a Çeşme neighbourhood where homes spread across the hillside with sea views and the marina is a short drive away. It suits buyers who want views and the sea close to everyday life.",
        "Our portfolio includes a 4+2 villa in Çiftlikköy with sea views from every room: 180 m² net on a 250 m² plot, a 30 m² pool, four bathrooms and two living rooms. With a smart-home system, underfloor heating and a heat pump, it is five minutes from the marina.",
      ],
      highlights: [
        "Hillside locations with sea views",
        "Short distance to the marina",
        "Smart home and modern equipment",
        "Family villas with pools and several bedrooms",
      ],
      suitable:
        "A good match for families and couples who want views and marina life together and prefer a modern, well-equipped villa.",
      faqs: [
        {
          q: "How close is the Çiftlikköy villa to the marina?",
          a: "According to the listing, the Çiftlikköy villa is about five minutes from the marina. We can test the current travel time together during a viewing.",
        },
        {
          q: "What equipment does the Çiftlikköy villa have?",
          a: "A smart-home system, underfloor heating, a heat pump, ducted air conditioning and Siemens built-in appliances. Details are on the listing page.",
        },
      ],
    },
  },
  {
    slug: "ovacik",
    name: "Ovacık",
    tr: {
      h1: "Ovacık'ta Satılık Villa",
      metaTitle: "Ovacık Satılık Villa ve Müstakil Ev",
      metaDescription:
        "Ovacık'ta satılık villa ve müstakil ev seçenekleri: doğal dokusunu koruyan sessiz bir yerleşim. Belmont Gayrimenkul ile görüşün.",
      kicker: "Köy Dokusu",
      lead: "Doğal dokusunu koruyan, sessiz ve huzurlu bir yerleşim: Ovacık.",
      paragraphs: [
        "Ovacık, köy dokusunu koruyan, sessiz ve huzurlu havasıyla Çeşme'nin kalabalık yaz temposundan uzak durmak isteyenlere hitap eder. Doğal yaşamın içinde, sakin bir çevrede ev arayanların listesinde yer alır.",
        "Şu an sitemizde yayınlanan Ovacık ilanı bulunmuyor. Bölgedeki seçenekleri gizli portföyümüzden birebir görüşmede paylaşıyoruz. Aradığınız arsa büyüklüğü ve ev tipini iletirseniz uygun mülk çıktığında size haber veririz.",
      ],
      highlights: [
        "Doğal dokusunu koruyan köy yerleşimi",
        "Sessiz, huzurlu çevre",
        "Kalabalık yaz temposundan uzak yaşam",
        "Gizli portföy üzerinden seçenekler",
      ],
      suitable:
        "Doğayla iç içe, sakin bir yaşamı tercih edenler ve gürültüden uzak, kendi temposunda yaşamak isteyenler için uygun.",
      faqs: [
        {
          q: "Ovacık'ta şu an yayında ilanınız var mı?",
          a: "Şu an sitemizde Ovacık'a ait ilan yok. Aradığınız özellikleri WhatsApp'tan iletirseniz gizli portföyümüzdeki uygun seçenekleri sizinle paylaşırız.",
        },
        {
          q: "Ovacık'ı ziyaret etmeden önce hangi bilgiyi vermeliyim?",
          a: "Tercih ettiğiniz arsa büyüklüğü, oda sayısı ve kullanım amacını (yazlık ya da yıl boyu) iletmeniz yeterli; uygun seçenekleri buna göre hazırlarız.",
        },
      ],
    },
    en: {
      enSlug: "ovacik",
      h1: "Villas for Sale in Ovacık",
      metaTitle: "Villas and Detached Houses for Sale in Ovacık, Çeşme",
      metaDescription:
        "Villas and detached houses in Ovacık, Çeşme: a quiet settlement that has kept its natural character. Contact Belmont Real Estate.",
      kicker: "Village Character",
      lead: "A quiet, peaceful settlement that has kept its natural character: Ovacık.",
      paragraphs: [
        "Ovacık appeals to buyers who want to stay away from Çeşme's busy summer rhythm. It keeps its village character and a calm atmosphere, and is on the list of anyone looking for a home surrounded by nature.",
        "We currently have no Ovacık listing published on the website. We share options from our private portfolio in a one-to-one conversation. Tell us the plot size and house type you want, and we will get in touch when a suitable property appears.",
      ],
      highlights: [
        "A village settlement that has kept its natural character",
        "Quiet, peaceful surroundings",
        "Life away from the busy summer pace",
        "Options through our private portfolio",
      ],
      suitable:
        "Ideal for people who prefer a calm life close to nature and want to live at their own pace, away from the noise.",
      faqs: [
        {
          q: "Do you have an Ovacık property listed right now?",
          a: "Not on the website at the moment. Message us on WhatsApp with your requirements and we will share suitable options from our private portfolio.",
        },
        {
          q: "What should I tell you before looking at Ovacık?",
          a: "Your preferred plot size, number of bedrooms and intended use (summer home or year-round) is enough; we prepare the options accordingly.",
        },
      ],
    },
  },
  {
    slug: "sifne",
    name: "Şifne",
    tr: {
      h1: "Şifne'de Satılık Villa",
      metaTitle: "Şifne Satılık Villa ve Site İçi Konut",
      metaDescription:
        "Şifne'de satılık villa: Jardin Eden sitesinde deniz manzaralı, siteye özel plajlı ultra lüks villa. Belmont Gayrimenkul portföyü.",
      kicker: "Site Yaşamı",
      lead: "Sakin koylarıyla seçkin site ve villa yaşamı: Şifne.",
      paragraphs: [
        "Şifne, Çeşme Yarımadası'nın sakin koylarıyla ve kaplıcalarıyla da bilinen yerleşimlerinden. Seçkin siteleri, güvenlikli yaşamı ve denize yakınlığıyla site içi villa arayanların gözdesi.",
        "Portföyümüzde Şifne'nin Jardin Eden sitesinde, 915 m² arsa içinde 220 m² net alanlı 4+1 ultra lüks bir villa var; ayrıca 1+1 müştemilatı bulunuyor. Sign of the City Award ödüllü projede yer alan villa; deniz manzarası, özel havuz ve siteye özel plaj, tenis kortu ve spor salonu kullanımı sunuyor.",
      ],
      highlights: [
        "24 saat güvenlikli site yaşamı",
        "Siteye özel plaj, tenis kortu ve spor salonu",
        "Deniz manzaralı, geniş arsalı villalar",
        "Ödüllü proje ve müştemilatlı yapı",
      ],
      suitable:
        "Güvenlik, sosyal olanaklar ve denize yakın site yaşamını bir arada isteyen aileler ve uzun süre bölgede kalacak alıcılar için uygun.",
      faqs: [
        {
          q: "Şifne'deki villa hangi sitede?",
          a: "Portföyümüzdeki Şifne villası Jardin Eden sitesinde yer alıyor. Sitede 24 saat güvenlik, siteye özel plaj, tenis kortu ve spor salonu kullanımı bulunuyor.",
        },
        {
          q: "Şifne villasında müştemilat var mı?",
          a: "Evet. Villaya ek olarak 1+1 müştemilat bulunuyor; misafir ya da yardımcı alanı olarak kullanılabilir.",
        },
      ],
    },
    en: {
      enSlug: "sifne",
      h1: "Villas for Sale in Şifne",
      metaTitle: "Villa for Sale in Şifne, Jardin Eden",
      metaDescription:
        "Ultra-luxury sea-view villa for sale in Şifne's Jardin Eden community, with a private beach for residents. Belmont Real Estate portfolio.",
      kicker: "Community Living",
      lead: "Select communities and villa living around quiet bays: Şifne.",
      paragraphs: [
        "Şifne is a settlement on the Çeşme Peninsula known for its calm bays and its thermal springs. With its select communities, secure living and closeness to the sea, it is a favourite for buyers who want a villa inside a community.",
        "Our portfolio includes a 4+1 ultra-luxury villa in Şifne's Jardin Eden community, with 220 m² net on a 915 m² plot and a separate 1+1 annex. The villa belongs to an award-winning project (Sign of the City Award) and offers sea views, a private pool, and use of the community's private beach, tennis court and gym.",
      ],
      highlights: [
        "24-hour gated community living",
        "Private beach, tennis court and gym for residents",
        "Sea-view villas on large plots",
        "An award-winning project with an annex",
      ],
      suitable:
        "A good match for families who want security, amenities and community living close to the sea, and for buyers planning to spend long periods here.",
      faqs: [
        {
          q: "Which community is the Şifne villa in?",
          a: "The Şifne villa in our portfolio is in the Jardin Eden community, which offers 24-hour security and residents' use of a private beach, tennis court and gym.",
        },
        {
          q: "Does the Şifne villa have an annex?",
          a: "Yes. In addition to the main villa there is a 1+1 annex that can be used for guests or staff.",
        },
      ],
    },
  },
  {
    slug: "dalyan",
    name: "Dalyan",
    tr: {
      h1: "Dalyan'da Satılık Villa",
      metaTitle: "Dalyan Satılık Villa ve Deniz Manzaralı Konut",
      metaDescription:
        "Çeşme Dalyan'da satılık müstakil, full deniz manzaralı ve özel havuzlu villalar. Geniş arsalı lüks konutlar için Belmont Gayrimenkul portföyü.",
      kicker: "Deniz Manzarası ve Mahremiyet",
      lead: "Geniş arsalı, deniz manzaralı müstakil villalarıyla Çeşme'nin seçkin köşesi: Dalyan.",
      paragraphs: [
        "Dalyan, Çeşme'de deniz manzarasını müstakil yaşamla buluşturan bölgelerden biri. Villalar çoğunlukla geniş parsellerde yükselir; bahçe, havuz ve teras yaşamın merkezindedir.",
        "Portföyümüzdeki Dalyan mülkleri bu karakteri yansıtıyor: 600 ile 790 m² arasında arsalara kurulu, full deniz manzaralı veya özel havuzlu müstakil villalar. Yerden ısıtma, merkezi klima ve akıllı ev sistemleri bu yapılarda sıkça görülen donanımlardır.",
      ],
      highlights: [
        "Full deniz manzaralı villalar",
        "Geniş arsalı, müstakil yapılar",
        "Özel havuz ve teraslı yaşam alanları",
        "Yerden ısıtma ve akıllı ev donanımı",
      ],
      suitable:
        "Deniz manzarasını, geniş bir bahçeyi ve mahremiyeti bir arada isteyen aileler ve yıl boyu yaşayacak alıcılar için uygun.",
      faqs: [
        { q: "Dalyan'da hangi tür konutlar var?", a: "Portföyümüzde Dalyan'da müstakil, full deniz manzaralı ve özel havuzlu villa seçenekleri bulunuyor. Aradığınız özellikleri WhatsApp'tan iletirseniz uygun seçenekleri birlikte değerlendirebiliriz." },
        { q: "Dalyan'da gizli portföy seçenekleri var mı?", a: "Evet. Herkese açık yayınlamadığımız bazı Dalyan mülkleri de var; bunları birebir görüşmede paylaşıyoruz." },
      ],
    },
    en: {
      enSlug: "dalyan",
      h1: "Villas for Sale in Dalyan",
      metaTitle: "Sea-View Villas for Sale in Dalyan",
      metaDescription:
        "Detached sea-view villas with private pools for sale in Dalyan, Çeşme. Luxury homes on large plots from the Belmont Real Estate portfolio.",
      kicker: "Sea Views and Privacy",
      lead: "A distinguished corner of Çeşme with detached sea-view villas on large plots: Dalyan.",
      paragraphs: [
        "Dalyan is one of the areas in Çeşme that pairs sea views with detached living. Villas mostly stand on large plots, with the garden, pool and terrace at the heart of daily life.",
        "Our Dalyan properties reflect this character: detached villas on plots of roughly 600 to 790 m², with full sea views or private pools. Underfloor heating, central air conditioning and smart-home systems are common features.",
      ],
      highlights: [
        "Villas with full sea views",
        "Detached homes on large plots",
        "Private pools and terraced living areas",
        "Underfloor heating and smart-home features",
      ],
      suitable:
        "A good match for families who want sea views, a large garden and privacy, and for buyers planning to live here year-round.",
      faqs: [
        { q: "What kinds of homes are available in Dalyan?", a: "Our portfolio includes detached, full sea-view and private-pool villas in Dalyan. Send us what you are looking for on WhatsApp and we can go through suitable options together." },
        { q: "Are there private portfolio options in Dalyan?", a: "Yes. Some Dalyan properties are not advertised publicly and are shared in a one-to-one conversation." },
      ],
    },
  },
  {
    slug: "fenerburnu",
    name: "Fenerburnu",
    tr: {
      h1: "Fenerburnu'nda Satılık Villa",
      metaTitle: "Fenerburnu Satılık Villa ve Deniz Manzaralı Konut",
      metaDescription:
        "Çeşme Fenerburnu'nda satılık full deniz manzaralı villalar: plaja yakın, geniş arsalı konutlar. Belmont Gayrimenkul portföyü.",
      kicker: "Deniz ve Manzara",
      lead: "Plaja yakın konumu ve full deniz manzaralı villalarıyla: Fenerburnu.",
      paragraphs: [
        "Fenerburnu, Çeşme'de denize yakınlığı ve kesintisiz deniz manzarasıyla öne çıkan bir bölge. Villalar geniş arsalarda yükselir ve manzara evin her katına yayılır.",
        "Portföyümüzde Fenerburnu'nda 600 m² civarı arsalarda, full deniz manzaralı villalar yer alıyor: plaja yaklaşık yüz metre mesafede eşyalı ve anahtar teslim bir 4+1 ile altı odalı geniş bir 6+1 villa. Havuz, hamam ve akıllı ev gibi donanımlar bu yapılarda bulunuyor.",
      ],
      highlights: [
        "Full deniz manzaralı villalar",
        "Plaja yakın konum",
        "600 m² civarı geniş arsalar",
        "Havuz, hamam ve akıllı ev donanımı",
      ],
      suitable:
        "Denize yakın, manzaralı ve geniş bir yaşam alanı arayan aileler ve misafir ağırlamayı seven alıcılar için uygun.",
      faqs: [
        { q: "Fenerburnu'ndaki villalar denize ne kadar yakın?", a: "Portföyümüzdeki villalardan biri plaja yaklaşık yüz metre mesafededir; diğeri de full deniz manzaralıdır. Ayrıntıları ilan sayfalarında bulabilirsiniz." },
        { q: "Eşyalı villa var mı?", a: "Evet. Fenerburnu'ndaki 4+1 villa eşyalı ve anahtar teslim olarak satılıktır." },
      ],
    },
    en: {
      enSlug: "fenerburnu",
      h1: "Villas for Sale in Fenerburnu",
      metaTitle: "Sea-View Villas for Sale in Fenerburnu",
      metaDescription:
        "Full sea-view villas for sale in Fenerburnu, Çeşme: homes on large plots close to the beach. Belmont Real Estate portfolio.",
      kicker: "Sea and Views",
      lead: "Close to the beach, with full sea-view villas: Fenerburnu.",
      paragraphs: [
        "Fenerburnu is an area of Çeşme known for its closeness to the sea and uninterrupted views. Villas stand on large plots and the view reaches every floor of the house.",
        "Our portfolio includes full sea-view villas on plots of around 600 m² in Fenerburnu: a furnished, turnkey 4+1 about a hundred metres from the beach and a spacious six-bedroom 6+1. Features such as a pool, hammam and smart-home system are found in these homes.",
      ],
      highlights: [
        "Villas with full sea views",
        "Close to the beach",
        "Large plots of around 600 m²",
        "Pool, hammam and smart-home features",
      ],
      suitable:
        "A good match for families who want a sea-view home close to the water with generous space, and for buyers who like to host.",
      faqs: [
        { q: "How close are the Fenerburnu villas to the sea?", a: "One villa in our portfolio is about a hundred metres from the beach and the other has full sea views. Details are on the listing pages." },
        { q: "Is there a furnished villa?", a: "Yes. The 4+1 villa in Fenerburnu is sold furnished and turnkey." },
      ],
    },
  },
];

export function findRegion(slug: string): Region | undefined {
  return REGIONS.find((r) => r.slug === slug);
}

export function findRegionByEnSlug(slug: string): Region | undefined {
  return REGIONS.find((r) => r.en.enSlug === slug);
}

/** İlanın bölgesi (district başlangıcına göre); "Çeşme Yarımadası" gibi genel adlar bölge sayfasına sahip değildir. */
export function regionOfListing(l: BelmontListing): Region | undefined {
  return REGIONS.find((r) => l.district.startsWith(r.name));
}

export function listingsOfRegion(region: Region, list: readonly BelmontListing[] = LISTINGS): BelmontListing[] {
  return list.filter((l) => (region.match ? l.district.includes(region.match) : l.district.startsWith(region.name)));
}
