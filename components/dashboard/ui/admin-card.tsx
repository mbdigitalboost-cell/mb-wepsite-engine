/**
 * Admin Yenileme — kart: beyaz zemin, ince kenarlık, 12px köşe (tasarım
 * dokümanı §7). `padded={false}` tablo gibi kenara yaslanan içerik içindir.
 */
export function AdminCard({
  title,
  actions,
  padded = true,
  tone = "default",
  id,
  children,
}: {
  title?: string;
  actions?: React.ReactNode;
  padded?: boolean;
  tone?: "default" | "warning";
  id?: string;
  children: React.ReactNode;
}) {
  const surface = tone === "warning" ? "border-[#fed7aa] bg-[#fff7ed]" : "border-[var(--admin-border)] bg-[var(--admin-surface)]";
  return (
    <section id={id} className={`overflow-hidden rounded-xl border ${surface}`}>
      {title || actions ? (
        <div className={`flex flex-wrap items-center justify-between gap-2 px-5 pt-4 ${padded ? "" : "pb-3"}`}>
          {title ? <h2 className="text-sm font-semibold text-[var(--admin-text)]">{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      <div className={padded ? `px-5 pb-5 ${title || actions ? "pt-3" : "pt-5"}` : ""}>{children}</div>
    </section>
  );
}
