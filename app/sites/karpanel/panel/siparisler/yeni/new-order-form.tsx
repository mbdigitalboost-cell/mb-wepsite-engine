"use client";

import { useActionState, useId } from "react";
import { createOrderAction } from "../../actions";
import { initialPanelFormState } from "../../form-state";

interface NewOrderFormProps {
  today: string;
  products: { id: string; name: string }[];
}

/** [karpanel] Yeni sipariş (v1: tek ürün kalemi; çoklu kalem sonraki adımda). */
export function NewOrderForm({ today, products }: NewOrderFormProps) {
  const [state, formAction, pending] = useActionState(createOrderAction, initialPanelFormState);
  const formId = useId();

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
      <div className="kp-formgrid">
        <label className="kp-f" htmlFor={`${formId}-product`}>Ürün
          <select id={`${formId}-product`} name="productId" required defaultValue="">
            <option value="" disabled>Seç…</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>{product.name}</option>
            ))}
          </select>
        </label>
        <label className="kp-f" htmlFor={`${formId}-qty`}>Adet<input id={`${formId}-qty`} name="qty" type="number" min={1} max={999} defaultValue={1} required /></label>
        <label className="kp-f" htmlFor={`${formId}-price`}>Birim satış (₺)<input id={`${formId}-price`} name="unitPrice" type="number" min={0} step="0.01" required /></label>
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
