import Link from "next/link";
import { createBelmontaAdminClient } from "../belmonta-db";
import { REGION_SUGGESTIONS } from "../regions";

/** [panel] Belmont — Bölgeler: bölge başına açık/gizli ilan sayısı. Bölge, ilanın "Bölge" alanından gelir. */
export default async function BelmontaRegionsPage() {
  const db = createBelmontaAdminClient();
  const { data } = await db.from("belmonta_listings").select("district, hidden, published");
  const rows = (data ?? []).filter((r) => r.published);
  const names = [...new Set([...REGION_SUGGESTIONS.map((r) => r.split("·")[0].trim()), ...rows.map((r) => r.district.split("·")[0].trim())])];
  const stats = names.map((n) => ({
    name: n,
    open: rows.filter((r) => !r.hidden && r.district.startsWith(n)).length,
    hidden: rows.filter((r) => r.hidden && r.district.startsWith(n)).length,
  }));
  return (
    <div>
      <p className="text-sm text-foreground/60">Bölge sayfaları sitede otomatik oluşur; ilanın Bölge alanı hangi sayfada çıkacağını belirler. Bölgesi bu listede olmayan ilan yalnız portföyde görünür.</p>
      <ul className="mt-4 divide-y divide-black/10 rounded-lg border border-black/10">
        {stats.map((s) => (
          <li key={s.name}>
            <Link href={`/dashboard/belmonta/ilanlar?q=${encodeURIComponent(s.name)}`} className="flex items-center justify-between px-4 py-3 text-sm hover:bg-black/[0.03]">
              <span className="font-medium">{s.name}</span>
              <span className="text-xs text-foreground/60">{s.open} açık · {s.hidden} gizli</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
