"use client";

import { useActionState, useId } from "react";
import { upsertProductAction } from "../actions";
import { initialPanelFormState } from "../form-state";

/** [karpanel] Ürün ekleme + satırda düzenleme formları. */

export function NewProductForm() {
  const [state, formAction, pending] = useActionState(upsertProductAction, initialPanelFormState);
  const formId = useId();
  return (
    <form action={formAction} className="kp-formgrid" style={{ alignItems: "end" }}>
      <label className="kp-f" htmlFor={`${formId}-name`}>Ürün adı<input id={`${formId}-name`} name="name" required maxLength={200} /></label>
      <label className="kp-f" htmlFor={`${formId}-sku`}>SKU (isteğe bağlı)<input id={`${formId}-sku`} name="sku" maxLength={60} /></label>
      <label className="kp-f" htmlFor={`${formId}-cost`}>Birim maliyet (₺)<input id={`${formId}-cost`} name="unitCost" type="number" min={0} step="0.01" required /></label>
      <label className="kp-f" htmlFor={`${formId}-pack`}>Paketleme (₺)<input id={`${formId}-pack`} name="packagingCost" type="number" min={0} step="0.01" defaultValue={0} /></label>
      <input type="hidden" name="active" value="true" />
      <div>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Ekleniyor…" : "Ürün ekle"}</button>
      </div>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14, gridColumn: "1/-1" }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14, gridColumn: "1/-1" }}>{state.success}</p> : null}
    </form>
  );
}

export function EditProductRow(props: { id: string; name: string; sku: string; unitCost: number; packagingCost: number; active: boolean }) {
  const [state, formAction, pending] = useActionState(upsertProductAction, initialPanelFormState);
  return (
    <form action={formAction} className="kp-inline-form">
      <input type="hidden" name="id" value={props.id} />
      <input aria-label="Ürün adı" name="name" defaultValue={props.name} required maxLength={200} style={{ width: 180 }} />
      <input aria-label="SKU" name="sku" defaultValue={props.sku} maxLength={60} style={{ width: 90 }} />
      <input aria-label="Birim maliyet" name="unitCost" type="number" min={0} step="0.01" defaultValue={props.unitCost} style={{ width: 90 }} />
      <input aria-label="Paketleme" name="packagingCost" type="number" min={0} step="0.01" defaultValue={props.packagingCost} style={{ width: 80 }} />
      <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13 }}>
        <input type="checkbox" name="active" defaultChecked={props.active} /> aktif
      </label>
      <button className="kp-btn kp-sm" type="submit" disabled={pending}>{pending ? "…" : "Kaydet"}</button>
      {state.error ? <span style={{ color: "#d93d52", fontSize: 13 }}>{state.error}</span> : null}
      {state.success ? <span style={{ color: "#0b8f5f", fontSize: 13 }}>✓</span> : null}
    </form>
  );
}
