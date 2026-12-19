/* [kibrisfile] Hizmetler. Her hizmetin kendi sayfası var (/hizmet/<slug>) ve fiyat
   hesaplayıcısında bir satırı (pricing.ts, aynı slug). Metinler müşterinin anlattığı
   işten yazıldı (2026-12-19); malzeme/garanti ayrıntıları bilgi formundan gelince eklenecek. */

export type ServiceGroup = "insan" | "ev";

export interface Service {
  slug: string;
  group: ServiceGroup;
  /** Kısa ad (menü, hesaplayıcı). */
  name: string;
  /** Sayfa başlığı (H1) — aranan ifadeyi taşır. */
  title: string;
  summary: string;
  /** Nerelerde uygulanır. */
  places: string[];
  body: string[];
  /** Arama sonucu açıklaması. */
  metaDescription: string;
}

export const SERVICES: readonly Service[] = [
  {
    slug: "merdiven-boslugu-filesi",
    group: "insan",
    name: "Merdiven boşluğu filesi",
    title: "Merdiven boşluğu güvenlik filesi",
    summary: "Kat aralarındaki merdiven boşluklarını kapatır; düşmeleri ve aşağıya eşya düşmesini önler.",
    places: ["Apartman ve site merdivenleri", "Okul ve yurtlar", "Kamu binaları", "Şantiyede yapım aşamasındaki merdivenler"],
    body: [
      "Merdiven boşluğu, binalarda en sık gözden kaçan düşme noktasıdır. Özellikle çocukların korkuluk aralarından ya da tırabzan üstünden sarktığı binalarda, kat aralarına gerilen file boşluğu kapatır ve olası bir düşmeyi bir kat yükseklikte durdurur.",
      "File, merdivenin geometrisine göre yerinde ölçülür; kenar halatıyla gerilir ve duvara ya da korkuluk taşıyıcılarına sabitlenir. Işığı ve havayı kesmez, binanın görünümünü bozmaz.",
    ],
    metaDescription: "KKTC'de merdiven boşluğu güvenlik filesi: apartman, okul ve kamu binalarında kat arası düşmeleri önleyen file. Ücretsiz ölçü, m² fiyatı hesaplayın.",
  },
  {
    slug: "galeri-boslugu-filesi",
    group: "insan",
    name: "Galeri ve kapalı alan filesi",
    title: "Galeri boşluğu ve kapalı alan güvenlik filesi",
    summary: "Atrium, galeri boşluğu ve iç avlularda insan güvenliği için yatay ya da dikey file.",
    places: ["Hastaneler", "Devlet daireleri", "Alışveriş merkezleri", "Otel ve ofis atriumları"],
    body: [
      "Hastanelerde ve kamu binalarında galeri boşlukları hem kaza hem de istenmeyen olaylar için risk taşır. Boşluğu yatay olarak geçen ya da korkuluk hizasında dikey yükselen file, alanın ferahlığını korurken düşmeyi engeller.",
      "Büyük açıklıklarda file, kenar halatı ve ara taşıyıcılarla bölümlenerek gerilir. Uygulama, binanın çalışma düzenini aksatmayacak saatlerde planlanır.",
    ],
    metaDescription: "Hastane, devlet dairesi ve AVM galeri boşlukları için güvenlik filesi. KKTC genelinde keşif, ölçü ve montaj. m² fiyatını hemen hesaplayın.",
  },
  {
    slug: "insaat-guvenlik-filesi",
    group: "insan",
    name: "İnşaat güvenlik filesi",
    title: "İnşaat düşme önleyici güvenlik filesi",
    summary: "Şantiyede kat kenarlarında, döşeme boşluklarında ve asansör kuyularında düşmeyi önler.",
    places: ["Kat kenarları", "Döşeme ve şaft boşlukları", "Asansör kuyuları", "Merdiven boşlukları (kaba inşaat)"],
    body: [
      "İnşaat sürecinde açık kalan kat kenarları ve döşeme boşlukları, işçiler için en büyük düşme riskidir. Güvenlik filesi bu boşlukları iş bitene kadar kapalı tutar.",
      "Müteahhit firmalarla iş programına göre çalışıyoruz: file, kaba inşaat ilerledikçe kat kat taşınabilir ve iş bittiğinde sökülür.",
    ],
    metaDescription: "KKTC'de inşaat güvenlik filesi: kat kenarı, döşeme boşluğu ve asansör kuyusunda düşmeyi önleyen file. Müteahhitlere m² bazlı teklif.",
  },
  {
    slug: "balkon-filesi",
    group: "ev",
    name: "Balkon çocuk güvenlik filesi",
    title: "Balkon güvenlik filesi (çocuk güvenliği)",
    summary: "Balkonu tavandan korkuluğa kapatır; çocukların tırmanıp sarkmasını önler.",
    places: ["Apartman balkonları", "Teraslar", "Çatı katları"],
    body: [
      "Küçük çocuklar sandalye ya da saksı yardımıyla korkuluğa çok çabuk tırmanır. Tavandan korkuluğa kadar gerilen file, balkonun manzarasını ve hava akışını korurken bu riski ortadan kaldırır.",
      "Kiracıysanız uygulamanın duvara verdiği iz çok küçüktür; file ileride sökülebilir.",
    ],
    metaDescription: "Lefkoşa, Girne, Gazimağusa ve tüm KKTC'de balkon çocuk güvenlik filesi. Manzarayı kapatmayan file, ücretsiz ölçü. m² fiyatını hesaplayın.",
  },
  {
    slug: "pencere-filesi",
    group: "ev",
    name: "Pencere filesi",
    title: "Pencere güvenlik filesi",
    summary: "Açılan pencerelerde çocuk ve evcil hayvan için dışarıdan görünmeyen koruma.",
    places: ["Çocuk odaları", "Yüksek kat pencereleri", "Çatı pencereleri"],
    body: [
      "Pencere filesi, pencereyi açık bırakmanız gereken sıcak günlerde de çocuğunuzun ve evcil hayvanınızın güvenliğini sağlar. İnce ve şeffaf file dışarıdan neredeyse görünmez.",
    ],
    metaDescription: "KKTC'de pencere güvenlik filesi: çocuk ve kedi için açılan pencerelerde görünmez koruma. Ölçü, montaj ve m² fiyat hesaplama.",
  },
  {
    slug: "kedi-filesi",
    group: "ev",
    name: "Kedi filesi",
    title: "Kedi güvenlik filesi (balkon ve pencere)",
    summary: "Kedilerin balkondan düşmesini ve kaçmasını önleyen, tırmanmaya dayanıklı file.",
    places: ["Balkonlar", "Pencereler", "Bahçe ve teras çitleri"],
    body: [
      "Kediler yükseklikten düşmeye sanıldığı kadar dayanıklı değildir; kuş peşinde bir anlık atlama yeterlidir. Kedi filesi balkonu tamamen kapatır, kedinize güvenli bir açık alan bırakır.",
      "Tırnak ve diş darbesine dayanıklı, göz aralığı kedinin başını geçiremeyeceği ölçüde file kullanılır.",
    ],
    metaDescription: "KKTC'de kedi filesi: balkon ve pencerede kedi düşmesini ve kaçmasını önleyen dayanıklı file. Ücretsiz ölçü, m² fiyatı hesaplayın.",
  },
  {
    slug: "guvercin-filesi",
    group: "ev",
    name: "Güvercin filesi",
    title: "Güvercin ve kuş önleme filesi",
    summary: "Güvercinlerin balkona, çatı arasına ve cepheye girmesini kalıcı olarak engeller.",
    places: ["Balkonlar", "Çatı araları ve saçaklar", "Klima ve havalandırma boşlukları", "Bina cepheleri"],
    body: [
      "Güvercin pisliği hem temizlik hem de sağlık sorunudur ve balkonu kullanılamaz hâle getirir. Kuş filesi güvercinlere zarar vermeden girişlerini kapatır.",
      "Uygulamadan önce varsa yuvalar ve kirlilik temizlenir; file, kuşların arkasına girebileceği boşluk bırakmadan gerilir.",
    ],
    metaDescription: "KKTC'de güvercin filesi: balkon, çatı arası ve cephede güvercin sorununu kuşlara zarar vermeden çözen file. m² fiyatını hesaplayın.",
  },
];

export const GROUPS: Record<ServiceGroup, { title: string; lead: string }> = {
  insan: {
    title: "Yapılarda insan güvenliği",
    lead: "İnşaatlarda, hastanelerde ve devlet dairelerinde boşluklara düşmeyi önleyen fileler.",
  },
  ev: {
    title: "Evde çocuk, kedi ve güvercin",
    lead: "Balkon ve pencerelerde çocuk ve evcil hayvan güvenliği, güvercin sorununa kalıcı çözüm.",
  },
};

export function findService(slug: string): Service | undefined {
  return SERVICES.find((s) => s.slug === slug);
}
