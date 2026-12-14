import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createBelmontaAdminClient, type BelmontaListingRow } from "../belmonta-db";

/**
 * [panel] Belmont — ilan listesi (arama + filtre).
 * İlanlar `belmonta_listings` tablosunda; site oradan okur.
 */
export default async function BelmontaListingsPage({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  await requireAdmin();
  const { q = "", f = "all" } = await searchParams;
  const db = createBelmontaAdminClient();
  const { data, error } = await db.from("belmonta_listings").select("id, portfolio_no, slug, title, district, status, hidden, published, sort_order, updated_at").order("portfolio_no", { ascending: false });
  if (error) {
    return <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Belmont verisi okunamadı: {error.message}</p>;
  }
  const all = (data ?? []) as Pick<BelmontaListingRow, "id" | "portfolio_no" | "slug" | "title" | "district" | "status" | "hidden" | "published">[];
  const needle = q.trim().toLowerCase();
  const rows = all.filter((r) => {
    if (f === "open" && (r.hidden || !r.published)) return false;
    if (f === "hidden" && !r.hidden) return false;
    if (f === "off" && r.published) return false;
    return !needle || `${r.portfolio_no} ${r.title} ${r.district}`.toLowerCase().includes(needle);
  });
  const tab = (key: string, text: string) => (
    <Link href={`/dashboard/belmonta/ilanlar?f=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`rounded-full border px-3 py-1 text-xs ${f === key ? "bg-foreground text-background" : "border-black/15"}`}>{text}</Link>
  );
  return (
    <div>
      <form className="mt-0 flex flex-wrap items-center gap-2">
        <input name="q" defaultValue={q} placeholder="Ara: numara, başlık, bölge" className="w-64 rounded-md border border-black/15 px-3 py-1.5 text-sm" />
        <input type="hidden" name="f" value={f} />
        <button className="rounded-md border border-black/15 px-3 py-1.5 text-sm">Ara</button>
        <div className="ml-2 flex gap-2">{tab("all", "Hepsi")}{tab("open", "Açık")}{tab("hidden", "Gizli")}{tab("off", "Yayında değil")}</div>
      </form>

      <ul className="mt-4 divide-y divide-black/10 rounded-lg border border-black/10">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/dashboard/belmonta/${r.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm hover:bg-black/[0.03]">
              <div>
                <p className="font-medium"><span className="font-mono text-xs text-foreground/50">{r.portfolio_no}</span> · {r.title}</p>
                <p className="text-xs text-foreground/50">{r.district} · {r.status === "satilik" ? "Satılık" : "Kiralık"}</p>
              </div>
              <div className="flex gap-2 text-xs">
                {r.hidden && <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-white">Gizli</span>}
                {!r.published && <span className="rounded-full bg-neutral-200 px-2 py-0.5">Yayında değil</span>}
              </div>
            </Link>
          </li>
        ))}
        {rows.length === 0 && <li className="px-4 py-6 text-sm text-foreground/60">Eşleşen ilan yok.</li>}
      </ul>
    </div>
  );
}
