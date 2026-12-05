import { ProfitCalculator } from "./calculator";

/** [karpanel] Kâr hesaplayıcı — "bu fiyata satarsam ne kalır?" ve tersi. */
export default function KarpanelCalculatorPage() {
  return (
    <div>
      <div className="kp-pagehead">
        <div>
          <h1>Kâr hesaplayıcı</h1>
          <p className="kp-lead">
            İki yönlü çalışır: hedef marjını yaz, fiyatı söylesin — ya da fiyatını yaz, cebinde ne kaldığını göstersin.
            KDV, stopaj ve gelir vergisi dahil. Girdiğin hiçbir rakam kaydedilmez.
          </p>
        </div>
      </div>
      <ProfitCalculator />
    </div>
  );
}
