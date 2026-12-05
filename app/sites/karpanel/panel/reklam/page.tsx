import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { AdSpendForm } from "./adspend-form";
import { PanelEmpty } from "../empty";

/** [karpanel] Reklam harcaması — gün bazlı girilir, kâr motorunda o günden düşer. */
const TL = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });

export default async function KarpanelAdSpendPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const { data: rows } = await kp
    .from("ad_spend")
    .select("id, spend_date, source, amount")
    .eq("tenant_id", tenantId)
    .order("spend_date", { ascending: false })
    .limit(40);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <h1>Reklam harcaması</h1>
      <p className="kp-lead">Günlük toplamı gir (Meta Reklam Yöneticisi&apos;nden) — net kâr o günden düşer. Aynı gün ve kaynağa ikinci giriş üzerine yazar.</p>

      <div className="kp-panelbox">
        <h2>Harcama gir</h2>
        <AdSpendForm today={today} />
      </div>

      <div className="kp-panelbox">
        <h2>Son girişler</h2>
        {(rows ?? []).length === 0 ? (
          <PanelEmpty title="Henüz reklam harcaması girilmedi.">
            Reklam girilmediği sürece net kâr OLDUĞUNDAN BÜYÜK görünür — en büyük giderin hesaba katılmıyor demektir.
            Günlük toplamı Meta Reklam Yöneticisi&apos;nden alıp yukarıya yaz.
          </PanelEmpty>
        ) : (
          <table className="kp-table">
            <thead><tr><th>Tarih</th><th>Kaynak</th><th style={{ textAlign: "right" }}>Tutar</th></tr></thead>
            <tbody>
              {(rows ?? []).map((row) => (
                <tr key={row.id}>
                  <td className="kp-num">{row.spend_date}</td>
                  <td>{row.source}</td>
                  <td className="kp-num" style={{ textAlign: "right" }}>{TL.format(Number(row.amount))} ₺</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
