import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { formatTry, parseKarpanelPricing, singleAnalysisPrice } from "@/lib/sites/karpanel/pricing";
import { karpanelMarketLabel } from "@/lib/sites/karpanel/markets";
import { AnalysisRequestForm } from "./request-form";
import { PanelEmpty } from "../empty";

/**
 * [karpanel] Pazar Radarı — rakip/ürün analizi talebi.
 * Müşteri adresi verir, kredi sunucuda düşer, rapor hazır olunca burada
 * "Raporu aç" olarak görünür (mail de gider).
 *
 * Kullanıcı isteği (2026-12-01): "analizde ne kadar para ödeyeceğini
 * bilmiyor, kısa öz açıklama ve örneklendirme olsun". Bu yüzden sayfa
 * talep formundan ÖNCE şunları gösterir: raporda ne çıktığı, örnek
 * parçalar ve fiyat. Fiyatlar karpanel.settings'ten gelir (koda sabit
 * yazılmaz); settings okunamazsa fiyat hiç gösterilmez.
 */

const STATUS_PILL: Record<string, [label: string, cls: string]> = {
  pending: ["Sırada", "kp-st-h"],
  processing: ["Hazırlanıyor", "kp-st-k"],
  done: ["Hazır", "kp-st-t"],
  rejected: ["Yapılamadı", "kp-st-i"],
};

/**
 * Raporun bölümleri — üreticinin ürettiğiyle birebir aynı olmalı.
 * `inLite`: Lite analizde de çıkar mı (kullanıcı kararı 2026-12-01 — Lite
 * karar vermeye yeter: karar kartı + rakibin teklifi + fiyat özeti).
 */
const REPORT_PARTS: { title: string; detail: string; inLite: boolean }[] = [
  { title: "Karar kartı", detail: "En üstte tek cümlelik karar: GİR / TEST ET / İZLE / GİRME ve gerekçesi.", inLite: true },
  { title: "Rakibin teklifi", detail: "Fiyat, paket indirimi, hediye, kargo, iade — hepsi tabloda yan yana.", inLite: true },
  { title: "Birim ekonomisi", detail: "Sipariş başına en fazla ne kadar reklam harcayabilirsin ve başabaş ROAS kaç.", inLite: true },
  { title: "Reklam analizi", detail: "Kaç reklam dönüyor, kaç farklı açı deneniyor, metinlerinde ne diyorlar.", inLite: false },
  { title: "Kazanan video çözümü", detail: "Rakibin reklam videosunun konuşması çıkarılır; hangi sırayla ikna ettiği yazılır.", inLite: false },
  { title: "Kreatif paketi", detail: "10 hook, 3 sahne sahne video senaryosu, 3 reklam metni, 2 görsel brief'i.", inLite: false },
  { title: "Oyun planı", detail: "Test bütçesi ve TL cinsinden kesme kuralları: ne zaman kapat, ne zaman büyüt.", inLite: false },
  { title: "Zayıf noktalar", detail: "Rakibin açıkları: şişirilmiş yorum, çelişkili garanti, eksik yasal sayfa, boş açılar.", inLite: false },
];

export default async function KarpanelMarketRadarPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const [ledgerResult, requestsResult, settingsResult] = await Promise.all([
    kp.from("credit_ledger").select("delta").eq("tenant_id", tenantId),
    kp
      .from("analysis_requests")
      .select("id, url, kind, market, status, credit_cost, report_path, admin_note, created_at, completed_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(50),
    kp.from("settings").select("key, value").in("key", ["abonelik", "kredi_paketleri", "kredi_kurallari"]),
  ]);

  const balance = (ledgerResult.data ?? []).reduce((sum, entry) => sum + entry.delta, 0);
  const requests = requestsResult.data ?? [];
  const pricing = parseKarpanelPricing(settingsResult.data);
  const singlePrice = singleAnalysisPrice(pricing);

  return (
    <div>
      <h1>Pazar Radarı</h1>
      <p className="kp-lead">
        Rakibinin sitesini ya da aklındaki ürünün adresini ver, <b>hangi pazarda bakacağımızı seç</b> — Türkiye, ABD ya da
        Avrupa. O pazarın reklam kütüphanesini, siteyi ve rakipleri tarayıp sana tek sayfalık bir karar raporu hazırlıyoruz:
        <b>girmeye değer mi, rakip ne yapıyor, sen nasıl kazanırsın.</b> Hesaplar o pazarın parasıyla ve vergi/kargo modeliyle
        yapılır. Sonunda çekime hazır kreatifler de veriyoruz — hook&apos;lar, video senaryoları, reklam metinleri.
      </p>

      <div className="kp-kpis">
        <div className="kp-kpi">
          <div className="l">Kredi bakiyen</div>
          <div className={`v ${balance <= 0 ? "kp-neg" : ""}`}>{balance}</div>
        </div>
        <div className="kp-kpi">
          <div className="l">Derin analiz</div>
          <div className="v">{singlePrice === null ? "1 kredi" : formatTry(singlePrice)}</div>
        </div>
        <div className="kp-kpi">
          <div className="l">Aylık Lite (dahil)</div>
          <div className="v">{pricing.monthlyLite}</div>
        </div>
        <div className="kp-kpi">
          <div className="l">Günlük derin hakkı</div>
          <div className="v">{pricing.dailyDeep}</div>
        </div>
      </div>

      <div className="kp-panelbox">
        <h2>Raporda ne çıkıyor?</h2>
        <p style={{ margin: "0 0 12px", color: "#5d6476", fontSize: 14 }}>
          <b>Lite</b> kararı vermene yeter (aboneliğe dahil). <b>Derin</b> analiz bunun üstüne rakibin reklamlarını çözer ve sana
          çekime hazır kreatifleri verir.
        </p>
        <div className="kp-radar-parts">
          {REPORT_PARTS.map((part) => (
            <div key={part.title} className="kp-radar-part">
              <div className="kp-radar-head">
                <b>{part.title}</b>
                <span className={`kp-radar-tier ${part.inLite ? "both" : "deep"}`}>{part.inLite ? "Lite + Derin" : "Derin"}</span>
              </div>
              <span>{part.detail}</span>
            </div>
          ))}
        </div>

        <details className="kp-radar-sample">
          <summary>Örnek: rapordan parçalar</summary>
          <div className="kp-sample-card">
            <span className="kp-sample-verdict">KARAR: TEST ET</span>
            <p style={{ margin: "10px 0 0" }}>
              Bu nişte kapıda ödemeyle çalışan doğrudan rakip görünmüyor; ürünün marjı sipariş başına ~450 ₺ reklam taşıyor.
              Önce sayfadaki yorum eksiğini kapat, sonra üç açıyla test et.
            </p>
            <div className="kp-sample-kpis">
              <div><span>Maks CPA</span><b>~446 ₺</b></div>
              <div><span>Başabaş ROAS</span><b>~2,24</b></div>
              <div><span>Aktif rakip reklam</span><b>0</b></div>
            </div>
          </div>
          <p className="kp-sub" style={{ margin: "12px 0 6px" }}><b>Kreatif paketinden örnek hook&apos;lar:</b></p>
          <ul className="kp-sample-hooks">
            <li>&quot;Metroda çantamı öne alma alışkanlığımı bu bitirdi.&quot;</li>
            <li>&quot;Şarjım %4&apos;ken çantamı açmadan telefonumu şarj ettim.&quot;</li>
            <li>&quot;Bu ürünün bir özelliği var ki görünce &apos;bu niye her üründe yok&apos; diyeceksin.&quot;</li>
          </ul>
          <p className="kp-sub" style={{ margin: "10px 0 0" }}>
            Yukarıdakiler biçimi göstermek için konulmuş temsili parçalardır; senin raporun kendi ürünün ve kendi rakiplerin
            üzerinden, gerçek verilerle yazılır.
          </p>
        </details>
      </div>

      <div className="kp-panelbox">
        <h2>Ne kadar?</h2>
        {pricing.creditPacks.length > 0 ? (
          <>
            <p style={{ margin: "0 0 12px", color: "#5d6476", fontSize: 14 }}>
              Bir <b>derin analiz = 1 kredi</b>. Paket aldıkça analiz başına düşen tutar iner.
            </p>
            <table className="kp-table" style={{ maxWidth: 520 }}>
              <thead>
                <tr>
                  <th>Paket</th>
                  <th style={{ textAlign: "right" }}>Tutar</th>
                  <th style={{ textAlign: "right" }}>Analiz başına</th>
                </tr>
              </thead>
              <tbody>
                {pricing.creditPacks.map((pack) => (
                  <tr key={pack.qty}>
                    <td>{pack.qty} kredi</td>
                    <td className="kp-num" style={{ textAlign: "right", fontWeight: 600 }}>{formatTry(pack.priceTry)}</td>
                    <td className="kp-num" style={{ textAlign: "right" }}>{formatTry(Math.round(pack.perAnalysisTry * 100) / 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p style={{ margin: 0, color: "#5d6476", fontSize: 14 }}>
            Güncel kredi fiyatları için Talepler&apos;den bize yaz.
          </p>
        )}
        <ul style={{ margin: "14px 0 0", paddingLeft: 18, color: "#3c3f46", fontSize: 14, lineHeight: 1.8 }}>
          <li><b>Lite analiz aboneliğe dahil:</b> ayda {pricing.monthlyLite} tane, kredi düşmez.</li>
          <li>Fiyatlara <b>KDV dahildir</b> — ödeyeceğin tutar budur.</li>
          <li>Aynı adres <b>{pricing.cacheDays} gün</b> içinde tekrar istenirse kredi düşmez.</li>
          <li>Analiz yapılamazsa (siteye ulaşılamadı vb.) <b>kredin iade edilir</b>.</li>
          <li>Kredi yüklemek için <a href="/panel/talepler" style={{ fontWeight: 600 }}>Talepler</a>&apos;den yaz — saniyesinde tanımlanır.</li>
        </ul>
      </div>

      <div className="kp-panelbox">
        <h2>Yeni analiz talebi</h2>
        <AnalysisRequestForm singlePriceLabel={singlePrice === null ? null : formatTry(singlePrice)} />
      </div>

      <div className="kp-panelbox" style={{ overflowX: "auto" }}>
        <h2>Taleplerin</h2>
        {requests.length === 0 ? (
          <PanelEmpty title="Henüz analiz istemedin.">
            Yukarıdan bir ürün ve pazar seç; rakipler, fiyat aralığı ve talebin ne durumda olduğu çıkarılıp buraya
            düşsün. İstediğin analizler burada listelenir.
          </PanelEmpty>
        ) : (
          <table className="kp-table" style={{ minWidth: 720 }}>
            <thead>
              <tr><th>Tarih</th><th>Adres</th><th>Pazar</th><th>Tür</th><th style={{ textAlign: "right" }}>Kredi</th><th>Durum</th><th>Rapor</th></tr>
            </thead>
            <tbody>
              {requests.map((request) => {
                const [label, cls] = STATUS_PILL[request.status] ?? ["?", "kp-st-x"];
                return (
                  <tr key={request.id}>
                    <td className="kp-num">{request.created_at.slice(0, 10)}</td>
                    <td style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{request.url}</td>
                    <td>{karpanelMarketLabel(request.market)}</td>
                    <td>{request.kind === "deep" ? "Derin" : "Lite"}</td>
                    <td className="kp-num" style={{ textAlign: "right" }}>{request.credit_cost}</td>
                    <td>
                      <span className={`kp-pill ${cls}`}>{label}</span>
                      {request.status === "rejected" && request.admin_note ? (
                        <span className="kp-sub" style={{ display: "block", marginTop: 4 }}>{request.admin_note}</span>
                      ) : null}
                    </td>
                    <td>
                      {request.status === "done" && request.report_path ? (
                        <a className="kp-btn kp-sm" href={request.report_path} target="_blank" rel="noopener noreferrer">Raporu aç</a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
