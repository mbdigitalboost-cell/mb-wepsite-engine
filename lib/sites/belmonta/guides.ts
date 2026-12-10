/* [belmonta] Rehber yazıları (TR + EN). Özgün, genel bilgilendirme metinleridir;
   hukuki ya da mali tavsiye değildir. Fiyat, oran ve getiri vaadi içermez
   (resmî oranlar sık değiştiği için "güncel oranı tapu müdürlüğünden/uzmanından
   doğrulayın" denir). */

export interface GuideSection {
  h: string;
  p: readonly string[];
  list?: readonly string[];
}

export interface Guide {
  slug: string;
  lang: "tr" | "en";
  title: string;
  metaTitle: string;
  metaDescription: string;
  lead: string;
  readingMinutes: number;
  /** ISO — yayın tarihi (yapısal veri). */
  published: string;
  sections: readonly GuideSection[];
  faqs: readonly { q: string; a: string }[];
  /** Karşı dilin yazısı (hreflang). */
  alternateSlug?: string;
}

export const GUIDES_TR: readonly Guide[] = [
  {
    slug: "cesme-de-villa-alirken-nelere-bakilir",
    lang: "tr",
    title: "Çeşme'de Villa Alırken Nelere Bakılır?",
    metaTitle: "Çeşme'de Villa Alırken Nelere Bakılır? Kontrol Listesi",
    metaDescription:
      "Çeşme'de villa alırken konum, imar, tapu, iskân, havuz ve ısıtma gibi hangi başlıklara bakmalı? Belmont Gayrimenkul'den pratik kontrol listesi.",
    lead: "Çeşme'de villa almak heyecan verici; ama kararı güzel bir fotoğraf değil, doğru kontrol listesi vermeli. Gezmeye başlamadan önce ve her mülkte tek tek bakmanız gereken başlıkları topladık.",
    readingMinutes: 5,
    published: "2026-12-10",
    sections: [
      {
        h: "1. Önce kullanım amacınızı netleştirin",
        p: [
          "Villayı yalnızca yaz aylarında mı kullanacaksınız, yoksa yıl boyu mu? Cevap; ısıtma sistemi, yalıtım, bölgenin kış hayatı ve ulaşım ihtiyacını doğrudan belirler. Dört mevsim kullanım düşünüyorsanız yerden ısıtma, klima altyapısı ve yalıtım kalitesi öne çıkar.",
          "Kiraya verme ya da ticari kullanım düşünüyorsanız, bunu mülk aramaya başlarken söyleyin. Her konutun ya da parselin bu tür bir kullanıma uygun olmadığını ilk görüşmede netleştirmek zaman kazandırır.",
        ],
      },
      {
        h: "2. Bölgeyi tanıyın",
        p: [
          "Çeşme Yarımadası tek tip değil. Mamurbaba geniş arsalı ve müstakil yaşamla, Alaçatı taş doku ve çarşı hayatıyla, Paşalimanı kumsala yakınlıkla, Çiftlikköy deniz manzarası ve marinayla, Şifne ise site yaşamıyla öne çıkıyor. Aynı bütçe ve ihtiyaçla farklı bölgelerde çok farklı yaşamlar kurulur.",
          "Bölgeyi mümkünse yaz sezonunda ve sezon dışında olmak üzere iki ayrı zamanda ziyaret edin. Yaz trafiği, kış sakinliği ve sosyal hayat arasındaki fark karar verirken önemlidir.",
        ],
      },
      {
        h: "3. Hukuki durumu kontrol ettirin",
        p: [
          "Güzel bir villa; imar durumu, tapu cinsi ve yapı belgeleri temiz değilse sorunlu olabilir. Bunlar için mutlaka kendi avukatınızdan ya da güvendiğiniz bir uzmandan görüş alın. Genel olarak şunlara bakılır:",
        ],
        list: [
          "Tapu kaydı: kimin adına, hangi niteliğe sahip, üzerinde ipotek, haciz ya da şerh var mı?",
          "İmar durumu ve yapı ruhsatı: yapı ruhsata uygun mu, kaçak ya da ruhsatsız bölüm var mı?",
          "İskân (yapı kullanma izin belgesi): konutun kullanıma uygun olduğunu gösterir.",
          "Müstakil tapu mu, hisseli ya da kat irtifaklı mı? Hisseli tapularda diğer paydaşlarla ilişki ayrıca değerlendirilmelidir.",
          "Site içindeyse yönetim planı, aidat ve ortak alan kuralları.",
        ],
      },
      {
        h: "4. Yapının kalitesini yerinde inceleyin",
        p: [
          "Fotoğraflar mülkün en iyi anını gösterir; işçilik ise detaylarda saklıdır. Yerinde bakarken şu başlıklara dikkat edin:",
        ],
        list: [
          "Cephe, çatı ve teras yalıtımı; nem ya da su sızıntısı izi.",
          "Isıtma ve soğutma sistemi: yerden ısıtma, VRF veya kanal tipi klima, ısı pompası gibi sistemlerin türü ve bakım durumu.",
          "Doğrama, cam ve panjur kalitesi; kullanılan markalar ve belgeleri.",
          "Elektrik, su arıtma ve varsa artezyen/jeneratör gibi altyapı.",
          "Akıllı ev sistemi kurulu ve çalışıyor mu, kullanım kılavuzu devrediliyor mu?",
        ],
      },
      {
        h: "5. Havuz ve bahçeyi unutmayın",
        p: [
          "Havuzun boyutu kadar sistemi de önemlidir: klorlu mu, tuz ya da ozon sistemli mi, ısıtmalı mı, filtre ve pompa durumu nasıl? Bahçede sulama altyapısı, peyzaj bakımı ve aydınlatma yıllık bakım yükünü belirler.",
          "Sezon dışında mülkü kimin kontrol edeceğini de baştan düşünün: bahçıvan, havuz bakımı ve güvenlik hizmetleri bütçeye ve zamana etki eder.",
        ],
      },
      {
        h: "6. Manzara, yön ve gizliliği gün içinde görün",
        p: [
          "Deniz manzarası, gün batımı ve komşu yapıların görüş açısı günün farklı saatlerinde değişir. Mümkünse yer gösterimini öğleden sonra ve akşama yakın yapın; terasa çıkıp çevreyi kendi gözünüzle değerlendirin.",
        ],
      },
      {
        h: "7. Danışmanınızdan neler istemelisiniz?",
        p: [
          "İyi bir gayrimenkul danışmanı, mülkün artılarını olduğu kadar eksilerini de açıkça konuşur. Danışmanınızdan mülkün belgelerini, varsa önceki satış girişimlerini ve çevredeki benzer mülkleri karşılaştırmalı görmeyi isteyin. Belmont Gayrimenkul olarak her mülk için portföy numarası veriyor, belgeleri ve ayrıntıları birebir görüşmede şeffaf biçimde paylaşıyoruz.",
        ],
      },
    ],
    faqs: [
      {
        q: "Çeşme'de villa alırken ilk bakılacak şey nedir?",
        a: "Kullanım amacınız ve hukuki durum. Mülk yazlık mı yıl boyu mu kullanılacak, tapu ve imar durumu temiz mi? Bu ikisi netleşmeden manzara, havuz ya da iç tasarım gibi başlıklar ikinci planda kalmalı.",
      },
      {
        q: "Villa alırken avukat tutmak gerekir mi?",
        a: "Zorunlu değildir ancak tapu, imar ve yapı belgelerini bağımsız bir hukukçuya kontrol ettirmek yaygın ve akıllıca bir uygulamadır. Bu rehber genel bilgilendirme içindir; hukuki tavsiye yerine geçmez.",
      },
      {
        q: "Çeşme'de villa ne zaman gezilmeli?",
        a: "Mümkünse hem yaz sezonunda hem sezon dışında. Böylece trafik, sosyal hayat, ısıtma ihtiyacı ve çevrenin kış halini de görmüş olursunuz.",
      },
    ],
  },
  {
    slug: "cesme-bolgeleri-hangi-bolge-size-uygun",
    lang: "tr",
    title: "Çeşme'de Hangi Bölge Size Uygun? Mamurbaba, Alaçatı, Paşalimanı ve Diğerleri",
    metaTitle: "Çeşme'de Hangi Bölge Size Uygun? Bölge Karşılaştırması",
    metaDescription:
      "Mamurbaba, Alaçatı, Boyalık, Paşalimanı, Çiftlikköy, Ovacık ve Şifne arasındaki farklar: hangi bölge hangi yaşam tarzına uygun? Kısa karşılaştırma rehberi.",
    lead: "Çeşme Yarımadası'nda yedi popüler yerleşimi yaşam tarzına göre karşılaştırdık. Amacımız size 'en iyi' bölgeyi söylemek değil; sizin için en uygun olanı bulmanıza yardımcı olmak.",
    readingMinutes: 4,
    published: "2026-12-10",
    sections: [
      {
        h: "Geniş arsa ve gizlilik arıyorsanız: Mamurbaba",
        p: [
          "Zeytinlikler arasında, genellikle 800 m² ve üzeri arsalara kurulu müstakil villalar. Bahçe, havuz ve mahremiyet ön planda. Kalabalıktan uzak ama Çeşme ve Ilıca yönüne ulaşım kolay.",
        ],
      },
      {
        h: "Taş doku ve çarşı hayatı istiyorsanız: Alaçatı",
        p: [
          "Taş mimari, butik oteller ve restoranlar. Köyiçi'nde çarşıya yürüme mesafesi en çok aranan özellik; Hacımemiş ve Göbene ise daha geniş arsalı seçenekler sunar. Port Alaçatı'da marina manzaralı, güvenlikli site yaşamı var.",
        ],
      },
      {
        h: "Sakinlik arıyorsanız: Boyalık ve Ovacık",
        p: [
          "Boyalık berrak koya yakın, sakin ve prestijli bir yaşam sunuyor. Ovacık ise köy dokusunu koruyan, sessiz bir yerleşim. İkisinde de seçenekler çoğunlukla vitrine çıkmadan, gizli portföy üzerinden değerlendirilir.",
        ],
      },
      {
        h: "Deniz ve plaj hayatı için: Paşalimanı",
        p: [
          "Kumsala yürüme mesafesi, deniz ve gün batımı manzarası, çok katlı geniş aile villaları. Denizle iç içe yaz rutini isteyenler için.",
        ],
      },
      {
        h: "Manzara ve marina için: Çiftlikköy",
        p: [
          "Yamaçlara yayılan, deniz manzaralı modern villalar ve marinaya kısa mesafe. Akıllı ev gibi güncel donanımlı yapılar bu bölgede sık görülür.",
        ],
      },
      {
        h: "Site yaşamı ve güvenlik için: Şifne",
        p: [
          "Sakin koylar, kaplıcalar ve güvenlikli siteler. Jardin Eden gibi projelerde siteye özel plaj, tenis kortu ve spor salonu gibi sosyal olanaklar bir arada.",
        ],
      },
      {
        h: "Karar verirken kendinize sorun",
        p: ["Aşağıdaki sorular, bölge seçimini kolaylaştırır:"],
        list: [
          "Villayı yılın kaç ayında kullanacağım?",
          "Çarşıya yürümek mi, bahçemde yalnız olmak mı daha önemli?",
          "Deniz manzarası mı, plaja yürüme mesafesi mi öncelikli?",
          "Güvenlikli site mi, müstakil arsa mı tercih ediyorum?",
        ],
      },
    ],
    faqs: [
      {
        q: "Çeşme'nin en prestijli bölgesi hangisi?",
        a: "Prestij kişiye ve beklentiye göre değişir. Alaçatı çarşı ve taş doku ile en bilinen yer; Mamurbaba geniş arsa ve gizlilik, Şifne ise site yaşamı sunar. Bu yüzden önce yaşam tarzınızı belirlemenizi öneririz.",
      },
      {
        q: "Hangi bölgede deniz manzaralı villa bulunur?",
        a: "Paşalimanı, Çiftlikköy, Şifne ve Dalyan'da deniz manzaralı villalar bulunuyor. Her mülkün manzarası farklı olduğundan yer gösteriminde gün içinde görmenizi öneririz.",
      },
    ],
  },
  {
    slug: "cesme-de-villa-satin-alma-adimlari",
    lang: "tr",
    title: "Çeşme'de Villa Satın Alma Süreci: Adım Adım",
    metaTitle: "Çeşme'de Villa Satın Alma Süreci Adım Adım",
    metaDescription:
      "Çeşme'de villa satın alma süreci: ihtiyaç belirleme, ön görüşme, yer gösterimi, belge kontrolü, pazarlık, tapu devri ve DASK. Adım adım rehber.",
    lead: "İlk görüşmeden anahtar teslimine kadar süreç aslında düzenli adımlardan oluşur. Genel akışı, her adımda neye dikkat edeceğinizle birlikte özetledik.",
    readingMinutes: 4,
    published: "2026-12-10",
    sections: [
      {
        h: "1. İhtiyaçların netleşmesi",
        p: [
          "Bölge, oda sayısı, arsa büyüklüğü, manzara, kullanım amacı ve zamanlama birlikte konuşulur. Bu aşamada fiyat değil, ihtiyaçlar konuşulur; doğru liste ne kadar net olursa arama o kadar kısalır.",
        ],
      },
      {
        h: "2. Portföy sunumu ve yer gösterimi",
        p: [
          "Uygun mülkler seçilir ve yerinde gezilir. Belmont'ta her mülkün bir portföy numarası var (ör. BLM-011); bu numarayla ilan hakkında bilgi alabilir, daha sonra da aynı numarayla tekrar ulaşabilirsiniz. Fiyatlar herkese açık yayınlanmaz, birebir görüşmede paylaşılır.",
        ],
      },
      {
        h: "3. Belge ve hukuki kontrol",
        p: [
          "Beğendiğiniz mülkün tapu kaydı, imar durumu, yapı ruhsatı ve iskân belgesi kontrol edilir. Bu adımı kendi avukatınızla ya da güvendiğiniz bir uzmanla yürütmenizi öneririz.",
        ],
      },
      {
        h: "4. Teklif ve uzlaşma",
        p: [
          "Taraflar fiyat ve ödeme planında uzlaşır. Ön protokol ya da satış vaadi gibi yazılı bir belgeyle şartlar netleştirilir; bu belgenin içeriği için hukuki görüş almak faydalıdır.",
        ],
      },
      {
        h: "5. Ekspertiz, DASK ve tapu devri",
        p: [
          "Krediyle alınacaksa banka ekspertiz sürecini yürütür. Zorunlu deprem sigortası (DASK) yaptırılır. Tapu devri tapu müdürlüğünde taraflar ya da vekilleri huzurunda yapılır; harç ve masrafların kim tarafından karşılanacağı güncel mevzuata göre belirlenir, güncel oranları tapu müdürlüğünden ya da uzmanınızdan doğrulayın.",
        ],
      },
      {
        h: "6. Teslim ve satış sonrası",
        p: [
          "Tapu devrinden sonra abonelikler (elektrik, su, internet) devralınır, anahtar ve varsa garanti ve kullanım belgeleri teslim edilir. Havuz, ısıtma ve akıllı ev sistemlerinin kullanımını mal sahibinden öğrenmek için teslim anını iyi kullanın.",
        ],
      },
    ],
    faqs: [
      {
        q: "Çeşme'de villa satın alma süreci ne kadar sürer?",
        a: "Süre; belge durumuna, finansmana ve tarafların hazırlığına göre değişir. Peşin alımlarda ve belgeleri hazır mülklerde süreç kısalır, kredi ve eksik belge süreci uzatabilir.",
      },
      {
        q: "Yabancı uyruklu biri Çeşme'de villa alabilir mi?",
        a: "Yabancı uyruklu kişiler Türkiye'de belirli şartlar ve izinlerle taşınmaz edinebilir; mülkün konumuna göre ek kontroller gerekebilir. Bu konuda güncel mevzuat için bir hukukçuya danışmanızı öneririz; satın alma sürecini biz de sizinle birlikte yürütürüz.",
      },
      {
        q: "Tapu devrinde neler gerekir?",
        a: "Genellikle kimlik belgeleri, DASK poliçesi ve taraflar ya da vekilleri gerekir. Eksiksiz liste için tapu müdürlüğü ya da uzmanınız en güncel bilgiyi verir.",
      },
    ],
  },
];

export const GUIDES_EN: readonly Guide[] = [
  {
    slug: "buying-a-villa-in-cesme",
    lang: "en",
    alternateSlug: "cesme-de-villa-satin-alma-adimlari",
    title: "Buying a Villa in Çeşme: A Practical Guide for International Buyers",
    metaTitle: "Buying a Villa in Çeşme: A Practical Guide",
    metaDescription:
      "How buying a villa in Çeşme works: choosing an area, viewings, document checks, offers, title deed transfer and earthquake insurance. A practical overview.",
    lead: "From the first conversation to the keys, buying a villa in Çeşme follows a clear sequence. This overview explains the steps and what to watch for at each one.",
    readingMinutes: 4,
    published: "2026-12-10",
    sections: [
      {
        h: "1. Define what you need",
        p: [
          "Area, number of bedrooms, plot size, views, intended use and timing are discussed together. A clear brief shortens the search considerably. Tell us whether the villa will be a summer home or lived in year-round, because it affects heating, insulation and location.",
        ],
      },
      {
        h: "2. Viewings",
        p: [
          "We shortlist suitable properties and arrange viewings. Every property in our portfolio has a reference number (for example BLM-011) that you can quote at any time. Prices are not published openly; we share them in a one-to-one conversation.",
        ],
      },
      {
        h: "3. Check the documents",
        p: [
          "Before you commit, the title deed record, zoning status, building permit and occupancy certificate should be verified. We recommend doing this with an independent lawyer you trust. Important points include:",
        ],
        list: [
          "Whose name the title deed is in and whether there are mortgages, liens or annotations.",
          "Whether the building matches its permit and has an occupancy certificate.",
          "Whether the title is for a detached property or shared, and whether it sits in a community with a management plan.",
          "For foreign buyers: whether any additional permission or checks apply to the specific location.",
        ],
      },
      {
        h: "4. Offer and agreement",
        p: [
          "Both sides agree on the price and payment plan, and the terms are confirmed in writing. It is worth having a legal professional review any preliminary agreement.",
        ],
      },
      {
        h: "5. Valuation, earthquake insurance and title transfer",
        p: [
          "If a mortgage is used, the bank arranges a valuation. Compulsory earthquake insurance (DASK) is taken out. The title deed transfer takes place at the land registry office in the presence of the parties or their representatives. Fees and who pays them depend on current regulations; please confirm the latest rules with the land registry or your adviser.",
        ],
      },
      {
        h: "6. After the purchase",
        p: [
          "Utilities (electricity, water, internet) are transferred, and keys, warranty and user documents are handed over. Use the handover to learn how the pool, heating and smart-home systems work from the previous owner.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can foreigners buy a villa in Çeşme?",
        a: "Foreign nationals can acquire property in Türkiye under certain conditions and permissions, and additional checks may apply depending on the location. Please confirm current rules with a lawyer; we also guide you through the process.",
      },
      {
        q: "How long does buying a villa take?",
        a: "It depends on documents, financing and both parties' readiness. Cash purchases with complete paperwork are usually faster; mortgages and missing documents can extend the timeline.",
      },
      {
        q: "Do you publish prices?",
        a: "No. For privacy reasons we share prices only in a one-to-one conversation, via WhatsApp or in person.",
      },
    ],
  },
  {
    slug: "cesme-areas-compared",
    lang: "en",
    alternateSlug: "cesme-bolgeleri-hangi-bolge-size-uygun",
    title: "Which Area of Çeşme Suits You? Mamurbaba, Alaçatı, Paşalimanı and More",
    metaTitle: "Çeşme Areas Compared: Which Neighbourhood Suits You?",
    metaDescription:
      "Mamurbaba, Alaçatı, Boyalık, Paşalimanı, Çiftlikköy, Ovacık and Şifne compared by lifestyle: large plots, old town, beach, marina or community living.",
    lead: "We compared seven popular settlements on the Çeşme Peninsula by lifestyle. The goal is not to name a 'best' area but to help you find the one that fits you.",
    readingMinutes: 3,
    published: "2026-12-10",
    sections: [
      {
        h: "Large plots and privacy: Mamurbaba",
        p: [
          "Detached villas, usually on plots of 800 m² or more, among olive groves. The garden, pool and privacy come first, with easy access towards Çeşme and Ilıca.",
        ],
      },
      {
        h: "Stone houses and old-town life: Alaçatı",
        p: [
          "Stone architecture, boutique hotels and restaurants. Walking distance to the old town in Köyiçi is the most requested feature; Hacımemiş and Göbene offer larger plots, and Port Alaçatı offers marina views in a gated community.",
        ],
      },
      {
        h: "Calm: Boyalık and Ovacık",
        p: [
          "Boyalık offers a peaceful, prestigious life close to a clear bay; Ovacık is a quiet settlement that has kept its village character. Options in both are usually handled through our private portfolio.",
        ],
      },
      {
        h: "Beach life: Paşalimanı",
        p: ["Walking distance to the sand, sea and sunset views, and large multi-storey family villas."],
      },
      {
        h: "Views and marina: Çiftlikköy",
        p: ["Modern sea-view villas on the hillside and a short distance to the marina, often with smart-home equipment."],
      },
      {
        h: "Community living and security: Şifne",
        p: [
          "Calm bays, thermal springs and gated communities. Projects such as Jardin Eden bring a private beach, tennis court and gym together.",
        ],
      },
      {
        h: "Questions to ask yourself",
        p: ["These questions make choosing an area easier:"],
        list: [
          "How many months a year will I use the villa?",
          "Is walking to the old town or privacy in my own garden more important?",
          "Do I prioritise sea views or a short walk to the beach?",
          "Do I prefer a gated community or a detached plot?",
        ],
      },
    ],
    faqs: [
      {
        q: "Which is the most prestigious area of Çeşme?",
        a: "Prestige depends on your expectations. Alaçatı is the best-known for its old town and stone architecture, Mamurbaba for large plots and privacy, and Şifne for community living. We suggest defining your lifestyle first.",
      },
      {
        q: "Where can I find sea-view villas?",
        a: "Sea-view villas are found in Paşalimanı, Çiftlikköy, Şifne and Dalyan. Views differ property by property, so we recommend seeing them at different times of day.",
      },
    ],
  },
];

export function findGuide(slug: string, lang: "tr" | "en"): Guide | undefined {
  return (lang === "tr" ? GUIDES_TR : GUIDES_EN).find((g) => g.slug === slug);
}
