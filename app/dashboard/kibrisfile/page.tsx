import { requireAdmin } from "@/lib/auth/require-admin";
import { findSite } from "@/lib/sites/registry";
import { setRequestStatusAction } from "./actions";
import { createKibrisfileAdminClient, PRICE_SERVICES, type PriceRow, type QuoteRequestRow } from "./kibrisfile-db";
import { PriceForm } from "./price-form";

/** [panel] Kıbrıs File çalışma alanı: m² fiyatları (USD) ve siteden gelen teklif talepleri. */
export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<QuoteRequestRow["status"], string> = { yeni: "Yeni", arandi: "Arandı", kapandi: "Kapandı" };

export default async function KibrisfileDashboardPage() {
  await requireAdmin();
  const db = createKibrisfileAdminClient();
  const [prices, settings, requests] = await Promise.all([
    db.from("kibrisfile_prices").select("slug, price_per_m2, minimum_total, active").returns<PriceRow[]>(),
    db.from("kibrisfile_settings").select("key, value").returns<{ key: string; value: string }[]>(),
    db.from("kibrisfile_quote_requests").select("*").order("created_at", { ascending: false }).limit(100).returns<QuoteRequestRow[]>(),
  ]);
  const site = findSite("kibrisfile");

  if (prices.error) {
    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Kıbrıs File</h1>
        <p className="mt-3 max-w-xl text-sm text-foreground/70">
          Fiyat tabloları henüz veritabanında yok. <code>0082_kibrisfile_prices.sql</code> migration’ı uygulanınca bu ekran açılır. O zamana kadar site örnek fiyatları
          “örnek” uyarısıyla gösterir.
        </p>
      </div>
    );
  }

  const bySlug = new Map((prices.data ?? []).map((r) => [r.slug, r]));
  const s = new Map((settings.data ?? []).map((x) => [x.key, x.value]));
  const rows = PRICE_SERVICES.map((svc) => {
    const r = bySlug.get(svc.slug);
    return { slug: svc.slug, name: svc.name, price: r ? String(r.price_per_m2) : "", minimum: r ? String(r.minimum_total) : "0", active: r ? r.active : true };
  });
  const empty = (prices.data ?? []).length === 0;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-foreground/50">Müşteri çalışma alanı</p>
          <h1 className="text-xl font-semibold tracking-tight">Kıbrıs File</h1>
        </div>
        {site ? (
          <a href={site.canonicalOrigin} target="_blank" rel="noreferrer" className="rounded-md border border-black/15 px-3 py-1.5 text-sm">
            Siteyi aç ↗
          </a>
        ) : null}
      </div>

      <h2 className="mt-8 text-sm font-semibold tracking-tight">m² fiyatları</h2>
      <p className="mt-1 max-w-2xl text-xs text-foreground/60">
        Sitedeki hesaplayıcı bu tabloyu kullanır: ziyaretçi ölçüyü girer, m² fiyatıyla çarpılır ve dolar olarak ortalama fiyat gösterilir.
        {empty ? " Henüz fiyat girilmedi; site şu an örnek fiyatları “örnek” uyarısıyla gösteriyor." : ""}
      </p>
      <PriceForm rows={rows} spreadPct={String(Math.round((Number(s.get("spread") ?? "0.1") || 0) * 100))} note={s.get("note") ?? ""} />

      <h2 className="mt-12 text-sm font-semibold tracking-tight">Teklif talepleri</h2>
      {requests.data && requests.data.length > 0 ? (
        <ul className="mt-3 divide-y divide-black/5 rounded-lg border border-black/10">
          {requests.data.map((r) => (
            <li key={r.id} className="grid gap-2 px-4 py-3 text-sm sm:grid-cols-[1fr_auto]">
              <div>
                <p className="font-medium">
                  {r.name} · <a href={`tel:${r.phone}`} className="underline">{r.phone}</a>
                </p>
                <p className="text-foreground/70">
                  {[r.service, r.region, r.area_m2 ? `${r.area_m2} m²` : null, r.estimate].filter(Boolean).join(" · ") || "Ayrıntı yazılmadı"}
                </p>
                {r.message ? <p className="mt-1 whitespace-pre-wrap text-foreground/70">{r.message}</p> : null}
                <p className="mt-1 text-xs text-foreground/50">{new Date(r.created_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}</p>
              </div>
              <div className="flex items-start gap-1">
                {(Object.keys(STATUS_LABEL) as QuoteRequestRow["status"][]).map((st) => (
                  <form key={st} action={setRequestStatusAction.bind(null, r.id, st)}>
                    <button
                      type="submit"
                      aria-pressed={r.status === st}
                      className={r.status === st ? "rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background" : "rounded-md border border-black/15 px-2.5 py-1 text-xs"}
                    >
                      {STATUS_LABEL[st]}
                    </button>
                  </form>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-foreground/60">Henüz talep yok. Sitedeki teklif formu doldurulunca burada görünür.</p>
      )}
    </div>
  );
}
