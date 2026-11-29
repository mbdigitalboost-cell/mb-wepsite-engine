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
