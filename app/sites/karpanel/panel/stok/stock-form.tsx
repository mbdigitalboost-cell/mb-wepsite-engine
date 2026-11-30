"use client";

import { useActionState, useId } from "react";
import { initialPanelFormState } from "../form-state";
import { addStockMoveAction } from "./actions";

/** [karpanel] Stok hareketi formu. */
export function StockMoveForm({ products }: { products: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(addStockMoveAction, initialPanelFormState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <div className="kp-formgrid" style={{ gridTemplateColumns: "minmax(170px, 2fr) minmax(110px, 1fr) minmax(90px, 1fr) minmax(150px, 2fr) max-content", alignItems: "end" }}>
        <label className="kp-f" htmlFor={`${id}-product`}>Ürün
          <select id={`${id}-product`} name="productId" required defaultValue="">
            <option value="" disabled>Seç…</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>{product.name}</option>
            ))}
          </select>
        </label>
        <label className="kp-f" htmlFor={`${id}-dir`}>Yön
          <select id={`${id}-dir`} name="direction" defaultValue="in">
            <option value="in">Giriş (+)</option>
            <option value="out">Çıkış (−)</option>
          </select>
        </label>
        <label className="kp-f" htmlFor={`${id}-qty`}>Adet
          <input id={`${id}-qty`} name="qty" type="number" min={1} max={100000} defaultValue={1} required />
        </label>
        <label className="kp-f" htmlFor={`${id}-reason`}>Not (ör. &quot;İstoç alımı&quot;)
          <input id={`${id}-reason`} name="reason" maxLength={200} />
        </label>
        <button className="kp-btn kp-pri" type="submit" disabled={pending || products.length === 0}>{pending ? "…" : "İşle"}</button>
      </div>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}
