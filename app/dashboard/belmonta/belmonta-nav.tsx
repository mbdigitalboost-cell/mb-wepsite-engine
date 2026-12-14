"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";

/** [panel] Belmont çalışma alanı sekmeleri — genel müşteri/CMS sekmelerinin yerine Belmont işleri. */
const TABS = [
  { href: "/dashboard/belmonta", label: "Genel Bakış", exact: true },
  { href: "/dashboard/belmonta/ilanlar", label: "İlanlar" },
  { href: "/dashboard/belmonta/gizli", label: "Gizli Portföy" },
  { href: "/dashboard/belmonta/bolgeler", label: "Bölgeler" },
];

export function BelmontaNav() {
  const pathname = usePathname();
  const isActive = (t: (typeof TABS)[number]) =>
    t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`);
  // Tek bir ilanın ekranları (id/new/brosur) "İlanlar" sekmesine aittir.
  const inListing = !TABS.slice(1).some((t) => pathname.startsWith(t.href)) && pathname !== "/dashboard/belmonta";
  return (
    <div className="mb-6 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-foreground/50">Müşteri çalışma alanı</p>
          <h1 className="text-xl font-semibold tracking-tight">Belmont Gayrimenkul</h1>
        </div>
        <div className="flex items-center gap-2">
          <a href="https://www.belmontluxuryrealestate.com" target="_blank" rel="noreferrer" className="rounded-md border border-black/15 px-3 py-1.5 text-sm">Siteyi aç ↗</a>
          <Link href="/dashboard/belmonta/new" className="rounded-md bg-foreground px-4 py-1.5 text-sm font-medium text-background">Yeni ilan</Link>
        </div>
      </div>
      <nav aria-label="Belmont bölümleri" className="mt-4 flex flex-wrap items-center gap-1 border-b border-black/10 pb-3">
        {TABS.map((t) => {
          const active = t.href.endsWith("/ilanlar") ? isActive(t) || inListing : isActive(t);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                active ? "bg-brand-accent/10 text-brand-accent" : "text-foreground/60 hover:bg-black/5 hover:text-foreground",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
