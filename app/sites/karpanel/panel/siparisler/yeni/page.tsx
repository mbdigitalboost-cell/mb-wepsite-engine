import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { NewOrderForm } from "./new-order-form";

/** [karpanel] Yeni sipariş girişi. */
export default async function KarpanelNewOrderPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const { data: products } = await kp
    .from("products")
    .select("id, name")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .order("name");

  return (
    <div style={{ maxWidth: 760 }}>
      <a href="/panel/siparisler" style={{ fontSize: 14, color: "#5d6476" }}>← Siparişler</a>
      <h1 style={{ marginTop: 8 }}>Yeni sipariş</h1>
      <p className="kp-lead">Ürün maliyeti o anki değeriyle siparişe işlenir; toplam = adet × birim satış.</p>
      <div className="kp-panelbox">
        <NewOrderForm today={new Date().toISOString().slice(0, 10)} products={products ?? []} />
      </div>
    </div>
  );
}
