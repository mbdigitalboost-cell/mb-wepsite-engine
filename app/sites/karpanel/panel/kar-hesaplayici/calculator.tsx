"use client";

import { useId, useState } from "react";

/**
 * [karpanel] Kâr hesaplayıcı — tamamen tarayıcıda çalışır, hiçbir şey kaydedilmez.
 * Motorla aynı kurallar: İade = ciro 0 + ÇİFT kargo (ürün geri gelir, maliyeti
 * yanmaz). Reklam (sipariş başı) her siparişte harcanır, iade de olsa geri gelmez.
 */

const TL = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
const money = (value: number) => `${value < 0 ? "−" : ""}${TL.format(Math.abs(value))} ₺`;

export function ProfitCalculator() {
  const id = useId();
  const [price, setPrice] = useState("499");
  const [cost, setCost] = useState("150");
  const [packaging, setPackaging] = useState("15");
  const [shipping, setShipping] = useState("70");
  const [fee, setFee] = useState("25");
  const [returnRate, setReturnRate] = useState("15");
  const [cpa, setCpa] = useState("100");

  const p = Number(price) || 0;
  const c = (Number(cost) || 0) + (Number(packaging) || 0);
  const s = Number(shipping) || 0;
  const f = Number(fee) || 0;
  const r = Math.min(Math.max(Number(returnRate) || 0, 0), 95) / 100;
  const a = Number(cpa) || 0;

  const deliveredNet = p - c - s - f; // teslim olan siparişin neti (reklamsız)
  const returnedNet = -2 * s; // iade: ciro 0, ürün geri, kargo iki kez
  const expectedNet = (1 - r) * deliveredNet + r * returnedNet; // sipariş başı beklenen (reklamsız)
  const netWithAd = expectedNet - a;
  const breakevenCpa = expectedNet; // reklam bundan pahalıysa zarar
  const expectedRevenue = (1 - r) * p;
  const breakevenRoas = breakevenCpa > 0 ? expectedRevenue / breakevenCpa : null;

  const field = (label: string, value: string, setValue: (next: string) => void, suffix = "₺") => (
    <label className="kp-f" htmlFor={`${id}-${label}`}>
      {label} ({suffix})
      <input id={`${id}-${label}`} type="number" min={0} step="0.01" value={value} onChange={(event) => setValue(event.target.value)} />
    </label>
  );

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div className="kp-panelbox" style={{ marginTop: 0 }}>
        <h2>Rakamlarını gir</h2>
        <div className="kp-formgrid">
          {field("Satış fiyatı", price, setPrice)}
          {field("Ürün maliyeti", cost, setCost)}
          {field("Paketleme", packaging, setPackaging)}
          {field("Kargo", shipping, setShipping)}
          {field("Komisyon + KÖ ücreti", fee, setFee)}
          {field("İade oranı", returnRate, setReturnRate, "%")}
          {field("Reklam maliyeti / sipariş", cpa, setCpa)}
        </div>
      </div>

      <div className="kp-kpis" style={{ marginTop: 0 }}>
        <div className="kp-kpi"><div className="l">Teslim olan siparişin neti</div><div className={`v ${deliveredNet < 0 ? "kp-neg" : "kp-pos"}`}>{money(deliveredNet)}</div></div>
        <div className="kp-kpi"><div className="l">İade yersen</div><div className="v kp-neg">{money(returnedNet)}</div></div>
        <div className="kp-kpi"><div className="l">Beklenen net (iade dahil, reklamsız)</div><div className={`v ${expectedNet < 0 ? "kp-neg" : "kp-pos"}`}>{money(expectedNet)}</div></div>
        <div className="kp-kpi"><div className="l">Reklam sonrası sipariş başı net</div><div className={`v ${netWithAd < 0 ? "kp-neg" : "kp-pos"}`}>{money(netWithAd)}</div></div>
      </div>

      <div className="kp-panelbox" style={{ marginTop: 0 }}>
        <h2>Reklam sınırların</h2>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7 }}>
          Sipariş başına en fazla <b className={breakevenCpa > 0 ? "kp-pos" : "kp-neg"}>{money(Math.max(breakevenCpa, 0))}</b> reklam
          harcayabilirsin — üstü zarar.{" "}
          {breakevenRoas !== null && Number.isFinite(breakevenRoas) ? (
            <>Meta&apos;da başabaş ROAS: <b>{TL.format(breakevenRoas)}</b> (altı zarar, üstü kâr).</>
          ) : (
            <b className="kp-neg">Bu rakamlarla ürün reklamsız bile zararda — önce fiyat/maliyeti düzelt.</b>
          )}
        </p>
      </div>
    </div>
  );
}
