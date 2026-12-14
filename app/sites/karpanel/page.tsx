import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadPublicKarpanelPricing } from "@/lib/sites/karpanel/pricing-server";
import { formatTry, singleAnalysisPrice } from "@/lib/sites/karpanel/pricing";
import { KARPANEL_MARKETS } from "@/lib/sites/karpanel/markets";
import { LandingNav } from "./landing-nav";

/**
 * [karpanel] Tanıtım sayfası.
 *
 * 2026-12-05 ikinci tur (kullanıcı: "ana sayfada tam neyiz ne değiliz ne
 * sunuyoruz, biri girdiğinde tamamen neden alması gerektiğine ikna olmalı").
 * Önceki sürümün eksiği içerikti, biçim değil: ÜRÜNÜ HİÇ GÖSTERMİYORDU ve
 * Türkiye'ye özel asıl koz olan Red Kalkanı sayfada yoktu.
 *
 * Sayfanın argümanı: yabancı kâr takip araçları (TrueProfit, BeProfit,
 * Lifetimely) kartla peşin ödenen pazarlar için yazılmış; kapıda ödeme
 * komisyonunu, teslim edilmemeyi, iadenin çift kargosunu bilmiyorlar.
 * Kapıda ödemeyle çalışan bir satıcı onlarda YANLIŞ kâr görür.
 *
 * Kurallar (değişmedi):
 * - Fiyatlar karpanel.settings'ten; okunamazsa rakam YAZILMAZ.
 * - Müşteri yorumu / "X mutlu müşteri" / logo duvarı YOK — ürün yeni,
 *   olmayan kanıt uydurulmaz. Kanıtın yerini ürünün kendisi ve açık
 *   matematik alır.
 * - Panel görselleri TEMSİLİ veriyle yeniden çizilir (kullanıcı kararı
 *   2026-12-05): gerçek müşteri verisi herkese açık sayfaya konmaz.
 * - Rakip fiyatları [Veri]: kendi sitelerinde/Shopify App Store'da yazan
 *   başlangıç fiyatları, Aralık 2026. Kaynak sayfanın altında.
 */

const SITE_DESC =
  "Shopify siparişlerin, kargo durumun ve Meta reklam harcaman tek panelde birleşir; sipariş başına gerçek net kârını hiçbir şey girmeden görürsün. Kapıda ödemeyi bilen tek kâr paneli.";

export const metadata: Metadata = {
  title: "Kârdayım — e-ticarette gerçek net kârını gör",
  description: SITE_DESC,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "tr_TR",
    url: "/",
    siteName: "Kârdayım",
    title: "Kârdayım — e-ticarette gerçek net kârını gör",
    description: SITE_DESC,
    images: [{ url: "/sites/karpanel/og.png", width: 1200, height: 630, alt: "Kârdayım — e-ticaretin kâr paneli" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kârdayım — e-ticarette gerçek net kârını gör",
    description: SITE_DESC,
    images: ["/sites/karpanel/og.png"],
  },
};

const STEPS: { title: string; detail: string }[] = [
  {
    title: "Mağazanı bağla",
    detail:
      "Shopify'da Ayarlar → Bildirimler → Webhook&apos;lar'a panelin verdiği adresi yapıştır. API anahtarı yok, uygulama kurulumu yok. Siparişler o andan sonra kendiliğinden düşer.",
  },
  {
    title: "Kargo ve reklamı tak",
    detail:
      "Basit Kargo webhook'u teslim ve iadeleri kesinleştirir. Meta erişim belirtecini bir kez yapıştırırsın, reklam harcaman her sabah kendiliğinden gelir.",
  },
  {
    title: "Ürün maliyetini bir kez gir",
    detail:
      "Gerisi otomatik. Excel'den toplu da yükleyebilirsin. Bu adımdan sonra tablo doldurmak diye bir iş kalmıyor.",
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Zaten Excel tutuyorum, farkı ne?",
    a: "Excel'de iade geri yazılmaz, teslim edilmemiş sipariş satılmış sayılır ve reklam harcaması gün bazlı kalır. Üçü birden kârı olduğundan büyük gösterir. Kârdayım bunları sipariş bazında eşleştirir ve sen hiçbir şey girmeden günceller.",
  },
  {
    q: "TrueProfit gibi yabancı uygulamalar var, onlar olmaz mı?",
    a: "Kartla peşin ödeyen pazarlar için iyi araçlar. Ama kapıda ödeme komisyonunu, teslim edilmeyen siparişi ve iadenin çift kargo yükünü hesaplamıyorlar; Basit Kargo'yu da bilmiyorlar. Kapıda ödemeyle çalışıyorsan orada gördüğün kâr yanlış olur.",
  },
  {
    q: "Shopify kullanmıyorum, olur mu?",
    a: "Siparişleri elle de girebilirsin; WhatsApp'tan gelen siparişler için hızlı form var. Şu an otomatik bağlantı Shopify için hazır.",
  },
  {
    q: "Reklam hesabıma erişiyor musunuz?",
    a: "Yalnız okuma. Harcama verisini çekeriz; kampanya açmaz, değiştirmez, durdurmayız.",
  },
  {
    q: "Verilerim ne oluyor?",
    a: "Kendi veritabanımızda, mağazana özel tutulur. Başka müşteriye gösterilmez, satılmaz. Red Kalkanı havuzunda bile ham telefon numarası durmaz — yalnız şifrelenmiş izi. İstersen hesabını kapatırız.",
  },
  {
    q: "Taahhüt var mı?",
    a: "Yok. Abonelik aylık, otomatik çekim yapılmaz, istediğin zaman durdurursun. Deneme süresi kendiliğinden ücrete dönmez — kart istemiyoruz.",
  },
];

/** Rakip fiyatları [Veri] — Aralık 2026, kendi sitelerindeki başlangıç paketi. */
const RIVALS: { name: string; price: string }[] = [
  { name: "TrueProfit", price: "$35 / ay" },
  { name: "BeProfit", price: "$49 / ay" },
  { name: "Lifetimely", price: "$149 / ay" },
];

const COMPARE: { feature: string; us: boolean; them: boolean; note?: string }[] = [
  { feature: "Sipariş başına net kâr", us: true, them: true },
  { feature: "Reklam harcamasını otomatik çeker", us: true, them: true },
  { feature: "Kapıda ödeme komisyonu", us: true, them: false },
  { feature: "Teslim edilmeyen sipariş kârdan düşer", us: true, them: false },
  { feature: "İade = çift kargo", us: true, them: false },
  { feature: "Basit Kargo bağlantısı", us: true, them: false },
  { feature: "Kapıda ödeme reddi havuzu", us: true, them: false, note: "Red Kalkanı" },
  { feature: "Rakip analizi ve kreatif paketi", us: true, them: false, note: "Pazar Radarı" },
  { feature: "Türkçe panel, TL, Türk muhasebesi", us: true, them: false },
];

export default async function KarpanelLandingPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pricing = await loadPublicKarpanelPricing();
  const analysis = singleAnalysisPrice(pricing);
  const priceLabel = pricing.launchTry ?? pricing.monthlyTry;

  return (
    <div className="kp-land">
      <LandingNav signedIn={Boolean(user)} />

      {/* ---- Hero: ürünün kendisi ---- */}
      {/* ---- Hero: ürün büyük, açık renkli, aşağıdan kırpılarak giriyor ---- */}
      <section className="kp-hero">
        <div className="kp-hero-in">
          <p className="kp-badge">Kapıda ödemeyi hesaba katan tek kâr paneli</p>
          <h1>
            <span className="kp-h1-a">Ciron belli.</span>
            <span className="kp-h1-b">Peki elinde ne kalıyor?</span>
          </h1>
          <p className="kp-hero-sub">
            Shopify siparişlerin, kargo durumun ve Meta reklam harcaman tek yerde birleşir.
            Sipariş başına gerçek net kârını, sen hiçbir tablo doldurmadan görürsün.
          </p>
          <div className="kp-hero-cta">
            <a className="kp-lbtn kp-lbtn-pri kp-lbtn-lg" href="/uye-ol">
              {pricing.demoDays} gün ücretsiz dene
            </a>
            <a className="kp-lbtn kp-lbtn-lg" href="#urun">Önce panele bak</a>
          </div>
          <ul className="kp-hero-facts">
            <li>Kart istemiyoruz</li>
            <li>Deneme kendiliğinden ücrete dönmez</li>
            <li>Kurulum birkaç dakika</li>
          </ul>
        </div>

        {/* Panelin kendisi — geniş, temsili veriyle yeniden çizildi. */}
        <div className="kp-winwrap">
          <div className="kp-win" aria-hidden="true">
            <div className="kp-win-bar"><i /><i /><i /><span>Kârdayım · panel</span></div>
            <div className="kp-win-body">
              <nav className="kp-win-side">
                <b>Kârdayım</b>
                <span>Genel bakış</span>
                <span className="on">Siparişler</span>
                <span>Param Nerede?</span>
                <span>Red Kalkanı</span>
                <span>Pazar Radarı</span>
                <span>İstatistik</span>
                <span>Ürünler</span>
              </nav>
              <div className="kp-win-main">
                <div className="kp-win-kpis">
                  <div><small>Ciro · 30 gün</small><b>184.300 ₺</b></div>
                  <div><small>Net kâr</small><b className="kp-pos">41.820 ₺</b></div>
                  <div><small>Reklam</small><b>52.400 ₺</b></div>
                  <div><small>Kâr marjı</small><b>%22,7</b></div>
                </div>
                <div className="kp-win-split">
                  <div className="kp-win-card">
                    <div className="kp-hc-top">
                      <span className="kp-hc-no">Sipariş #1482 · Ankara</span>
                      <span className="kp-hc-pill">Teslim edildi</span>
                    </div>
                    <div className="kp-hc-rows">
                      <div className="kp-hc-in"><span>Satış</span><b>1.499 ₺</b></div>
                      <div><span>Ürün maliyeti</span><b className="kp-neg">−350 ₺</b></div>
                      <div><span>Kargo</span><b className="kp-neg">−70 ₺</b></div>
                      <div><span>Kapıda ödeme komisyonu</span><b className="kp-neg">−55 ₺</b></div>
                      <div><span>Reklam payı</span><b className="kp-neg">−310 ₺</b></div>
                    </div>
                    <div className="kp-hc-net">
                      <span>Net kâr</span>
                      <b>714 <i>₺</i></b>
                    </div>
                  </div>
                  <div className="kp-win-list">
                    <div className="kp-sh-rows">
                      <div className="h"><span>Son siparişler</span><span>Durum</span><span>Net</span></div>
                      <div><span>#1481 · İzmir</span><span className="wait">Yolda</span><b>~ 690 ₺</b></div>
                      <div><span>#1479 · Van</span><span className="bad">İade</span><b className="kp-neg">−140 ₺</b></div>
                      <div><span>#1477 · Bursa</span><span className="ok">Teslim</span><b className="kp-pos">802 ₺</b></div>
                      <div><span>#1476 · Konya</span><span className="ok">Teslim</span><b className="kp-pos">668 ₺</b></div>
                    </div>
                    <div className="kp-win-bars">
                      {[52, 68, 44, 80, 61, 73, 38, 90, 57, 66, 48, 84].map((h, i) => (
                        <span key={i} className={i === 7 ? "hi" : i > 9 ? "soft" : ""} style={{ height: `${h}%` }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <p className="kp-hero-cap">Panel ekranı, temsili siparişlerle çizildi.</p>
        </div>
      </section>

      {/* ---- Sorun ---- */}
      <section className="kp-sec kp-sec-dark">
        <div className="kp-sec-in">
          <h2>Kapıda ödemede ciro yalan söyler</h2>
          <div className="kp-prob">
            <div>
              <b>İade iki kere kargo demek</b>
              <p>Giden de dönen de cebinden çıkar. Tabloda tek kargo yazıyorsa kârın olduğundan büyük görünür.</p>
            </div>
            <div>
              <b>Teslim edilmeyen sipariş</b>
              <p>Satış sayılıp kârı yazılır, oysa ürün geri gelir. Teslim kesinleşene kadar o kâr tahminden ibarettir.</p>
            </div>
            <div>
              <b>Reklam günlük, kâr sipariş bazlı</b>
              <p>Meta&apos;da harcama görürsün, panelde sipariş. İkisini elle eşleştirmeye çalışmak gün alır.</p>
            </div>
          </div>
          <p className="kp-sec-note">
            Kârdayım bu üçünü de hesaba katar. Teslim edilmemiş siparişin kârını &quot;~&quot; ile tahmini gösterir, kesinleşince günceller.
          </p>
        </div>
      </section>

      {/* ---- Ürünü gör ---- */}
      <section className="kp-sec" id="urun">
        <div className="kp-sec-in">
          <h2>Panelde ne görüyorsun?</h2>
          <p className="kp-sec-lead">
            Üç ekran, günlük işin çoğunu çözüyor. Aşağıdakiler temsili verilerle çizildi; yapı ve hesap birebir panelin kendisi.
          </p>

          <div className="kp-shots">
            <figure className="kp-shot">
              <div className="kp-shot-ui">
                <div className="kp-sh-kpis">
                  <div><small>Ciro</small><b>184.300 ₺</b></div>
                  <div><small>Net kâr</small><b className="kp-pos">41.820 ₺</b></div>
                  <div><small>Reklam</small><b>52.400 ₺</b></div>
                  <div><small>Kâr marjı</small><b>%22,7</b></div>
                </div>
                <div className="kp-sh-bars">
                  {[52, 68, 44, 80, 61, 73, 38, 90, 57, 66, 48, 84].map((h, i) => (
                    <span key={i} className={i === 7 ? "hi" : i > 9 ? "soft" : ""} style={{ height: `${h}%` }} />
                  ))}
                </div>
                <p className="kp-sh-note">Soluk çubuklar: teslimi kesinleşmemiş günler (tahmini).</p>
              </div>
              <figcaption><b>Genel bakış</b> — son 30 günün kârı tek bakışta, tahminler ayrı renkte.</figcaption>
            </figure>

            <figure className="kp-shot">
              <div className="kp-shot-ui">
                <div className="kp-sh-rows">
                  <div className="h"><span>Sipariş</span><span>Durum</span><span>Net kâr</span></div>
                  <div><span>#1482 · Ankara</span><span className="ok">Teslim</span><b className="kp-pos">714 ₺</b></div>
                  <div><span>#1481 · İzmir</span><span className="wait">Yolda</span><b>~ 690 ₺</b></div>
                  <div><span>#1479 · Van</span><span className="bad">İade</span><b className="kp-neg">−140 ₺</b></div>
                  <div><span>#1477 · Bursa</span><span className="ok">Teslim</span><b className="kp-pos">802 ₺</b></div>
                </div>
                <p className="kp-sh-note">İade satırı eksi: giden ve dönen kargo birlikte yazıldı.</p>
              </div>
              <figcaption><b>Siparişler</b> — durumu değiştirdiğin an kâr hesabına işler.</figcaption>
            </figure>

            <figure className="kp-shot">
              <div className="kp-shot-ui">
                <div className="kp-sh-money">
                  <div><small>Hesabında</small><b className="kp-pos">128.400 ₺</b></div>
                  <div><small>Kargoda (tahsilat bekleyen)</small><b>63.900 ₺</b></div>
                  <div><small>İadede kaybedilen</small><b className="kp-neg">9.240 ₺</b></div>
                </div>
                <p className="kp-sh-note">Kâr görünüyor ama hesapta yok mu? Cevabı bu ekranda.</p>
              </div>
              <figcaption><b>Param Nerede?</b> — paranın kesinleşen, yoldaki ve kaybedilen kısmı.</figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ---- Türkiye'ye özel: Red Kalkanı ---- */}
      <section className="kp-sec kp-sec-soft">
        <div className="kp-sec-in kp-shield">
          <div>
            <h2>Red Kalkanı</h2>
            <p className="kp-sec-lead">
              Kapıda ödeme reddi yiyen numaralar bütün Kârdayım mağazalarının <b>ortak havuzunda</b>. Şüpheli bir siparişte
              numarayı sorgularsın; kendi iade ve ulaşılamayanlarını da havuza işlersin.
            </p>
            <p className="kp-sec-lead">
              Bu, tek başına çalışan bir özellik değil: <b>her yeni mağaza kalkanı herkes için büyütüyor.</b> Havuzda ham
              numara durmaz — yalnız şifrelenmiş izi (hash) tutulur.
            </p>
          </div>
          <div className="kp-shield-ui" aria-hidden="true">
            <div className="kp-sh-q">
              <small>Numara sorgula</small>
              <div className="kp-sh-in">05•• ••• •• 47</div>
            </div>
            <div className="kp-sh-hit">
              <b>Havuzda kayıt var</b>
              <span>2 mağazada kapıda ödeme reddi</span>
            </div>
            <p className="kp-sh-note">Temsili sorgu. Karar senin — panel yalnız uyarır.</p>
          </div>
        </div>
      </section>

      {/* ---- Pazar Radarı ---- */}
      <section className="kp-sec" id="radar">
        <div className="kp-sec-in">
          <h2>Pazar Radarı: rakibini çöz, kreatifini al</h2>
          <p className="kp-sec-lead">
            Bir rakip sitesinin adresini verir, pazarı seçersin. O pazarın reklam kütüphanesini ve siteyi tarar, tek sayfalık
            karar raporu çıkarırız: girmeye değer mi, rakip hangi açıları test ediyor, sen nasıl kazanırsın.
          </p>
          <div className="kp-mkts">
            {KARPANEL_MARKETS.map((market) => (
              <div key={market.key}>
                <b>{market.label}</b>
                <span>{market.hint}</span>
              </div>
            ))}
          </div>
          <div className="kp-radar-cols">
            <div>
              <b>Karar raporu</b>
              <ul>
                <li>GİR / TEST ET / GİRME kararı ve gerekçesi</li>
                <li>Rakibin fiyatı, paketleri, hediyesi, iade sözü</li>
                <li>Sipariş başına en fazla ne kadar reklam harcayabilirsin</li>
                <li>Rakip kaç reklam döndürüyor, kaç farklı açı deniyor</li>
              </ul>
            </div>
            <div>
              <b>Kreatif paketi</b>
              <ul>
                <li>8-10 hook — ilk 3 saniyenin cümlesi</li>
                <li>3 video senaryosu, sahne sahne</li>
                <li>3 reklam metni + 2 görsel brief&apos;i</li>
                <li>Rakibin hiç işlemediği boş açılar</li>
              </ul>
            </div>
          </div>
          <p className="kp-sec-note">
            Aboneliğe ayda {pricing.monthlyLite} kısa analiz dahildir.
            {analysis === null ? null : <> Derin analiz {formatTry(analysis)} (1 kredi).</>}
          </p>
        </div>
      </section>

      {/* ---- Yabancı araçlarla karşılaştırma ---- */}
      <section className="kp-sec kp-sec-dark">
        <div className="kp-sec-in">
          <h2>Peki yabancı uygulamalar?</h2>
          <p className="kp-sec-lead">
            TrueProfit, BeProfit, Lifetimely iyi araçlar — ama kartla peşin ödenen pazarlar için yazıldılar. Kapıda ödemeyle
            çalışıyorsan orada gördüğün kâr, gerçek kârın değil.
          </p>
          <div className="kp-cmp-wrap">
            <table className="kp-cmp">
              <thead>
                <tr><th>&nbsp;</th><th>Kârdayım</th><th>Yabancı kâr takip araçları</th></tr>
              </thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row.feature}>
                    <td>
                      {row.feature}
                      {row.note ? <small> · {row.note}</small> : null}
                    </td>
                    <td className="c">{row.us ? <i className="kp-yes" /> : <i className="kp-no" />}</td>
                    <td className="c">{row.them ? <i className="kp-yes" /> : <i className="kp-no" />}</td>
                  </tr>
                ))}
                <tr className="kp-cmp-price">
                  <td>Başlangıç fiyatı</td>
                  <td className="c">{priceLabel === null ? "—" : <b>{formatTry(priceLabel)} / ay</b>}</td>
                  <td className="c">
                    {RIVALS.map((rival) => (
                      <span key={rival.name}>{rival.name} {rival.price}</span>
                    ))}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="kp-sec-note">
            Yabancı fiyatlar Aralık 2026&apos;da kendi sitelerinde yazan başlangıç paketleridir; dolar kuruyla bizim fiyatımızın
            birkaç katına denk gelir.
          </p>
        </div>
      </section>

      {/* ---- Kurulum ---- */}
      <section className="kp-sec kp-sec-soft" id="nasil">
        <div className="kp-sec-in">
          <h2>Üç adımda kurulur</h2>
          <ol className="kp-steps">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="kp-step-n">{index + 1}</span>
                <b>{step.title}</b>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---- Fiyat ---- */}
      <section className="kp-sec" id="fiyat">
        <div className="kp-sec-in">
          <h2>Fiyat</h2>
          <div className="kp-price-card">
            <div className="kp-pc-head">
              <div>
                <b>Panel aboneliği</b>
                <span>Tek mağaza · sınırsız sipariş</span>
              </div>
              {priceLabel !== null ? (
                <div className="kp-pc-amount">
                  {formatTry(priceLabel)}
                  <small>/ ay</small>
                </div>
              ) : null}
            </div>
            {pricing.launchTry !== null && pricing.launchMonths !== null && pricing.monthlyTry !== null ? (
              <p className="kp-pc-launch">
                Lansman fiyatı: ilk {pricing.launchMonths} ay {formatTry(pricing.launchTry)}, sonrasında{" "}
                {formatTry(pricing.monthlyTry)} / ay.
              </p>
            ) : null}
            <ul className="kp-pc-list">
              <li>Shopify, Meta ve Basit Kargo bağlantıları</li>
              <li>Sipariş, kâr, stok, reklam ekranları</li>
              <li>Red Kalkanı havuzu ve şehir istatistiği</li>
              <li>Ayda {pricing.monthlyLite} Lite Pazar Radarı analizi</li>
              <li>{pricing.demoDays} gün ücretsiz deneme, kart istenmez</li>
              <li>Aylık; otomatik çekim yok, istediğin zaman durdurursun</li>
            </ul>
            <a className="kp-lbtn kp-lbtn-pri kp-lbtn-lg kp-pc-cta" href="/uye-ol">Ücretsiz denemeye başla</a>
            <p className="kp-pc-foot">Fiyatlara KDV dahildir.</p>
          </div>
        </div>
      </section>

      {/* ---- SSS ---- */}
      <section className="kp-sec kp-sec-soft">
        <div className="kp-sec-in kp-sec-narrow">
          <h2>Sık sorulanlar</h2>
          <div className="kp-faq">
            {FAQ.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---- Kapanış ---- */}
      <section className="kp-sec kp-cta-end">
        <div className="kp-sec-in kp-sec-narrow">
          <h2>Bu ay gerçekten ne kazandın?</h2>
          <p>Mağazanı bağla, {pricing.demoDays} gün boyunca ücretsiz gör. Beğenmezsen hiçbir şey ödemezsin.</p>
          <div className="kp-hero-cta">
            <a className="kp-lbtn kp-lbtn-pri kp-lbtn-lg" href="/uye-ol">Üye ol</a>
            <a className="kp-lbtn kp-lbtn-lg" href="/giris">Giriş yap</a>
          </div>
        </div>
      </section>

      <footer className="kp-lfoot">
        <div className="kp-lfoot-in">
          <div className="kp-lfoot-brand">
            <span className="kp-dot">K</span>
            <div>
              <b>Kârdayım</b>
              <span>e-ticaretin kâr paneli</span>
            </div>
          </div>
          <nav>
            <a href="/giris">Giriş yap</a>
            <a href="/uye-ol">Üye ol</a>
            <a href="#urun">Panel</a>
            <a href="#radar">Pazar Radarı</a>
            <a href="#fiyat">Fiyat</a>
          </nav>
          <a className="kp-mbb" href="https://www.instagram.com/mbdigitalboost/" target="_blank" rel="noopener">
            <span>Bir <b>MB Digital Boost</b> ürünüdür</span>
            <small>@mbdigitalboost</small>
          </a>
        </div>
      </footer>
    </div>
  );
}
