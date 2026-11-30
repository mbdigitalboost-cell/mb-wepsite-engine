import type { Metadata } from "next";
import "./karpanel.css";

/**
 * [karpanel] Faz 1 — KârPanel segment kabuğu. Ziyaretçi bu sayfaları temiz
 * adreste görür (karpanel.vercel.app/...); proxy kökü buraya rewrite eder
 * (lib/sites/route-policy.ts, saas dalı). Görünüm docs/karpanel/
 * prototip-v15.html'den türetilir; fonts: prototipteki Inter + Fraunces
 * (runtime <link>, build ağa çıkmaz — kök layout'un next/font kararıyla uyumlu).
 */
export const metadata: Metadata = {
  title: { absolute: "KârPanel — e-ticaretin kâr paneli", template: "%s | KârPanel" },
  description: "E-ticaret satıcıları için sipariş bazlı net kâr takibi. Bir MB Digital Boost ürünüdür.",
  // Faz 1: uygulama ön izlemesi; robots.ts zaten bütün siteyi kapatıyor.
  robots: { index: false, follow: false },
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
    <div className="kp">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        precedence="default"
        href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap"
      />
      {children}
    </div>
  );
}
