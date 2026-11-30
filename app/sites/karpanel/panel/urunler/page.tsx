import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { NewProductForm, EditProductRow } from "./product-forms";

/** [karpanel] Ürünler — Faz 3: maliyetli ürün listesi (kâr hesabının temeli). */
export default async function KarpanelProductsPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const { data: products } = await kp
    .from("products")
    .select("id, name, sku, unit_cost, packaging_cost, active")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  return (
    <div>
      <h1>Ürünler</h1>
      <p className="kp-lead">Birim maliyet + paketleme, siparişe eklendiği andaki değeriyle kâra işler.</p>

      <div className="kp-panelbox">
        <h2>Yeni ürün</h2>
        <NewProductForm />
      </div>

      <div className="kp-panelbox">
        <h2>Ürün listesi</h2>
        {(products ?? []).length === 0 ? (
          <p style={{ color: "#5d6476", margin: 0 }}>Henüz ürün yok — yukarıdan ilkini ekle.</p>
        ) : (
          <div className="kp-bars" style={{ gap: 10 }}>
            {(products ?? []).map((product) => (
              <EditProductRow
                key={product.id}
                id={product.id}
                name={product.name}
                sku={product.sku ?? ""}
                unitCost={Number(product.unit_cost)}
                packagingCost={Number(product.packaging_cost)}
                active={product.active}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
