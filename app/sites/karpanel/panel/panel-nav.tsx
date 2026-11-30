"use client";

import { usePathname } from "next/navigation";

/** [karpanel] Kenar menü — Faz 3'te açılan ekranlar link, kalanı "yakında". */
const GROUPS: ReadonlyArray<[label: string, items: ReadonlyArray<{ label: string; href: string | null }>]> = [
  [
    "Takip",
    [
      { label: "Genel bakış", href: "/panel" },
      { label: "Siparişler", href: "/panel/siparisler" },
      { label: "Alıcılar", href: null },
      { label: "Red Kalkanı", href: null },
      { label: "Param Nerede?", href: null },
      { label: "Kargo ve iade", href: null },
      { label: "İstatistik", href: null },
    ],
  ],
  [
    "Maliyet",
    [
      { label: "Ürünler", href: "/panel/urunler" },
      { label: "Stok", href: null },
      { label: "Reklam harcaması", href: "/panel/reklam" },
    ],
  ],
  [
    "Araçlar",
    [
      { label: "Kampanyalar", href: null },
      { label: "Pazar Radarı", href: null },
      { label: "Rapor", href: null },
      { label: "Kâr hesaplayıcı", href: null },
      { label: "Dosya yükle", href: null },
      { label: "Bağlantılar", href: null },
      { label: "Ayarlar", href: null },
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
