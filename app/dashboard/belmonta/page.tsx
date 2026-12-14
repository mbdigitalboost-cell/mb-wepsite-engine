import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createBelmontaAdminClient, GIZLI_CODE_KEY, type BelmontaListingRow } from "./belmonta-db";
import { importExistingAction, rotateGizliCodeAction } from "./actions";
import { ImportButton, RotateCodeButton } from "./photo-tools";

/**
 * [panel] Belmont Gayrimenkul — ilan yönetimi ana sayfası.
 * İlanlar `belmonta_listings` tablosunda; site oradan okur.
 */
export default async function BelmontaHomePage({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  await requireAdmin();
  const { q = "", f = "all" } = await searchParams;
  const db = createBelmontaAdminClient();
  const [{ data, error }, { data: codeRow }] = await Promise.all([
    db.from("belmonta_listings").select("id, portfolio_no, slug, title, district, status, hidden, published, sort_order, updated_at").order("portfolio_no", { ascending: false }),
    db.from("belmonta_settings").select("value, updated_at").eq("key", GIZLI_CODE_KEY).maybeSingle(),
  ]);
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
  const open = all.filter((r) => !r.hidden && r.published).length;
  const hidden = all.filter((r) => r.hidden && r.published).length;
  const off = all.filter((r) => !r.published).length;
  const tab = (key: string, text: string) => (
    <Link href={`/dashboard/belmonta?f=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`rounded-full border px-3 py-1 text-xs ${f === key ? "bg-foreground text-background" : "border-black/15"}`}>{text}</Link>
  );
  return (
    <div>
      <Link href="/dashboard/websites" className="text-xs text-foreground/50 hover:text-foreground hover:underline">
        ← Web Siteleri
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Belmont Gayrimenkul</h1>
          <p className="mt-1 text-sm text-foreground/60">
            {open} açık · {hidden} gizli · {off} yayında değil ·{" "}
            <a href="https://www.belmontluxuryrealestate.com" target="_blank" rel="noreferrer" className="underline">Siteyi aç</a>
          </p>
        </div>
        <Link href="/dashboard/belmonta/new" className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background">Yeni ilan</Link>
      </div>

      {all.length === 0 && (
        <div className="mt-6 rounded-lg border border-black/10 p-4">
          <p className="text-sm">Henüz ilan yok. Sitedeki mevcut ilanları buradan tek seferde aktarın.</p>
          <div className="mt-3"><ImportButton action={importExistingAction} /></div>
        </div>
      )}

      <div className="mt-6 rounded-lg border border-black/10 p-4">
        <h2 className="text-sm font-semibold">Gizli portföy kodu</h2>
        <p className="mt-1 text-sm text-foreground/60">
          Güncel kod: <span className="font-mono text-base text-foreground">{codeRow?.value ?? "henüz panelden üretilmedi (şimdilik sunucudaki eski kod geçerli)"}</span>
        </p>
        <p className="mt-1 text-xs text-foreground/50">Yenilenince eski kodla girenlerin oturumu da kapanır.</p>
        <div className="mt-3"><RotateCodeButton action={rotateGizliCodeAction} /></div>
      </div>

      <form className="mt-6 flex flex-wrap items-center gap-2">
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
