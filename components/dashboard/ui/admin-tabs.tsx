import Link from "next/link";

/**
 * Admin Yenileme — bağlantı tabanlı sekmeler (JS gerektirmez; her sekme bir
 * adrestir). Etkin sekme `aria-current="page"` taşır. Sayaç yalnız 0'dan
 * büyükse çizilir. Dar ekranda yatay kaydırılır.
 */
export function AdminTabs({ label, tabs, activeKey }: { label: string; tabs: { key: string; label: string; href: string; count?: number }[]; activeKey: string }) {
  return (
    <nav aria-label={label} className="overflow-x-auto border-b border-[var(--admin-border)] [scrollbar-width:thin]">
      <ul className="flex min-w-max gap-1">
        {tabs.map((tab) => {
          const active = tab.key === activeKey;
          return (
            <li key={tab.key}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`admin-focus -mb-px inline-flex min-h-10 items-center gap-2 border-b-2 px-3 text-sm whitespace-nowrap ${
                  active ? "border-[var(--admin-text)] font-semibold text-[var(--admin-text)]" : "border-transparent text-[var(--admin-muted)] hover:text-[var(--admin-text)]"
                }`}
              >
                {tab.label}
                {tab.count ? <span className="rounded-full bg-[#f3f4f6] px-2 py-0.5 text-xs font-semibold text-[#4b5563]">{tab.count}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
