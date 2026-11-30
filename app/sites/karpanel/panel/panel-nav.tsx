"use client";

import { usePathname } from "next/navigation";

/** [karpanel] Kenar menü — Faz 3'te açılan ekranlar link, kalanı "yakında". */
const GROUPS: ReadonlyArray<[label: string, items: ReadonlyArray<{ label: string; href: string | null }>]> = [
  [
    "Takip",
    [
      { label: "Genel bakış", href: "/panel" },
      { label: "Siparişler", href: "/panel/siparisler" },
      { label: "Alıcılar", href: "/panel/alicilar" },
      { label: "Red Kalkanı", href: "/panel/red-kalkani" },
      { label: "Param Nerede?", href: "/panel/param-nerede" },
      { label: "İstatistik", href: "/panel/istatistik" },
    ],
  ],
  [
    "Maliyet",
    [
      { label: "Ürünler", href: "/panel/urunler" },
      { label: "Stok", href: "/panel/stok" },
      { label: "Reklam harcaması", href: "/panel/reklam" },
    ],
  ],
  [
    "Araçlar",
    [
      { label: "Kampanyalar", href: "/panel/kampanyalar" },
      { label: "Pazar Radarı", href: "/panel/pazar-radari" },
      { label: "Kâr hesaplayıcı", href: "/panel/kar-hesaplayici" },
      { label: "Dosya yükle", href: "/panel/dosya-yukle" },
      { label: "Talepler", href: "/panel/talepler" },
      { label: "Bağlantılar", href: "/panel/baglantilar" },
      { label: "Ayarlar", href: "/panel/ayarlar" },
    ],
  ],
];

export function PanelNav() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/panel" ? pathname === "/panel" : pathname.startsWith(href));

  return (
    <nav className="kp-nav" aria-label="Menü">
      {GROUPS.map(([label, items]) => (
        <div key={label} style={{ display: "contents" }}>
          <div className="kp-navlab">{label}</div>
          {items.map((item) =>
            item.href ? (
              <a key={item.label} href={item.href} className={isActive(item.href) ? "kp-on" : undefined}>
                {item.label}
              </a>
            ) : (
              <span key={item.label}>
                {item.label}
                <i className="kp-soon">yakında</i>
              </span>
            ),
          )}
        </div>
      ))}
    </nav>
  );
}
