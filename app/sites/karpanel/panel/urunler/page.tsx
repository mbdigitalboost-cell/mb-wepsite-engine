import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { ImportProductsForm, NewProductForm, EditProductRow } from "./product-forms";

/**
 * [karpanel] Ürünler.
 *
 * 2026-12-05 yeniden düzenlendi (kullanıcı: "burası berbat"). Eski hâlde
 * satırlar başlıksız kutulardı — hangisinin SKU, hangisinin maliyet olduğu
 * anlaşılmıyordu. Ayrıca "Yeni ürün" formu en üstte duruyordu, oysa ürünler
 * artık siparişten OTOMATİK oluşuyor; elle ekleme istisna.
 *
 * Sayfanın işi tek bir soruyu cevaplamak: hangi ürünün maliyeti eksik?
 * Maliyeti girilmemiş ürün, o siparişin kârını olduğundan büyük gösterir.
 * Bu yüzden eksikler en üste alınır ve sayılır.
 */
export default async function KarpanelProductsPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const [{ data: products }, { data: items }] = await Promise.all([
    kp
      .from("products")
      .select("id, name, sku, unit_cost, packaging_cost, active")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false }),
    kp.from("order_items").select("product_id, qty").eq("tenant_id", tenantId).limit(5000),
  ]);

  // Hangi ürün kaç adet satmış — maliyeti önce hangisine girmeli, o belli olsun.
  const soldByProduct = new Map<string, number>();
  for (const item of items ?? []) {
    if (!item.product_id) continue;
    soldByProduct.set(item.product_id, (soldByProduct.get(item.product_id) ?? 0) + Number(item.qty ?? 0));
  }

  const rows = (products ?? []).map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku ?? "",
    unitCost: Number(product.unit_cost),
    packagingCost: Number(product.packaging_cost),
    active: product.active,
    sold: soldByProduct.get(product.id) ?? 0,
  }));
  // Maliyeti eksik olanlar üstte; kendi içlerinde çok satan önce.
  rows.sort((a, b) => {
    const aMissing = a.unitCost <= 0;
    const bMissing = b.unitCost <= 0;
    if (aMissing !== bMissing) return aMissing ? -1 : 1;
    return b.sold - a.sold;
  });
  const missing = rows.filter((row) => row.unitCost <= 0).length;

  return (
    <div>
      <h1>Ürünler</h1>
      <p className="kp-lead">
        Siparişte geçen ürünler buraya kendiliğinden düşer. Senin tek işin <b>alış maliyetini</b> girmek —
        gerisini panel hesaplar. Maliyet, siparişe eklendiği andaki değeriyle kâra işler.
      </p>

      {rows.length > 0 ? (
        <div className={`kp-costbar ${missing > 0 ? "warn" : "ok"}`}>
          {missing > 0 ? (
            <>
              <b>{missing} ürünün maliyeti girilmemiş.</b>
              <span>
                Maliyeti 0 olan ürün, o siparişin kârını olduğundan <b>büyük</b> gösterir. Aşağıda en üstte duruyorlar.
              </span>
            </>
          ) : (
            <>
              <b>Bütün ürünlerin maliyeti girili.</b>
              <span>Kâr hesabın eksiksiz çalışıyor.</span>
            </>
          )}
        </div>
      ) : null}

      <ImportProductsForm />

      <div className="kp-panelbox">
        <h2>Ürün listesi</h2>
        {rows.length === 0 ? (
          <p style={{ color: "#5d6476", margin: 0 }}>
            Henüz ürün yok. İlk sipariş geldiğinde ürünler buraya kendiliğinden düşer — ya da aşağıdan elle ekleyebilirsin.
          </p>
        ) : (
          <div className="kp-prodtable">
            <div className="kp-prodhead">
              <span>Ürün</span>
              <span>SKU</span>
              <span>Birim maliyet</span>
              <span>Paketleme</span>
              <span>Satıldı</span>
              <span>Aktif</span>
              <span />
            </div>
            {rows.map((row) => (
              <EditProductRow
                key={row.id}
                id={row.id}
                name={row.name}
                sku={row.sku}
                unitCost={row.unitCost}
                packagingCost={row.packagingCost}
                active={row.active}
                sold={row.sold}
              />
            ))}
          </div>
        )}
      </div>

      <div className="kp-panelbox">
        <details>
          <summary className="kp-sumtitle">Elle ürün ekle</summary>
          <p className="kp-sub" style={{ margin: "8px 0 12px" }}>
            Shopify&apos;dan gelmeyen bir ürünü (ör. WhatsApp&apos;tan sattığın) buradan ekleyebilirsin.
            Shopify ürünleri için gerek yok, ilk siparişte kendileri gelir.
          </p>
          <NewProductForm />
        </details>
      </div>
    </div>
  );
}
