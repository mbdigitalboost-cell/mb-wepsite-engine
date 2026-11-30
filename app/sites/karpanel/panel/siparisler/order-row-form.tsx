"use client";

import { useActionState } from "react";
import { updateOrderStatusAction } from "../actions";
import { initialPanelFormState } from "../form-state";

/** [karpanel] Sipariş satırında durum + kapıda ödeme onayı güncelleme. */
export function OrderRowForm({ orderId, status, codConfirmation, cod }: { orderId: string; status: string; codConfirmation: string; cod: boolean }) {
  const [state, formAction, pending] = useActionState(updateOrderStatusAction, initialPanelFormState);
  return (
    <form action={formAction} className="kp-inline-form">
      <input type="hidden" name="orderId" value={orderId} />
      <select aria-label="Durum" name="status" defaultValue={status}>
        <option>Hazırlanıyor</option>
        <option>Kargoda</option>
        <option>Teslim</option>
        <option>İade</option>
        <option>İptal</option>
      </select>
      {cod ? (
        <select aria-label="Kapıda onay" name="codConfirmation" defaultValue={codConfirmation}>
          <option>Bekliyor</option>
          <option>Onaylandı</option>
          <option>Ulaşılamadı</option>
        </select>
      ) : (
        <input type="hidden" name="codConfirmation" value={codConfirmation} />
      )}
      <button className="kp-btn kp-sm" type="submit" disabled={pending}>{pending ? "…" : "Kaydet"}</button>
      {state.error ? <span style={{ color: "#d93d52", fontSize: 13 }}>{state.error}</span> : null}
      {state.success ? <span style={{ color: "#0b8f5f", fontSize: 13 }}>✓</span> : null}
    </form>
  );
}
