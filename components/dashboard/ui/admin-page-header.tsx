import Link from "next/link";

/**
 * Admin Yenileme — sayfa başlığı: isteğe bağlı geri bağlantısı, başlık,
 * başlığın yanında küçük bilgiler (`meta`: rozetler, tarih) ve sağda ana
 * işlemler (`actions`).
 */
export function AdminPageHeader({ title, back, meta, actions }: { title: string; back?: { href: string; label: string }; meta?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header>
      {back ? (
        <Link href={back.href} className="admin-focus inline-flex min-h-8 items-center rounded text-sm text-[var(--admin-muted)] hover:text-[var(--admin-text)]">
          ← {back.label}
        </Link>
      ) : null}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--admin-text)]">{title}</h1>
          {meta}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}
