import Link from "next/link";
import { createBelmontaAdminClient, GIZLI_CODE_KEY } from "../belmonta-db";
import { rotateGizliCodeAction } from "../actions";
import { RotateCodeButton } from "../photo-tools";

/** [panel] Belmont — Gizli Portföy: erişim kodu + yalnız kodla görünen ilanlar. */
export default async function BelmontaGizliPage() {
  const db = createBelmontaAdminClient();
  const [{ data }, { data: codeRow }] = await Promise.all([
    db.from("belmonta_listings").select("id, portfolio_no, title, district, published").eq("hidden", true).order("portfolio_no", { ascending: false }),
    db.from("belmonta_settings").select("value, updated_at").eq("key", GIZLI_CODE_KEY).maybeSingle(),
  ]);
  const rows = data ?? [];
  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-black/10 p-4">
        <h2 className="text-sm font-semibold">Erişim kodu</h2>
        <p className="mt-1 text-sm text-foreground/60">
          Güncel kod: <span className="font-mono text-base text-foreground">{codeRow?.value ?? "henüz panelden üretilmedi (şimdilik sunucudaki eski kod geçerli)"}</span>
        </p>
        <p className="mt-1 text-xs text-foreground/50">Yenilenince eski kodla girenlerin oturumu da kapanır. Kodu haftalık yenilemeniz önerilir.</p>
        <div className="mt-3"><RotateCodeButton action={rotateGizliCodeAction} /></div>
      </section>
      <section>
        <h2 className="text-sm font-semibold">Gizli ilanlar ({rows.length})</h2>
        <p className="mt-1 text-xs text-foreground/50">Sitemap, bölge sayfaları ve arama sonuçlarında görünmez; yalnız kodla açılır.</p>
        <ul className="mt-3 divide-y divide-black/10 rounded-lg border border-black/10">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/dashboard/belmonta/${r.id}`} className="flex items-center justify-between px-4 py-3 text-sm hover:bg-black/[0.03]">
                <span><span className="font-mono text-xs text-foreground/50">{r.portfolio_no}</span> · {r.title}</span>
                <span className="text-xs text-foreground/50">{r.district}{r.published ? "" : " · Yayında değil"}</span>
              </Link>
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-6 text-sm text-foreground/60">Gizli ilan yok.</li>}
        </ul>
      </section>
    </div>
  );
}
