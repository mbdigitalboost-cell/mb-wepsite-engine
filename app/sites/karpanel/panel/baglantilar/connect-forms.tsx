"use client";

import { useActionState, useId } from "react";
import { initialPanelFormState } from "../form-state";
import { connectShopifyAction, resyncShopifyAction } from "./actions";

/** [karpanel] Shopify bağlama + yeniden senkron formları. */

export function ShopifyConnectForm({ shopDomain }: { shopDomain: string | null }) {
  const [state, formAction, pending] = useActionState(connectShopifyAction, initialPanelFormState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <label className="kp-f" htmlFor={`${id}-shop`}>Mağaza adresi (.myshopify.com)
        <input id={`${id}-shop`} name="shopDomain" defaultValue={shopDomain ?? ""} placeholder="magazam.myshopify.com" required />
      </label>
      <label className="kp-f" htmlFor={`${id}-token`}>Admin API erişim belirteci (shpat_…)
        <input id={`${id}-token`} name="accessToken" type="password" placeholder="shpat_…" required autoComplete="off" />
      </label>
      <label className="kp-f" htmlFor={`${id}-secret`}>API gizli anahtarı (API secret key)
        <input id={`${id}-secret`} name="webhookSecret" type="password" placeholder="shpss_… ya da hex" required autoComplete="off" />
      </label>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14, fontWeight: 600 }}>{state.success}</p> : null}
      <div>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>
          {pending ? "Bağlanıyor ve siparişler çekiliyor… (1-2 dk sürebilir)" : "Bağla ve eski siparişleri çek"}
        </button>
      </div>
    </form>
  );
}

export function ShopifyResyncForm() {
  const [state, formAction, pending] = useActionState(resyncShopifyAction, initialPanelFormState);
  return (
    <form action={formAction} style={{ display: "grid", gap: 8, justifyItems: "start" }}>
      <button className="kp-btn" type="submit" disabled={pending}>
        {pending ? "Çekiliyor…" : "Eski siparişleri tekrar çek"}
      </button>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}
