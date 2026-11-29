/**
 * [karpanel] Faz 1 — boş dashboard kabuğu. Kenar menü prototipteki bölüm
 * adlarını taşır ama hepsi "yakında" (route'ları yok); veri ve oturum Faz 2-3'te
 * gelir. Tasarım: docs/karpanel/prototip-v15.html kenar menüsü + boş durum.
 */
const NAV: ReadonlyArray<[label: string, items: readonly string[]]> = [
  ["Takip", ["Genel bakış", "Siparişler", "Alıcılar", "Red Kalkanı", "Param Nerede?", "Kargo ve iade", "İstatistik"]],
  ["Maliyet", ["Ürünler", "Stok", "Reklam harcaması"]],
  ["Araçlar", ["Kampanyalar", "Pazar Radarı", "Rapor", "Kâr hesaplayıcı", "Dosya yükle", "Bağlantılar", "Ayarlar"]],
];

export default function KarpanelDashboard() {
  return (
    <div className="kp-app">
      <aside className="kp-side">
        <div>
          <span className="kp-lg">
            <span className="kp-dot">K</span>KârPanel
          </span>
          <small>MB Digital Boost ürünü</small>
        </div>
        <nav className="kp-nav" aria-label="Menü">
          {NAV.map(([label, items]) => (
            <div key={label} style={{ display: "contents" }}>
              <div className="kp-navlab">{label}</div>
              {items.map((item, index) => (
                <span key={item} className={label === "Takip" && index === 0 ? "kp-on" : undefined}>
                  {item}
                  {label === "Takip" && index === 0 ? null : <i className="kp-soon">yakında</i>}
                </span>
              ))}
            </div>
          ))}
        </nav>
        <div className="kp-sidefoot">
          <a className="kp-mbb" href="https://www.instagram.com/mbdigitalboost/" target="_blank" rel="noopener">
            Bir <b>MB Digital Boost</b> ürünü
          </a>
          <a href="/" style={{ color: "#a6a8ae" }}>
            Çıkış
          </a>
        </div>
      </aside>
      <main className="kp-main">
        <h1>Genel bakış</h1>
        <p className="kp-lead">Mağazanın net kârını sipariş sipariş burada izleyeceksin.</p>
        <div className="kp-empty">
          <b>Panelin kuruluyor</b>
          <span>
            Üyelik, mağaza verisi ve kâr hesabı sırayla bağlanıyor. Hesabın açıldığında bu ekran mağazanın
            rakamlarıyla dolacak.
          </span>
        </div>
      </main>
    </div>
  );
}
