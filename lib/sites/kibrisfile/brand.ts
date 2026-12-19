/* [kibrisfile] Marka ve iletişim bilgileri — sitenin her yeri buradan okur.
   Boş bırakılan alan sitede GÖSTERİLMEZ (uydurma numara/adres yazılmaz).
   Telefon, WhatsApp, e-posta ve adres müşteri bilgi formundan gelince doldurulur
   (/mnt/project-files/anb-guvenlik-sistemleri/Kibris_File_Isletme_Bilgi_Formu.pdf). */

export const KF_ORIGIN = "https://www.kibrisfile.com";

export interface Brand {
  name: string;
  legalName: string;
  tagline: string;
  instagramHandle: string;
  instagramUrl: string;
  whatsapp: string;
  phoneDisplay: string;
  email: string;
  address: string;
}

export const BRAND: Brand = {
  name: "Kıbrıs File",
  legalName: "ANB Güvenlik Sistemleri",
  tagline: "KKTC genelinde güvenlik filesi uygulaması",
  instagramHandle: "kibrisfile",
  instagramUrl: "https://www.instagram.com/kibrisfile/",
  /** Uluslararası biçim, yalnız rakam (ör. "905xxxxxxxxx"). Boşsa WhatsApp yerine Instagram mesajı kullanılır. */
  whatsapp: "",
  /** Ekranda görünen biçim (ör. "+90 533 000 00 00"). */
  phoneDisplay: "",
  email: "",
  address: "",
};

/** Hizmet verilen bölgeler — sitede ve yapılandırılmış veride (areaServed) kullanılır. */
export const REGIONS = ["Lefkoşa", "Girne", "Gazimağusa", "İskele", "Güzelyurt", "Lefke"] as const;

/** Mesajı WhatsApp'a (numara varsa) ya da Instagram mesajına yönlendiren adres. */
export function contactHref(message?: string): { href: string; channel: "whatsapp" | "instagram" } {
  if (BRAND.whatsapp) {
    const q = message ? `?text=${encodeURIComponent(message)}` : "";
    return { href: `https://wa.me/${BRAND.whatsapp}${q}`, channel: "whatsapp" };
  }
  return { href: `https://ig.me/m/${BRAND.instagramHandle}`, channel: "instagram" };
}
