"use client";

import { useActionState, useId, useState } from "react";
import { KARPANEL_DEFAULT_MARKET, KARPANEL_MARKETS, karpanelMarket } from "@/lib/sites/karpanel/markets";
import { initialPanelFormState } from "../form-state";
import { requestAnalysisAction } from "./actions";

/**
 * [karpanel] Pazar Radarı talep formu. Tutar seçeneğin ÜZERİNDE yazar —
 * müşteri ne ödeyeceğini talebi göndermeden önce görsün (kullanıcı isteği
 * 2026-12-01). Fiyat sunucudan gelir; yoksa yalnız "1 kredi" yazılır.
 *
 * Pazar seçimi (kullanıcı isteği 2026-12-05): hangi ülkenin reklam
 * kütüphanesinde arayacağımızı ve birim ekonomisini hangi para/vergi
 * modeliyle kuracağımızı müşteri seçer. Seçimin altında ne anlama geldiği
 * tek satırla yazar — "ABD" deyip kapıda ödeme hesabı görmek kafa karıştırır.
 */
export function AnalysisRequestForm({ singlePriceLabel }: { singlePriceLabel: string | null }) {
  const [state, formAction, pending] = useActionState(requestAnalysisAction, initialPanelFormState);
  const [market, setMarket] = useState<string>(KARPANEL_DEFAULT_MARKET);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <div
        className="kp-formgrid"
        style={{ gridTemplateColumns: "minmax(200px, 2fr) minmax(130px, 1fr) minmax(150px, 1fr) max-content", alignItems: "end" }}
      >
        <label className="kp-f" htmlFor={`${id}-url`}>Rakip site / ürün adresi
          <input id={`${id}-url`} name="url" type="url" maxLength={500} placeholder="https://rakipsite.com" required />
        </label>
        <label className="kp-f" htmlFor={`${id}-market`}>Pazar
          <select id={`${id}-market`} name="market" value={market} onChange={(event) => setMarket(event.target.value)}>
            {KARPANEL_MARKETS.map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </select>
        </label>
        <label className="kp-f" htmlFor={`${id}-kind`}>Analiz türü
          <select id={`${id}-kind`} name="kind" defaultValue="deep">
            <option value="deep">{singlePriceLabel ? `Derin — 1 kredi (${singlePriceLabel})` : "Derin — 1 kredi"}</option>
            <option value="lite">Lite — aboneliğe dahil</option>
          </select>
        </label>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Gönderiliyor…" : "Talep et"}</button>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: "#6b7280" }}>{karpanelMarket(market).hint}</p>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}
