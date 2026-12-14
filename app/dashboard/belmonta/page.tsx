import Link from "next/link";
import { createBelmontaAdminClient, GIZLI_CODE_KEY } from "./belmonta-db";
import { importExistingAction, rotateGizliCodeAction } from "./actions";
import { ImportButton, RotateCodeButton } from "./photo-tools";

/** [panel] Belmont — Genel Bakış: sayılar, hızlı işler, son ilanlar, dikkat edilecekler. */
export default async function BelmontaHubPage() {
  const db = createBelmontaAdminClient();
  const [{ data, error }, { data: codeRow }, { count: photoCount }, { data: cust }] = await Promise.all([
    db.from("belmonta_listings").select("id, portfolio_no, title, district, status, hidden, published, sahibinden_url, ilan_no, updated_at").order("updated_at", { ascending: false }),
    db.from("belmonta_settings").select("value, updated_at").eq("key", GIZLI_CODE_KEY).maybeSingle(),
    db.from("belmonta_listing_photos").select("id", { count: "exact", head: true }),
    db.from("customers").select("id").eq("slug", "belmont-gayrimenkul").maybeSingle(),
  ]);
  if (error) return <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Belmont verisi okunamadı: {error.message}</p>;
  const all = data ?? [];
  const open = all.filter((r) => !r.hidden && r.published);
  const hidden = all.filter((r) => r.hidden && r.published);
  const off = all.filter((r) => !r.published);
  const noSahibinden = open.filter((r) => !r.sahibinden_url && !r.ilan_no);
  const regions = new Set(open.map((r) => r.district.split("·")[0].trim()));
  const nextNo = all.reduce((m, r) => Math.max(m, Number(r.portfolio_no.slice(4)) || 0), 49) + 1;
  const stat = (n: number | string, label: string, href?: string) => {
    const inner = (
      <div className="rounded-lg border border-black/10 p-4">
        <p className="text-2xl font-semibold">{n}</p>
        <p className="text-xs text-foreground/60">{label}</p>
      </div>
    );
    return href ? <Link href={href}>{inner}</Link> : inner;
  };
  return (
    <div className="space-y-8">
      {all.length === 0 && (
        <div className="rounded-lg border border-black/10 p-4">
          <p className="text-sm">Henüz ilan yok. Sitedeki mevcut ilanları buradan tek seferde aktarın.</p>
          <div className="mt-3"><ImportButton action={importExistingAction} /></div>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stat(open.length, "Açık ilan", "/dashboard/belmonta/ilanlar?f=open")}
        {stat(hidden.length, "Gizli ilan", "/dashboard/belmonta/gizli")}
        {stat(off.length, "Yayında değil", "/dashboard/belmonta/ilanlar?f=off")}
        {stat(regions.size, "Bölge", "/dashboard/belmonta/bolgeler")}
        {stat(photoCount ?? 0, "Fotoğraf")}
      </section>

      <section className="rounded-lg border border-black/10 p-4">
        <h2 className="text-sm font-semibold">Hızlı işler</h2>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <Link href="/dashboard/belmonta/new" className="rounded-md bg-foreground px-3 py-1.5 text-background">Yeni ilan (sıradaki no: BLM-{String(nextNo).padStart(3, "0")})</Link>
          <Link href="/dashboard/belmonta/gizli" className="rounded-md border border-black/15 px-3 py-1.5">Gizli kodu yönet</Link>
          <Link href="/dashboard/belmonta/ilanlar?f=off" className="rounded-md border border-black/15 px-3 py-1.5">Yayında olmayanlar</Link>
          {cust?.id && <Link href={`/dashboard/customers/${cust.id}?kayit=1`} className="rounded-md border border-black/15 px-3 py-1.5">Müşteri kaydı</Link>}
        </div>
      </section>

      <section className="rounded-lg border border-black/10 p-4">
        <h2 className="text-sm font-semibold">Gizli portföy kodu</h2>
        <p className="mt-1 text-sm text-foreground/60">
          Güncel kod: <span className="font-mono text-base text-foreground">{codeRow?.value ?? "henüz panelden üretilmedi (şimdilik sunucudaki eski kod geçerli)"}</span>
        </p>
        <div className="mt-3"><RotateCodeButton action={rotateGizliCodeAction} /></div>
      </section>

      <section>
        <h2 className="text-sm font-semibold">Dikkat edilecekler</h2>
        <ul className="mt-2 space-y-1 text-sm text-foreground/70">
          <li>{noSahibinden.length ? `${noSahibinden.length} açık ilanda Sahibinden bağlantısı yok (yalnız WhatsApp butonu görünür).` : "Tüm açık ilanlarda Sahibinden bağlantısı var."}</li>
          <li>{off.length ? `${off.length} ilan yayında değil.` : "Yayında olmayan ilan yok."}</li>
        </ul>
      </section>

      <section>
        <h2 className="text-sm font-semibold">Son güncellenen ilanlar</h2>
        <ul className="mt-2 divide-y divide-black/10 rounded-lg border border-black/10">
          {all.slice(0, 6).map((r) => (
            <li key={r.id}>
              <Link href={`/dashboard/belmonta/${r.id}`} className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-black/[0.03]">
                <span><span className="font-mono text-xs text-foreground/50">{r.portfolio_no}</span> · {r.title}</span>
                <span className="text-xs text-foreground/50">{r.district}{r.hidden ? " · Gizli" : ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
