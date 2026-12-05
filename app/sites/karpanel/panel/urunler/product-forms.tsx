"use client";

import { useActionState, useId } from "react";
import { importShopifyProductsAction, upsertProductAction } from "../actions";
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

export function EditProductRow(props: {
  id: string; name: string; sku: string; unitCost: number; packagingCost: number; active: boolean; sold: number;
}) {
  const [state, formAction, pending] = useActionState(upsertProductAction, initialPanelFormState);
  const missing = props.unitCost <= 0;
  return (
    <form action={formAction} className={`kp-prodrow ${missing ? "missing" : ""}`}>
      <input type="hidden" name="id" value={props.id} />

      <span className="kp-prodname">
        <input aria-label="Ürün adı" name="name" defaultValue={props.name} required maxLength={200} />
        {missing ? <small>maliyet girilmedi</small> : null}
      </span>

      <input aria-label="SKU" name="sku" defaultValue={props.sku} maxLength={60} placeholder="—" />

      <span className="kp-prodnum">
        <input aria-label="Birim maliyet (₺)" name="unitCost" type="number" min={0} step="0.01" defaultValue={props.unitCost} />
      </span>
      <span className="kp-prodnum">
        <input aria-label="Paketleme (₺)" name="packagingCost" type="number" min={0} step="0.01" defaultValue={props.packagingCost} />
      </span>

      <span className="kp-prodsold">{props.sold > 0 ? `${props.sold} adet` : "—"}</span>

      <label className="kp-prodact">
        <input type="checkbox" name="active" defaultChecked={props.active} aria-label="Aktif" />
      </label>

      <span className="kp-prodsave">
        <button className="kp-btn kp-sm" type="submit" disabled={pending}>{pending ? "…" : "Kaydet"}</button>
        {state.error ? <em>{state.error}</em> : null}
        {state.success ? <i aria-label="kaydedildi">✓</i> : null}
      </span>
    </form>
  );
}

/** Shopify kataloğunu tek tuşla çeker (Admin API belirteci gerekir). */
export function ImportProductsForm() {
  const [state, formAction, pending] = useActionState(importShopifyProductsAction, initialPanelFormState);
  return (
    <form action={formAction} className="kp-import">
      <div>
        <b>Shopify&apos;daki bütün ürünleri çek</b>
        <span>
          Siparişi beklemeden kataloğun tamamı gelir; stoklar da Shopify&apos;daki miktara eşitlenir.
          Girdiğin maliyetlere dokunulmaz. Bağlantılar sayfasındaki Admin API belirteci gerekir
          (<code>read_products</code> izniyle).
        </span>
      </div>
      <button className="kp-btn kp-pri" type="submit" disabled={pending}>
        {pending ? "Çekiliyor…" : "Ürünleri çek"}
      </button>
      {state.error ? <p className="kp-import-msg err">{state.error}</p> : null}
      {state.success ? <p className="kp-import-msg ok">{state.success}</p> : null}
    </form>
  );
}
