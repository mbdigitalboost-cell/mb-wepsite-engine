import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { OrderImportForm } from "./upload-form";

/**
 * [karpanel] Dosya yükle — Excel/CSV'den toplu sipariş aktarma.
 * Shopify/pazar yeri dışa aktarımını şablona uydurup at: ürünler SKU ya da
 * adla eşleşir, aynı "Sipariş No"lu satırlar tek siparişin kalemleri olur.
 */

export default async function KarpanelImportPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const { count } = await kp.from("products").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId);

  return (
    <div>
      <h1>Dosya yükle</h1>
      <p className="kp-lead">
        Siparişlerini Excel/CSV&apos;den toplu aktar. Şablondaki sütun adlarını koru; &quot;Ürün&quot; sütununa SKU ya da ürün adını yaz
        — buradaki ürün kartıyla eşleşir ve maliyetler otomatik bağlanır. Aynı &quot;Sipariş No&quot;lu satırlar tek siparişin kalemleri sayılır.
      </p>

      {(count ?? 0) === 0 ? (
        <div className="kp-empty">
          <b>Önce ürünlerini ekle</b>
          <span>
            Aktarım ürün eşleşmesiyle çalışır: <a href="/panel/urunler" style={{ fontWeight: 600 }}>Ürünler</a>&apos;e maliyetleriyle ekle, sonra dosyanı yükle.
          </span>
        </div>
      ) : (
        <div className="kp-panelbox">
          <h2>Yükle</h2>
          <OrderImportForm />
        </div>
      )}
    </div>
  );
}
