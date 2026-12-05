import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { StockMoveForm } from "./stock-form";
import { PanelEmpty } from "../empty";

/**
 * [karpanel] Stok — hareket defteri modeli.
 * Güncel stok = ürünün bütün hareketlerinin toplamı; ayrıca "stok düş"
 * yok, yanlışı ters hareketle düzeltirsin (defter bozulmaz). Satış düşümü
 * v1'de elle yapılır (Shopify bağlantısı Faz 6'da otomatikleyecek).
 */

export default async function KarpanelStockPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const [productsResult, movesResult] = await Promise.all([
    kp.from("products").select("id, name, sku, active").eq("tenant_id", tenantId).order("name"),
    kp
      .from("stock_moves")
      .select("product_id, delta, reason, created_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);
  const products = productsResult.data ?? [];
  const moves = movesResult.data ?? [];

  const stockByProduct = new Map<string, number>();
  for (const move of moves) {
    stockByProduct.set(move.product_id, (stockByProduct.get(move.product_id) ?? 0) + move.delta);
  }
  const nameByProduct = new Map(products.map((product) => [product.id, product.name]));
  const lowCount = products.filter((product) => (stockByProduct.get(product.id) ?? 0) <= 5).length;

  return (
    <div>
      <h1>Stok</h1>
      <p className="kp-lead">Giriş/çıkışı işle, güncel stok hareketlerden hesaplanır. Yanlış girdiysen ters hareketle düzelt.</p>

      <div className="kp-kpis">
        <div className="kp-kpi"><div className="l">Ürün</div><div className="v">{products.length}</div></div>
        <div className="kp-kpi"><div className="l">Stok ≤ 5 olan</div><div className={`v ${lowCount > 0 ? "kp-neg" : "kp-pos"}`}>{lowCount}</div></div>
      </div>

      <div className="kp-panelbox">
        <h2>Hareket işle</h2>
        {products.length === 0 ? (
          <PanelEmpty title="Önce ürünlerin gerekiyor." actions={[{ href: "/panel/urunler", label: "Ürünlere git", primary: true }]}>
            Stok hareketi bir ürüne işlenir. Mağazan bağlıysa ürünleri tek tuşla çekebilirsin.
          </PanelEmpty>
        ) : (
          <StockMoveForm products={products.map((product) => ({ id: product.id, name: product.name }))} />
        )}
      </div>

      <div className="kp-panelbox" style={{ overflowX: "auto" }}>
        <h2>Güncel stok</h2>
        {products.length === 0 ? (
          <PanelEmpty title="Gösterilecek stok yok." actions={[{ href: "/panel/urunler", label: "Ürünlere git" }]}>
            Ürünlerin geldiğinde güncel stok burada hareketlerden hesaplanır.
          </PanelEmpty>
        ) : (
          <table className="kp-table" style={{ minWidth: 420 }}>
            <thead>
              <tr><th>Ürün</th><th>SKU</th><th style={{ textAlign: "right" }}>Stok</th></tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const stock = stockByProduct.get(product.id) ?? 0;
                return (
                  <tr key={product.id}>
                    <td style={{ fontWeight: 600 }}>{product.name}{product.active ? "" : " (pasif)"}</td>
                    <td className="kp-num">{product.sku ?? "—"}</td>
                    <td className={`kp-num ${stock <= 0 ? "kp-neg" : stock <= 5 ? "" : "kp-pos"}`} style={{ textAlign: "right", fontWeight: 700 }}>{stock}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="kp-panelbox" style={{ overflowX: "auto" }}>
        <h2>Son hareketler</h2>
        {moves.length === 0 ? (
          <PanelEmpty title="Henüz stok hareketi yok.">
            Yukarıdan giriş ya da çıkış işlediğinde her hareket burada tarihli olarak durur — yanlış girersen
            ters hareketle düzeltirsin, kayıt silinmez.
          </PanelEmpty>
        ) : (
          <table className="kp-table" style={{ minWidth: 480 }}>
            <thead>
              <tr><th>Tarih</th><th>Ürün</th><th style={{ textAlign: "right" }}>Hareket</th><th>Not</th></tr>
            </thead>
            <tbody>
              {moves.slice(0, 50).map((move, index) => (
                <tr key={`${move.created_at}-${index}`}>
                  <td className="kp-num">{move.created_at.slice(0, 10)}</td>
                  <td>{nameByProduct.get(move.product_id) ?? "—"}</td>
                  <td className={`kp-num ${move.delta < 0 ? "kp-neg" : "kp-pos"}`} style={{ textAlign: "right", fontWeight: 700 }}>
                    {move.delta > 0 ? `+${move.delta}` : move.delta}
                  </td>
                  <td>{move.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
