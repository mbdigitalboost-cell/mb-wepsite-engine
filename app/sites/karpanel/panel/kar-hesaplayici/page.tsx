import { ProfitCalculator } from "./calculator";

/** [karpanel] Kâr hesaplayıcı — ürün başlamadan önce "girmeye değer mi?" sorusu. */
export default function KarpanelCalculatorPage() {
  return (
    <div>
      <h1>Kâr hesaplayıcı</h1>
      <p className="kp-lead">
        Ürünü satmaya başlamadan önce hesabını gör: iade oranı ve reklam dahil sipariş başı net, başabaş reklam maliyeti ve ROAS.
        Hiçbir şey kaydedilmez — rahatça dene.
      </p>
      <div style={{ marginTop: 18 }}>
        <ProfitCalculator />
      </div>
    </div>
  );
}
