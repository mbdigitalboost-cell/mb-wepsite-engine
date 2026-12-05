import type { Metadata } from "next";
import { karpanelFontClassName } from "./_fonts/karpanel-fonts";
import "./karpanel.css";

/**
 * [karpanel] Faz 1 — Kârdayım segment kabuğu. Ziyaretçi bu sayfaları temiz
 * adreste görür (karpanel.vercel.app/...); proxy kökü buraya rewrite eder
 * (lib/sites/route-policy.ts, saas dalı). Görünüm docs/karpanel/
 * prototip-v15.html'den türetilir; fontlar Inter + Fraunces, SELF-HOSTED
 * (./_fonts/karpanel-fonts.ts — 2026-12-01'den beri Google Fonts'a çalışma
 * anında istek YOK; repo'nun geri kalanıyla aynı desen).
 */
export const metadata: Metadata = {
  title: { absolute: "Kârdayım — e-ticaretin kâr paneli", template: "%s | Kârdayım" },
  description: "E-ticaret satıcıları için sipariş bazlı net kâr takibi. Bir MB Digital Boost ürünüdür.",
  // 2026-12-05: tanıtım sayfası yayına girince arama açıldı. Segment
  // genelindeki noindex KALKTI; artık her sayfa kendi kararını söylüyor:
  // açık olan / ve /uye-ol, kapalı olan /giris, şifre sayfaları ve /panel
  // (her birinin kendi dosyasında robots: { index: false }).
  //
  // Search Console mülk doğrulaması (https://www.kardayim.com, URL ön eki).
  // Gizli bir değer DEĞİL — sayfanın HTML'inde görünmesi gerekir. Mülk
  // doğrulanmış kalsın diye BU ETİKET KALDIRILMAZ.
  verification: { google: "gD48_WBbhV8E23Xyy_P8w-ImZgP1Ro344RSqLUMjmJI" },
  // Marka paketi: public/sites/karpanel (Bilal'in hazırladığı set, 2026-11-30).
  // İsim değişirse yalnız bu dosyalar + displayName güncellenir.
  // Yalnız PNG: proxy matcher'ı png'leri middleware'e sokmaz, .ico ise saas
  // dalında 308'e takılıp kökteki (panel) favicon'a düşerdi.
  icons: {
    icon: [
      { url: "/sites/karpanel/mark_32.png", type: "image/png", sizes: "32x32" },
      { url: "/sites/karpanel/mark_512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/sites/karpanel/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export default function KarpanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`kp ${karpanelFontClassName}`}>{children}</div>
  );
}
