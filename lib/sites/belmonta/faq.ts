import { listingType, type BelmontListing } from "./listings";
import { regionOfListing } from "./regions";

/* [belmonta] İlan SSS'i — her cevap ilan verisinden türer; veride olmayan
   şey iddia edilmez. FİYAT SAYISI hiçbir cevapta yer almaz. */

export interface FaqItem {
  q: string;
  a: string;
}

export function listingFaqTr(l: BelmontListing): FaqItem[] {
  const region = regionOfListing(l);
  const place = l.district.replace(" · ", ", ");
  const credit = l.features.some((f) => f.toLowerCase().includes("krediye uygun") || f.toLowerCase().includes("krediye uygundur"));
  const type = listingType(l);

  const items: FaqItem[] = [
    {
      q: "Bu mülkün fiyatı nedir?",
      a: `Portföyümüzde fiyatlar herkese açık yayınlanmaz; yalnızca birebir görüşmede paylaşılır. ${l.portfolioNo} portföy numarasıyla WhatsApp'tan yazarsanız güncel bilgiyi hemen iletiriz.`,
    },
    {
      q: "Mülkü gezmek için nasıl randevu alabilirim?",
      a: `WhatsApp üzerinden ${l.portfolioNo} portföy numarasını yazarak uygun gün ve saati birlikte belirleyebiliriz. Yer gösterimi sırasında manzarayı ve çevreyi yerinde değerlendirebilirsiniz.`,
    },
    {
      q: "Bu mülk krediye uygun mu?",
      a: credit
        ? "İlan bilgilerine göre mülk krediye uygundur. Banka ekspertizi ve güncel kredi şartları ayrıca netleştirilir; sürecin nasıl işleyeceğini görüşmede anlatırız."
        : "Krediye uygunluk durumu ilan bilgilerinde belirtilmemiştir. Bu konuyu mülk sahibi ve bankayla birlikte netleştirebiliriz; lütfen WhatsApp'tan sorun.",
    },
    {
      q: `Mülk ${place} bölgesinde, çevreyi nasıl öğrenebilirim?`,
      a: region
        ? `Mülk ${l.district.split("·")[0].trim()} bölgesinde yer alıyor. Bölgenin karakterini, öne çıkan özelliklerini ve bu bölgedeki diğer mülklerimizi ${region.tr.h1} sayfamızda bulabilirsiniz.`
        : `Mülk ${place} bölgesinde yer alıyor. Çevrenin yaşam tarzını ve ulaşım olanaklarını yer gösteriminde birlikte konuşabiliriz.`,
    },
    {
      q: "Yabancı uyruklu alıcı bu mülkü satın alabilir mi?",
      a: "Yabancı uyruklu kişiler Türkiye'de belirli şartlar ve izinlerle taşınmaz edinebilir; mülkün konumuna göre ek kontroller gerekebilir. Güncel mevzuat için bir hukukçuya danışmanızı öneririz; süreci sizinle birlikte yürütürüz.",
    },
  ];

  if (type === "Butik Otel") {
    items.push({
      q: "Otel hazır işletme olarak devralınabilir mi?",
      a: "İlan bilgilerine göre ticari ruhsatlı, hazır işletme bir butik oteldir. Devir şartlarını, ruhsat ve işletme belgelerini birebir görüşmede paylaşıyoruz.",
    });
  } else if (type === "Loft") {
    items.push({
      q: "Daire eşyalı olarak mı teslim ediliyor?",
      a: "İlan bilgilerine göre eşyalı teslim edilmektedir. Eşyaların kapsamını yer gösteriminde birlikte inceleyebiliriz.",
    });
  }

  return items;
}

export function listingFaqEn(l: BelmontListing): FaqItem[] {
  const region = regionOfListing(l);
  const place = l.district.replace(" · ", ", ");
  const credit = l.features.some((f) => f.toLowerCase().includes("krediye uygun"));
  const type = listingType(l);

  const items: FaqItem[] = [
    {
      q: "What is the price of this property?",
      a: `We do not publish prices openly; they are shared only in a one-to-one conversation. Message us on WhatsApp with reference ${l.portfolioNo} and we will send the current details straight away.`,
    },
    {
      q: "How can I arrange a viewing?",
      a: `Send us the reference ${l.portfolioNo} on WhatsApp and we will agree a day and time together. During the viewing you can assess the views and the surroundings on site.`,
    },
    {
      q: "Is this property eligible for a mortgage?",
      a: credit
        ? "According to the listing, the property is suitable for a mortgage. The bank valuation and current lending terms are confirmed separately, and we explain the process in our conversation."
        : "Mortgage eligibility is not stated in the listing. We can clarify it with the owner and the bank, so please ask us on WhatsApp.",
    },
    {
      q: "Where is the property and what is the area like?",
      a: region
        ? `The property is in ${l.district.split("·")[0].trim()}. You can read about the character of the area and our other properties there on our ${region.en.h1.toLowerCase()} page.`
        : `The property is in ${place}. We are happy to talk through the surroundings and access during a viewing.`,
    },
    {
      q: "Can a foreign national buy this property?",
      a: "Foreign nationals can acquire property in Türkiye under certain conditions and permissions, and additional checks may apply depending on the location. We recommend confirming current rules with a lawyer; we also guide you through the process.",
    },
  ];

  if (type === "Butik Otel") {
    items.push({
      q: "Can the hotel be taken over as a running business?",
      a: "According to the listing it is a commercially licensed, turnkey boutique hotel. We share the handover terms, licences and business documents in a one-to-one conversation.",
    });
  } else if (type === "Loft") {
    items.push({
      q: "Is the apartment sold furnished?",
      a: "According to the listing, it is handed over furnished. We can review exactly what is included during a viewing.",
    });
  }

  return items;
}

export function faqJsonLd(items: readonly FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({
      "@type": "Question",
      name: i.q,
      acceptedAnswer: { "@type": "Answer", text: i.a },
    })),
  };
}
