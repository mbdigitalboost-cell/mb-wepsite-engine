"use client";

import { useMemo, useState } from "react";
import {
  adCeiling,
  breakEvenPrice,
  calcAtPrice,
  parseNumber,
  roundPrice,
  solvePrice,
  type BuyVatMode,
  type PricingInput,
  type RoundMode,
  type TargetType,
} from "@/lib/profit/pricing";

/**
 * [karpanel] Kâr hesaplayıcı.
 *
 * Kullanıcı (2026-12-06): "kâr hesaplayıcısını da şu mantığa göre yap,
 * bizdeki berbat özellikle tasarımlar berbat".
 *
 * Eskisi tek yönlüydü (fiyat → kâr) ve KDV'yi hiç bilmiyordu; Türkiye'de
 * satan biri için eksik hesap demekti. Yenisi iki yönlü çalışır ve KDV,
 * stopaj, gelir vergisi dilimlerini içerir. Hesap tarayıcıda değil ortak
 * motorda (lib/profit/pricing) yapılır — testli ve markasız.
 *
 * Hiçbir şey kaydedilmez; girilen rakamlar sunucuya gitmez.
 */

const money = (value: number) => {
  const text = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Math.abs(value),
  );
  return `${value < 0 ? "−" : ""}${text} ₺`;
};
const percent = (value: number) =>
  `${value < 0 ? "−" : ""}${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.abs(value))}%`;

const TARGETS: { key: TargetType; label: string; unit: string; hint: string }[] = [
  { key: "marj", label: "Marj", unit: "%", hint: "Net kârın, KDV hariç satışa oranı." },
  { key: "net", label: "Net kâr", unit: "₺", hint: "Adet başına cebinde kalmasını istediğin tutar." },
  { key: "markup", label: "Markup", unit: "%", hint: "Net kârın, ürün maliyetine oranı." },
];

const ROUNDS: { key: RoundMode; label: string }[] = [
  { key: "none", label: "Kuruşlu" },
  { key: "tam", label: "Tam sayı" },
  { key: "90", label: ",90 ile bit" },
  { key: "99", label: ",99 ile bit" },
];

const TAX_BRACKETS = [
  { value: "15", label: "%15 · 190 bin ₺'ye kadar" },
  { value: "20", label: "%20 · 400 bin ₺'ye kadar" },
  { value: "27", label: "%27 · 1 milyon ₺'ye kadar" },
  { value: "35", label: "%35 · 5,3 milyon ₺'ye kadar" },
  { value: "40", label: "%40 · 5,3 milyon ₺ üzeri" },
];

const BUY_MODES: { value: BuyVatMode; label: string }[] = [
  { value: "haric", label: "KDV hariç" },
  { value: "dahil", label: "KDV dahil, indirebiliyorum" },
  { value: "dahilNo", label: "KDV dahil, indiremiyorum" },
];

interface Expense {
  on: boolean;
  value: string;
  extra: string;
  vat: string;
}
const expense = (value: string, vat = "20", extra = ""): Expense => ({ on: true, value, extra, vat });

export function ProfitCalculator() {
  const [mode, setMode] = useState<"hedef" | "fiyat">("hedef");
  const [target, setTarget] = useState<TargetType>("marj");
  const [round, setRound] = useState<RoundMode>("none");
  const [showSettings, setShowSettings] = useState(false);

  const [buy, setBuy] = useState("350");
  const [buyMode, setBuyMode] = useState<BuyVatMode>("haric");
  const [buyVat, setBuyVat] = useState("20");
  const [sellVat, setSellVat] = useState("20");
  const [targetValue, setTargetValue] = useState("20");
  const [sellPrice, setSellPrice] = useState("");

  const [payment, setPayment] = useState<Expense>(expense("2,79", "20", "0,25"));
  const [shipping, setShipping] = useState<Expense>(expense("90"));
  const [packaging, setPackaging] = useState<Expense>(expense("12"));
  const [ads, setAds] = useState<Expense>(expense("8"));
  const [returns, setReturns] = useState<Expense>(expense("3", "0"));
  const [overhead, setOverhead] = useState<Expense>(expense("6000", "20", "200"));
  const [withholding, setWithholding] = useState<Expense>(expense("1", "0"));
  const [incomeTax, setIncomeTax] = useState<Expense>(expense("27", "0"));

  const input: PricingInput = useMemo(
    () => ({
      buyPrice: parseNumber(buy) ?? 0,
      buyVatMode: buyMode,
      buyVatPct: parseNumber(buyVat) ?? 0,
      sellVatPct: parseNumber(sellVat) ?? 0,
      payment: { on: payment.on, value: parseNumber(payment.value) ?? 0, extra: parseNumber(payment.extra) ?? 0, vatPct: parseNumber(payment.vat) ?? 0 },
      shipping: { on: shipping.on, value: parseNumber(shipping.value) ?? 0, vatPct: parseNumber(shipping.vat) ?? 0 },
      packaging: { on: packaging.on, value: parseNumber(packaging.value) ?? 0, vatPct: parseNumber(packaging.vat) ?? 0 },
      ads: { on: ads.on, value: parseNumber(ads.value) ?? 0, vatPct: parseNumber(ads.vat) ?? 0 },
      returns: { on: returns.on, value: parseNumber(returns.value) ?? 0 },
      overhead: { on: overhead.on, value: parseNumber(overhead.value) ?? 0, extra: parseNumber(overhead.extra) ?? 0, vatPct: parseNumber(overhead.vat) ?? 0 },
      withholding: { on: withholding.on, value: parseNumber(withholding.value) ?? 0 },
      incomeTax: { on: incomeTax.on, value: parseNumber(incomeTax.value) ?? 0 },
    }),
    [buy, buyMode, buyVat, sellVat, payment, shipping, packaging, ads, returns, overhead, withholding, incomeTax],
  );

  const outcome = useMemo(() => {
    if (parseNumber(buy) === null) return { error: "Alış fiyatını gir." as const };
    let price: number | null;
    if (mode === "hedef") {
      const value = parseNumber(targetValue);
      if (value === null) return { error: "Hedef değerini gir." as const };
      price = solvePrice(input, target, value);
      if (price === null) {
        return {
          error:
            "Bu hedefe bu giderlerle ulaşılamıyor. Komisyon ve reklam payı satışın tamamını yiyor — hedefi düşür ya da giderleri gözden geçir." as const,
        };
      }
      price = roundPrice(price, round);
    } else {
      price = parseNumber(sellPrice);
      if (price === null || price <= 0) return { error: "Satış fiyatını gir." as const };
    }
    return { price, result: calcAtPrice(input, price), be: breakEvenPrice(input), ad: adCeiling(input, price) };
  }, [buy, input, mode, round, sellPrice, target, targetValue]);

  const targetMeta = TARGETS.find((entry) => entry.key === target)!;

  const expenseRow = (
    key: string,
    label: string,
    state: Expense,
    set: (next: Expense) => void,
    fields: { field: "value" | "extra" | "vat"; label: string; unit: string }[],
    hint: string,
  ) => (
    <div className={`kp-exp${state.on ? "" : " off"}`} key={key}>
      <label className="kp-exp-sw">
        <input type="checkbox" checked={state.on} onChange={(event) => set({ ...state, on: event.target.checked })} />
        <span>{label}</span>
      </label>
      <div className="kp-exp-fields">
        {fields.map((field) => (
          <label className="kp-exp-f" key={field.field}>
            <span>{field.label}</span>
            <span className="kp-exp-inp">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                disabled={!state.on}
                value={state[field.field]}
                onChange={(event) => set({ ...state, [field.field]: event.target.value })}
              />
              {field.unit ? <i>{field.unit}</i> : null}
            </span>
          </label>
        ))}
      </div>
      <p className="kp-exp-hint">{hint}</p>
    </div>
  );

  return (
    <div className="kp-calc">
      <div className="kp-seg" role="group" aria-label="Hesap yönü">
        <button type="button" className={mode === "hedef" ? "on" : undefined} onClick={() => setMode("hedef")}>
          Hedefim var, fiyatı bul
        </button>
        <button type="button" className={mode === "fiyat" ? "on" : undefined} onClick={() => setMode("fiyat")}>
          Fiyatım belli, kârı göster
        </button>
      </div>

      <div className="kp-calc-grid">
        <div className="kp-panelbox kp-calc-in">
          <h2>Ürün</h2>
          <label className="kp-exp-f">
            <span>Alış fiyatı</span>
            <span className="kp-exp-inp">
              <input type="text" inputMode="decimal" value={buy} onChange={(event) => setBuy(event.target.value)} />
              <i>₺</i>
            </span>
          </label>
          <label className="kp-exp-f">
            <span>Alış KDV durumu</span>
            <select value={buyMode} onChange={(event) => setBuyMode(event.target.value as BuyVatMode)}>
              {BUY_MODES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>
          <div className="kp-calc-two">
            <label className="kp-exp-f">
              <span>Alış KDV</span>
              <select value={buyVat} onChange={(event) => setBuyVat(event.target.value)}>
                {["0", "1", "10", "20"].map((rate) => (
                  <option key={rate} value={rate}>{`%${rate}`}</option>
                ))}
              </select>
            </label>
            <label className="kp-exp-f">
              <span>Satış KDV</span>
              <select value={sellVat} onChange={(event) => setSellVat(event.target.value)}>
                {["1", "10", "20"].map((rate) => (
                  <option key={rate} value={rate}>{`%${rate}`}</option>
                ))}
              </select>
            </label>
          </div>

          {mode === "hedef" ? (
            <>
              <h2 className="kp-calc-h2">Hedef</h2>
              <div className="kp-chips">
                {TARGETS.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    className={target === entry.key ? "on" : undefined}
                    onClick={() => setTarget(entry.key)}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
              <label className="kp-exp-f">
                <span>{targetMeta.label} hedefim</span>
                <span className="kp-exp-inp">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={targetValue}
                    onChange={(event) => setTargetValue(event.target.value)}
                  />
                  <i>{targetMeta.unit}</i>
                </span>
              </label>
              <p className="kp-exp-hint">{targetMeta.hint}</p>
              <label className="kp-exp-f">
                <span>Fiyat nasıl bitsin</span>
                <select value={round} onChange={(event) => setRound(event.target.value as RoundMode)}>
                  {ROUNDS.map((entry) => (
                    <option key={entry.key} value={entry.key}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <h2 className="kp-calc-h2">Satış</h2>
              <label className="kp-exp-f">
                <span>Satış fiyatı (KDV dahil)</span>
                <span className="kp-exp-inp">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="örn. 899"
                    value={sellPrice}
                    onChange={(event) => setSellPrice(event.target.value)}
                  />
                  <i>₺</i>
                </span>
              </label>
              <p className="kp-exp-hint">Müşterinin ödediği tutarı yaz; KDV&apos;yi motor ayırır.</p>
            </>
          )}
        </div>

        <div className="kp-calc-out">
          {"error" in outcome ? (
            <div className="kp-calc-hero err">
              <p>{outcome.error}</p>
            </div>
          ) : (
            <>
              <div className={`kp-calc-hero${outcome.result.net < 0 ? " neg" : ""}`}>
                <span className="l">{mode === "hedef" ? "Satış fiyatın (KDV dahil)" : "Net kâr / adet"}</span>
                <b className="v">{money(mode === "hedef" ? outcome.price : outcome.result.net)}</b>
                <span className="s">
                  {mode === "hedef"
                    ? `Adet başına net kâr ${money(outcome.result.net)}`
                    : `KDV hariç satış ${money(outcome.result.netSales)}`}
                </span>
              </div>

              <div className="kp-calc-mini">
                <div>
                  <span>Marj</span>
                  <b className={outcome.result.margin < 0 ? "kp-neg" : undefined}>{percent(outcome.result.margin * 100)}</b>
                </div>
                <div>
                  <span>Markup</span>
                  <b className={outcome.result.markup < 0 ? "kp-neg" : undefined}>{percent(outcome.result.markup * 100)}</b>
                </div>
                <div>
                  <span>Başabaş fiyat</span>
                  <b>{outcome.be === null ? "—" : money(outcome.be)}</b>
                </div>
                <div>
                  <span>{outcome.result.payableVat < 0 ? "Devreden KDV" : "Ödenecek KDV"}</span>
                  <b>{money(Math.abs(outcome.result.payableVat))}</b>
                </div>
              </div>

              <div className="kp-panelbox kp-calc-ads">
                <h2>Reklam sınırın</h2>
                <p>
                  Bu fiyatta sipariş başına en fazla{" "}
                  <b className={outcome.ad.maxPerOrder > 0 ? "kp-pos" : "kp-neg"}>
                    {money(Math.max(outcome.ad.maxPerOrder, 0))}
                  </b>{" "}
                  reklam harcayabilirsin — üstü zarar.{" "}
                  {outcome.ad.breakEvenRoas !== null ? (
                    <>
                      Başabaş ROAS:{" "}
                      <b>
                        {new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(outcome.ad.breakEvenRoas)}
                      </b>{" "}
                      — Meta bunun altını getiriyorsa para yakıyorsun.
                    </>
                  ) : (
                    <b className="kp-neg">Bu rakamlarla ürün reklamsız bile zararda.</b>
                  )}
                </p>
              </div>

              <details className="kp-panelbox kp-rcpt">
                <summary>Kalem kalem döküm</summary>
                <div className="kp-rcpt-rows">
                  <div className="r">
                    <span>Satış fiyatı (KDV dahil)</span>
                    <span>{money(outcome.result.price)}</span>
                  </div>
                  <div className="r">
                    <span>Satış KDV&apos;si (tahsilat, gelir değil)</span>
                    <span>{money(-outcome.result.salesVat)}</span>
                  </div>
                  <div className="r sub">
                    <span>KDV hariç satış</span>
                    <span>{money(outcome.result.netSales)}</span>
                  </div>
                  <div className="r">
                    <span>Ürün maliyeti (KDV hariç)</span>
                    <span>{money(-outcome.result.productCost)}</span>
                  </div>
                  {outcome.result.lines.map((line) => (
                    <div className="r" key={line.key}>
                      <span>{line.label}</span>
                      <span>{money(-line.net)}</span>
                    </div>
                  ))}
                  <div className="r sub">
                    <span>Vergi öncesi kâr</span>
                    <span>{money(outcome.result.preTax)}</span>
                  </div>
                  <div className="r">
                    <span>Gelir vergisi (tahmini)</span>
                    <span>{money(-outcome.result.incomeTax)}</span>
                  </div>
                  <div className="r total">
                    <span>Net kâr</span>
                    <span className={outcome.result.net < 0 ? "kp-neg" : "kp-pos"}>{money(outcome.result.net)}</span>
                  </div>
                  <div className="r note">
                    <span>E-ticaret stopajı (mahsup edilir)</span>
                    <span>{money(outcome.result.withholding)}</span>
                  </div>
                  <div className="r note">
                    <span>İndirilecek KDV</span>
                    <span>{money(outcome.result.deductibleVat)}</span>
                  </div>
                </div>
                <p className="kp-exp-hint">
                  Stopaj kârdan düşülmez: ödeme kuruluşu peşin keser, yıl sonunda gelir vergisinden mahsup edilir.
                  Nakit akışını etkiler, kârı etkilemez.
                </p>
              </details>
            </>
          )}
        </div>
      </div>

      <div className="kp-panelbox kp-calc-set">
        <button type="button" className="kp-calc-settoggle" onClick={() => setShowSettings((open) => !open)}>
          <span>Giderler ve vergiler</span>
          <i>{showSettings ? "Gizle" : "Düzenle"}</i>
        </button>
        {showSettings ? (
          <div className="kp-exp-list">
            {expenseRow("payment", "Ödeme komisyonu", payment, setPayment, [
              { field: "value", label: "Oran", unit: "%" },
              { field: "extra", label: "İşlem başı", unit: "₺" },
              { field: "vat", label: "KDV", unit: "%" },
            ], "Sanal pos ya da ödeme kuruluşu. Sözleşmendeki oranı yaz, varsayılanı değil.")}
            {expenseRow("shipping", "Kargo", shipping, setShipping, [
              { field: "value", label: "Tutar", unit: "₺" },
              { field: "vat", label: "KDV", unit: "%" },
            ], "Sipariş başına SENİN ödediğin tutar, KDV dahil.")}
            {expenseRow("packaging", "Paketleme", packaging, setPackaging, [
              { field: "value", label: "Tutar", unit: "₺" },
              { field: "vat", label: "KDV", unit: "%" },
            ], "Koli, bant, etiket. KDV dahil.")}
            {expenseRow("ads", "Reklam", ads, setAds, [
              { field: "value", label: "Pay", unit: "%" },
              { field: "vat", label: "KDV", unit: "%" },
            ], "Satış tutarının yüzdesi olarak reklam bütçen. Bilmiyorsan boş bırakma, tahmin yaz — sıfır yazmak kârı olduğundan büyük gösterir.")}
            {expenseRow("returns", "İade / iptal payı", returns, setReturns, [
              { field: "value", label: "Pay", unit: "%" },
            ], "KDV hariç satışa göre beklenen iade kaybı. Kapıda ödemede bu oran yüksektir.")}
            {expenseRow("overhead", "Sabit giderler", overhead, setOverhead, [
              { field: "value", label: "Aylık gider", unit: "₺" },
              { field: "extra", label: "Aylık adet", unit: "" },
              { field: "vat", label: "KDV", unit: "%" },
            ], "Muhasebeci, hosting, paket programı gibi aylık giderin ürün başına payı: aylık gider ÷ aylık satış adedi.")}
            {expenseRow("withholding", "E-ticaret stopajı", withholding, setWithholding, [
              { field: "value", label: "Oran", unit: "%" },
            ], "Ödeme kuruluşu KDV hariç satıştan peşin keser. Kapıda ödeme ve doğrudan havale satışlarında kesilmez.")}
            <div className={`kp-exp${incomeTax.on ? "" : " off"}`}>
              <label className="kp-exp-sw">
                <input
                  type="checkbox"
                  checked={incomeTax.on}
                  onChange={(event) => setIncomeTax({ ...incomeTax, on: event.target.checked })}
                />
                <span>Gelir vergisi (tahmini)</span>
              </label>
              <div className="kp-exp-fields">
                <label className="kp-exp-f">
                  <span>Yıllık kâr dilimin</span>
                  <select
                    disabled={!incomeTax.on}
                    value={incomeTax.value}
                    onChange={(event) => setIncomeTax({ ...incomeTax, value: event.target.value })}
                  >
                    {TAX_BRACKETS.map((bracket) => (
                      <option key={bracket.value} value={bracket.value}>
                        {bracket.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="kp-exp-hint">
                2026 ücret dışı gelir tarifesi. Kapatırsan hedef ve kâr vergi öncesi hesaplanır.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
