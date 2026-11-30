"use client";

import { useActionState, useId, useState } from "react";
import { createOrderAction } from "../../actions";
import { initialPanelFormState } from "../../form-state";

interface NewOrderFormProps {
  today: string;
  products: { id: string; name: string }[];
}

/** [karpanel] Yeni sipariş — çoklu ürün kalemi: satır ekle/çıkar, toplam otomatik. */
export function NewOrderForm({ today, products }: NewOrderFormProps) {
  const [state, formAction, pending] = useActionState(createOrderAction, initialPanelFormState);
  const formId = useId();
  const [rows, setRows] = useState<{ key: number; qty: string; price: string }[]>([
    { key: 0, qty: "1", price: "" },
  ]);
  const [nextKey, setNextKey] = useState(1);

  const addRow = () => {
    setRows((current) => [...current, { key: nextKey, qty: "1", price: "" }]);
    setNextKey((key) => key + 1);
  };
  const removeRow = (key: number) => setRows((current) => current.filter((row) => row.key !== key));
  const setRow = (key: number, patch: Partial<{ qty: string; price: string }>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const grandTotal = rows.reduce((sum, row) => sum + (Number(row.qty) || 0) * (Number(row.price) || 0), 0);
  const TL = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

  return (
    <form action={formAction} style={{ display: "grid", gap: 14 }}>
      <div className="kp-formgrid">
        <label className="kp-f" htmlFor={`${formId}-date`}>Tarih<input id={`${formId}-date`} name="orderedAt" type="date" defaultValue={today} required /></label>
        <label className="kp-f" htmlFor={`${formId}-channel`}>Kanal
          <select id={`${formId}-channel`} name="channel" defaultValue="Shopify">
            <option>Shopify</option><option>WhatsApp</option><option>Instagram</option><option>Telefon</option>
          </select>
        </label>
        <label className="kp-f" htmlFor={`${formId}-no`}>Sipariş no (boşsa üretilir)<input id={`${formId}-no`} name="orderNo" maxLength={40} placeholder="#1234" /></label>
      </div>
      <div className="kp-formgrid">
        <label className="kp-f" htmlFor={`${formId}-cust`}>Müşteri adı<input id={`${formId}-cust`} name="customerName" maxLength={120} /></label>
        <label className="kp-f" htmlFor={`${formId}-phone`}>Telefon<input id={`${formId}-phone`} name="phone" maxLength={20} placeholder="05xx…" /></label>
        <label className="kp-f" htmlFor={`${formId}-city`}>Şehir<input id={`${formId}-city`} name="city" maxLength={60} /></label>
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>Ürün kalemleri</span>
        {rows.map((row, index) => (
          <div key={row.key} className="kp-formgrid" style={{ gridTemplateColumns: "minmax(170px, 2fr) minmax(90px, 1fr) minmax(120px, 1fr) max-content", alignItems: "end" }}>
            <label className="kp-f" htmlFor={`${formId}-product-${row.key}`}>{index === 0 ? "Ürün" : undefined}
              <select id={`${formId}-product-${row.key}`} name="productId" required={index === 0} defaultValue="" aria-label="Ürün">
                <option value="" disabled>Seç…</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>{product.name}</option>
                ))}
              </select>
            </label>
            <label className="kp-f" htmlFor={`${formId}-qty-${row.key}`}>{index === 0 ? "Adet" : undefined}
              <input id={`${formId}-qty-${row.key}`} name="qty" type="number" min={1} max={999} value={row.qty} onChange={(event) => setRow(row.key, { qty: event.target.value })} required aria-label="Adet" />
            </label>
            <label className="kp-f" htmlFor={`${formId}-price-${row.key}`}>{index === 0 ? "Birim satış (₺)" : undefined}
              <input id={`${formId}-price-${row.key}`} name="unitPrice" type="number" min={0} step="0.01" value={row.price} onChange={(event) => setRow(row.key, { price: event.target.value })} required aria-label="Birim satış (₺)" />
            </label>
            <button type="button" className="kp-btn kp-sm" onClick={() => removeRow(row.key)} disabled={rows.length === 1} aria-label="Kalemi sil">✕</button>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="kp-btn kp-sm" onClick={addRow} disabled={rows.length >= 20}>+ Kalem ekle</button>
          <span className="kp-num" style={{ fontWeight: 700 }}>Toplam: {TL.format(grandTotal)} ₺</span>
        </div>
      </div>

      <div className="kp-formgrid">
        <label className="kp-f" htmlFor={`${formId}-ship`}>Kargo ücreti (₺)<input id={`${formId}-ship`} name="shippingCost" type="number" min={0} step="0.01" defaultValue={0} /></label>
        <label className="kp-f" htmlFor={`${formId}-fee`}>Komisyon/KÖ ücreti (₺)<input id={`${formId}-fee`} name="paymentFee" type="number" min={0} step="0.01" defaultValue={0} /></label>
        <label className="kp-f" style={{ alignSelf: "end" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44 }}>
            <input type="checkbox" name="cod" defaultChecked style={{ width: 20, height: 20 }} /> Kapıda ödeme
          </span>
        </label>
      </div>
      {products.length === 0 ? (
        <p className="kp-note" style={{ margin: 0 }}>Önce <a href="/panel/urunler" style={{ fontWeight: 700 }}>Ürünler</a>&apos;den en az bir ürün eklemelisin.</p>
      ) : null}
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success} <a href="/panel/siparisler" style={{ fontWeight: 600 }}>Listeye dön</a></p> : null}
      <div>
        <button className="kp-btn kp-pri" type="submit" disabled={pending || products.length === 0}>
          {pending ? "Kaydediliyor…" : "Siparişi kaydet"}
        </button>
      </div>
    </form>
  );
}
