import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { karpanelPhoneHash, normalizeKarpanelPhone } from "@/lib/sites/karpanel/phone";
import { CampaignForm, OptoutForm } from "./campaign-forms";
import { PanelEmpty } from "../empty";

/**
 * [karpanel] Kampanyalar — wa.me ile tek tık WhatsApp kampanyası.
 * Panel mesaj GÖNDERMEZ; alıcı başına hazır wa.me linki üretir, mağaza
 * sahibi kendi WhatsApp'ından yollar. Optout'a işlenen numara listeye girmez.
 */

export default async function KarpanelCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ k?: string }>;
}) {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;
  const params = await searchParams;

  const kp = await createKarpanelDataClient();
  const [campaignsResult, ordersResult, optoutsResult] = await Promise.all([
    kp.from("campaigns").select("id, name, message, created_at").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(30),
    kp
      .from("orders")
      .select("customer_name, phone, city, ordered_at, status")
      .eq("tenant_id", tenantId)
      .not("phone", "is", null)
      .order("ordered_at", { ascending: false })
      .limit(2000),
    kp.from("optouts").select("phone_hash").eq("tenant_id", tenantId),
  ]);

  const campaigns = campaignsResult.data ?? [];
  const selected = campaigns.find((campaign) => campaign.id === params.k) ?? campaigns[0] ?? null;
  const optoutHashes = new Set((optoutsResult.data ?? []).map((row) => row.phone_hash));

  const buyers = new Map<string, { name: string; phone: string; wa: string; city: string | null; lastDate: string }>();
  let optedOut = 0;
  for (const order of ordersResult.data ?? []) {
    if (order.status === "İptal") continue;
    const normalized = order.phone ? normalizeKarpanelPhone(order.phone) : null;
    if (!normalized) continue;
    if (buyers.has(normalized)) continue;
    const hash = karpanelPhoneHash(order.phone!);
    if (hash && optoutHashes.has(hash)) {
      optedOut += 1;
      continue;
    }
    buyers.set(normalized, {
      name: order.customer_name?.trim() || "—",
      phone: order.phone!,
      wa: normalized,
      city: order.city,
      lastDate: order.ordered_at,
    });
  }
  const buyerList = [...buyers.values()];

  const waLink = (buyer: { wa: string; name: string }) => {
    const firstName = buyer.name === "—" ? "" : buyer.name.split(/\s+/)[0];
    const text = (selected?.message ?? "").replaceAll("{ad}", firstName || "merhaba").trim();
    return `https://wa.me/${buyer.wa}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div>
      <h1>Kampanyalar</h1>
      <p className="kp-lead">
        Mesaj şablonunu yaz, alıcı listesinden tek tık WhatsApp&apos;tan gönder. Mesajlar SENİN numarandan gider — &quot;bana
        yazmayın&quot; diyeni aşağıdan listeden çıkar, bir daha hiçbir kampanyada görünmez.
      </p>

      <div className="kp-kpis">
        <div className="kp-kpi"><div className="l">Ulaşılabilir alıcı</div><div className="v">{buyerList.length}</div></div>
        <div className="kp-kpi"><div className="l">Listeden çıkanlar</div><div className="v">{optedOut}</div></div>
        <div className="kp-kpi"><div className="l">Kampanya</div><div className="v">{campaigns.length}</div></div>
      </div>

      <div className="kp-panelbox">
        <h2>Yeni kampanya</h2>
        <CampaignForm />
      </div>

      {campaigns.length > 0 ? (
        <div className="kp-panelbox">
          <h2>Gönderim — kampanya seç</h2>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
            {campaigns.map((campaign) => (
              <a
                key={campaign.id}
                className={`kp-btn kp-sm${selected?.id === campaign.id ? " kp-pri" : ""}`}
                href={`/panel/kampanyalar?k=${campaign.id}`}
              >
                {campaign.name}
              </a>
            ))}
          </div>
          {selected ? (
            <p className="kp-note" style={{ margin: "0 0 14px", whiteSpace: "pre-wrap" }}>{selected.message}</p>
          ) : null}
          {buyerList.length === 0 ? (
            <PanelEmpty title="Telefonu kayıtlı alıcın yok." actions={[{ href: "/panel/siparisler", label: "Siparişlere git" }]}>
              Kampanya gönderebilmek için alıcıların telefonu gerekiyor. Siparişlere telefon girdikçe liste dolar.
            </PanelEmpty>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="kp-table" style={{ minWidth: 560 }}>
                <thead>
                  <tr><th>Alıcı</th><th>Telefon</th><th>Şehir</th><th>Son sipariş</th><th></th></tr>
                </thead>
                <tbody>
                  {buyerList.map((buyer) => (
                    <tr key={buyer.wa}>
                      <td style={{ fontWeight: 600 }}>{buyer.name}</td>
                      <td className="kp-num">{buyer.phone}</td>
                      <td>{buyer.city ?? "—"}</td>
                      <td className="kp-num">{buyer.lastDate}</td>
                      <td>
                        <a className="kp-btn kp-sm" href={waLink(buyer)} target="_blank" rel="noopener noreferrer">
                          WhatsApp&apos;tan gönder
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      <div className="kp-panelbox">
        <h2>&quot;Bana yazmayın&quot; listesi</h2>
        <OptoutForm />
      </div>
    </div>
  );
}
