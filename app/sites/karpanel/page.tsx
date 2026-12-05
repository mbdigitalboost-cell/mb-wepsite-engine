import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadPublicKarpanelPricing } from "@/lib/sites/karpanel/pricing-server";
import { formatTry, singleAnalysisPrice } from "@/lib/sites/karpanel/pricing";
import { LandingNav } from "./landing-nav";

/**
 * [karpanel] Tanıtım (karşılama) sayfası — kullanıcı isteği 2026-12-05:
 * "giriş ekranında tanıtım için sayfa olsun, sağ üstten kayıt ol giriş yap
 * olsun, ana sayfada ne yaptığımızı tanıtsın".
 *
 * Giriş formu artık /giris'te; burası ziyaretçiye ürünü anlatır.
 * Kurallar:
 * - Fiyatlar karpanel.settings'ten (koda sabit yazılmaz); okunamazsa fiyat
 *   bölümü rakamsız görünür, uydurma rakam YAZILMAZ.
 * - Müşteri yorumu / "X mutlu müşteri" gibi sosyal kanıt YOK: ürün yeni,
 *   olmayan kanıtı uydurmayız (rakip analizlerinde eleştirdiğimiz şey bu).
 * - Sahte kıtlık yok; lansman kontenjanı yalnız settings'te varsa ve
 *   gerçekse yazılır.
 */

const SITE_DESC =
  "Shopify siparişlerin, kargo durumun ve Meta reklam harcaman tek panelde birleşir; sipariş başına gerçek net kârını hiçbir şey girmeden görürsün.";

export const metadata: Metadata = {
  title: "Kârdayım — e-ticarette gerçek net kârını gör",
  description: SITE_DESC,
  // 2026-12-05 arama açıldı: tekil adres (www + kök) ve paylaşım kartı.
  // metadataBase app/layout.tsx'te registry'nin canonicalOrigin'i.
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

const STEPS: { n: string; title: string; detail: string }[] = [
  {
    n: "1",
    title: "Mağazanı bağla",
    detail:
      "Shopify'da Ayarlar → Bildirimler → Webhook'lar'a panelin verdiği adresi yapıştır. API anahtarı, uygulama kurulumu yok. Siparişler o andan sonra kendiliğinden düşer.",
  },
  {
    n: "2",
    title: "Kargo ve reklamı tak",
    detail:
      "Basit Kargo webhook'u teslim ve iadeleri kesinleştirir. Meta erişim belirtecini bir kez yapıştırırsın, reklam harcaman her sabah kendiliğinden gelir.",
  },
  {
    n: "3",
    title: "Kârını izle",
    detail:
      "Ürün maliyetini bir kez girersin. Gerisi otomatik: sipariş başına net kâr, iadenin çift kargo yükü, kapıda ödeme komisyonu — hepsi hesaplanmış.",
  },
];

const FEATURES: { title: string; detail: string }[] = [
  {
    title: "Sipariş başına gerçek kâr",
    detail:
      "Ciro değil, elinde kalan. Ürün maliyeti, kargo, komisyon ve reklam payı düşülmüş haliyle her siparişin yanında.",
  },
  {
    title: "İade ve teslim edilmeme dahil",
    detail:
      "Kapıda ödemenin asıl kamburu bu. İade çift kargo olarak yazılır, teslim edilmemiş sipariş tahmini işaretlenir — kâr şişmez.",
  },
  {
    title: "Reklam harcaması otomatik",
    detail:
      "Meta harcaman her sabah panele düşer. Hangi günün kârı reklamı karşıladı, hangisi karşılamadı — tek bakışta.",
  },
  {
    title: "Kargo durumu kendiliğinden",
    detail:
      "Teslim edildi, iade döndü, yolda. Basit Kargo bildirince sipariş kendiliğinden güncellenir; sen tablo doldurmazsın.",
  },
  {
    title: "Stok ve ürün maliyeti",
    detail:
      "Ürün başına alış ve paketleme maliyeti. SKU eşleşince sipariş kalemleri maliyeti kendiliğinden alır.",
  },
  {
    title: "Mağazan sana özel",
    detail:
      "Her müşteri yalnız kendi verisini görür. Veriler sunucuda mağaza kimliğiyle ayrılır; başka mağazaya gösterilmez.",
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Shopify kullanmıyorum, olur mu?",
    a: "Siparişleri elle de girebilirsin; WhatsApp'tan gelen siparişler için hızlı form var. Şu an otomatik bağlantı Shopify için hazır.",
  },
  {
    q: "Kurulum ne kadar sürüyor?",
    a: "Shopify bağlantısı dört adım, birkaç dakika. Ürün maliyetlerini girmek mağazanın büyüklüğüne göre değişir; Excel'den toplu yükleyebilirsin.",
  },
  {
    q: "Reklam hesabıma erişiyor musunuz?",
    a: "Yalnız okuma. Harcama verisini çekeriz; kampanya açmaz, değiştirmez, durdurmayız.",
  },
  {
    q: "Verilerim ne oluyor?",
    a: "Kendi veritabanımızda, mağazana özel tutulur. Başka müşteriye gösterilmez, satılmaz. İstersen hesabını kapatırız.",
  },
  {
    q: "Taahhüt var mı?",
    a: "Yok. Abonelik aylık, otomatik çekim yapılmaz; istediğin zaman durdurursun.",
  },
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

      {/* ---- Hero ---- */}
      <section className="kp-hero">
        <div className="kp-hero-in">
          <h1>
            <span className="kp-h1-a">Ciron belli.</span>
            <span className="kp-h1-b">Peki elinde ne kalıyor?</span>
          </h1>
          <p className="kp-hero-sub">
            Kârdayım; Shopify siparişlerini, kargo durumunu ve Meta reklam harcamanı tek yerde birleştirir.
            Sipariş başına gerçek net kârını, sen hiçbir tablo doldurmadan gösterir.
          </p>
          <div className="kp-hero-cta">
            <a className="kp-lbtn kp-lbtn-pri kp-lbtn-lg" href="/uye-ol">
              {pricing.demoDays} gün ücretsiz dene
            </a>
            <a className="kp-lbtn kp-lbtn-lg" href="/giris">Giriş yap</a>
          </div>
          <ul className="kp-hero-facts">
            <li>Kart istemiyoruz</li>
            <li>Deneme kendiliğinden ücrete dönmez</li>
            <li>Kurulum birkaç dakika</li>
          </ul>
        </div>

        {/* Ürünün ne yaptığını tek bakışta anlatan temsili kâr kartı.
            Arkadaki iki katman "her sipariş böyle açılır" demek için var. */}
        <div className="kp-hero-stack" aria-hidden="true">
          <div className="kp-hero-card">
            <div className="kp-hc-top">
              <span className="kp-hc-no">Sipariş #1482</span>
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
            <p className="kp-hc-foot">Panelde her sipariş böyle açılır — tahmin değil, bağladığın verilerden.</p>
          </div>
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
              <p>Meta'da harcama görürsün, panelde sipariş. İkisini elle eşleştirmeye çalışmak gün alır.</p>
            </div>
          </div>
          <p className="kp-sec-note">
            Kârdayım bu üçünü de hesaba katar. Teslim edilmemiş siparişin kârını &quot;~&quot; ile tahmini gösterir, kesinleşince günceller.
          </p>
        </div>
      </section>

      {/* ---- Nasıl çalışır ---- */}
      <section className="kp-sec" id="nasil">
        <div className="kp-sec-in">
          <h2>Üç adımda kurulur</h2>
          <div className="kp-steps">
            {STEPS.map((step) => (
              <div className="kp-step" key={step.n}>
                <span className="kp-step-n">{step.n}</span>
                <b>{step.title}</b>
                <p>{step.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- Özellikler ---- */}
      <section className="kp-sec kp-sec-soft">
        <div className="kp-sec-in">
          <h2>Panelde ne var?</h2>
          <div className="kp-feats">
            {FEATURES.map((feature) => (
              <div className="kp-feat" key={feature.title}>
                <b>{feature.title}</b>
                <p>{feature.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- Pazar Radarı ---- */}
      <section className="kp-sec kp-sec-dark" id="radar">
        <div className="kp-sec-in">
          <p className="kp-eyebrow kp-eyebrow-gold">Panele dahil araç</p>
          <h2>Pazar Radarı: rakibini çöz, kreatifini al</h2>
          <p className="kp-sec-lead">
            Bir rakip sitesi ya da aklındaki ürünün adresini verirsin, pazarı seçersin: Türkiye, ABD ya da Avrupa.
            O pazarın reklam kütüphanesini ve siteyi tarar, tek sayfalık karar raporu çıkarırız: girmeye değer mi,
            rakip hangi açıları test ediyor, sen nasıl kazanırsın. Hesaplar o pazarın parasıyla, yanında TL karşılığıyla.
          </p>
          <div className="kp-radar-cols">
            <div>
              <b>Karar raporu</b>
              <ul>
                <li>GİR / TEST ET / GİRME kararı ve gerekçesi</li>
                <li>Rakibin fiyatı, paketleri, hediyesi, iade sözü</li>
                <li>Sipariş başına en fazla ne kadar reklam harcayabilirsin</li>
                <li>Rakibin açıkları: şişirilmiş yorum, çelişkili garanti, boş açılar</li>
              </ul>
            </div>
            <div>
              <b>Kreatif paketi</b>
              <ul>
                <li>10 hook — videonun ilk üç saniyesi</li>
                <li>3 video senaryosu, sahne sahne: süre, görüntü, üst yazı, söz</li>
                <li>3 reklam metni + 3 başlık</li>
                <li>Rakibin kazanan videosunun konuşma çözümü</li>
              </ul>
            </div>
          </div>
          <p className="kp-sec-note">
            Aboneliğe ayda {pricing.monthlyLite} kısa analiz dahildir.
            {analysis ? ` Derin analiz ${formatTry(analysis)} (1 kredi).` : " Derin analiz kredi ile."}
          </p>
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
            <a href="#nasil">Nasıl çalışır</a>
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
