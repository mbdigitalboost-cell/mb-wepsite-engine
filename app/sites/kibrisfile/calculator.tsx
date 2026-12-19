"use client";

import { useId, useMemo, useState } from "react";
import { areaFrom, estimate, formatUsd, type PriceTable } from "@/lib/sites/kibrisfile/pricing";

export interface CalcService {
  slug: string;
  name: string;
  group: string;
}

/** Hesap sonucunu teklif formuna taşıyan olay (quote-form.tsx dinler). */
export const ESTIMATE_EVENT = "kf:estimate";
export interface EstimateDetail {
  service: string;
  area: number;
  range: string;
}

function parse(v: string): number {
  const n = Number(v.replace(",", ".").trim());
  return Number.isFinite(n) ? n : 0;
}

/** [kibrisfile] m² fiyat hesaplayıcı: hizmet + ölçü → ortalama USD aralığı. */
export function Calculator({
  services,
  prices,
  initialSlug,
}: {
  services: CalcService[];
  prices: PriceTable;
  initialSlug?: string;
}) {
  const id = useId();
  const available = useMemo(
    () => services.filter((s) => prices.rows.some((r) => r.slug === s.slug && r.active && r.pricePerM2 > 0)),
    [services, prices],
  );
  const [slug, setSlug] = useState(initialSlug && available.some((s) => s.slug === initialSlug) ? initialSlug : (available[0]?.slug ?? ""));
  const [mode, setMode] = useState<"olcu" | "alan">("olcu");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [direct, setDirect] = useState("");

  const row = prices.rows.find((r) => r.slug === slug);
  const service = available.find((s) => s.slug === slug);
  const area = mode === "olcu" ? areaFrom(parse(width), parse(height)) : Math.round(parse(direct) * 100) / 100;
  const result = row ? estimate(row, area, prices.spread) : null;
  const range = result ? (result.low === result.high ? formatUsd(result.low) : `${formatUsd(result.low).replace(" $", "")} – ${formatUsd(result.high)}`) : "";
  const tooBig = area > 100000;

  function sendToForm() {
    if (!result || !service) return;
    const detail: EstimateDetail = { service: service.name, area: result.area, range };
    window.dispatchEvent(new CustomEvent<EstimateDetail>(ESTIMATE_EVENT, { detail }));
    document.getElementById("teklif")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (available.length === 0) {
    return <p className="kf-calc-empty">Fiyat hesaplayıcı şu an kapalı. Fiyat için aşağıdaki formdan teklif isteyin.</p>;
  }

  return (
    <div className="kf-calc">
      <div className="kf-calc-in">
        <fieldset className="kf-field">
          <legend>Hangi file?</legend>
          <div className="kf-chips">
            {available.map((s) => (
              <label key={s.slug} className="kf-chip">
                <input type="radio" name={`${id}-svc`} value={s.slug} checked={slug === s.slug} onChange={() => setSlug(s.slug)} />
                <span>{s.name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="kf-field">
          <div className="kf-seg" role="tablist" aria-label="Ölçü girişi">
            <button type="button" role="tab" aria-selected={mode === "olcu"} onClick={() => setMode("olcu")}>
              En × boy
            </button>
            <button type="button" role="tab" aria-selected={mode === "alan"} onClick={() => setMode("alan")}>
              m² biliyorum
            </button>
          </div>
          {mode === "olcu" ? (
            <div className="kf-dims">
              <label htmlFor={`${id}-w`}>
                En (metre)
                <input id={`${id}-w`} inputMode="decimal" placeholder="3,5" value={width} onChange={(e) => setWidth(e.target.value)} />
              </label>
              <span aria-hidden="true" className="kf-times">
                ×
              </span>
              <label htmlFor={`${id}-h`}>
                Boy (metre)
                <input id={`${id}-h`} inputMode="decimal" placeholder="2,6" value={height} onChange={(e) => setHeight(e.target.value)} />
              </label>
            </div>
          ) : (
            <label htmlFor={`${id}-a`} className="kf-area">
              Alan (m²)
              <input id={`${id}-a`} inputMode="decimal" placeholder="12" value={direct} onChange={(e) => setDirect(e.target.value)} />
            </label>
          )}
        </div>
      </div>

      <div className="kf-calc-out" aria-live="polite">
        {result ? (
          <>
            <p className="kf-out-label">
              {service?.name}, {result.area.toLocaleString("tr-TR")} m² için ortalama fiyat
            </p>
            <p className="kf-out-price">{range}</p>
            {result.minimumApplied ? <p className="kf-out-note">Bu ölçü en düşük iş tutarının altında kaldığı için en düşük tutar gösteriliyor.</p> : null}
            <p className="kf-out-note">{prices.note}</p>
            {prices.isPlaceholder ? <p className="kf-out-warn">Örnek fiyattır: güncel fiyat listesi yüklenene kadar yalnız fikir verir.</p> : null}
            <button type="button" className="kf-btn kf-btn--hi" onClick={sendToForm}>
              Bu ölçüyle teklif iste
            </button>
          </>
        ) : (
          <>
            <p className="kf-out-label">Ortalama fiyat</p>
            <p className="kf-out-price kf-out-price--idle">— $</p>
            <p className="kf-out-note">{tooBig ? "Bu kadar büyük alanlar için lütfen teklif isteyin." : "Ölçüyü girin, dolar üzerinden ortalama fiyat hemen çıksın."}</p>
          </>
        )}
      </div>
    </div>
  );
}
