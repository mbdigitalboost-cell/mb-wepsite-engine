import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { formatTry, parseKarpanelPricing } from "@/lib/sites/karpanel/pricing";
import { SettingsPasswordForm } from "./password-form";

/**
 * [karpanel] Ayarlar — hesap ve abonelik görünümü + şifre değiştirme.
 * Mağaza adı/durumu/abonelik MB panelinden yönetilir (müşteri salt okur);
 * değişiklik için iletişim. Kredi bakiyesi deftere bakar.
 *
 * Kullanıcı isteği (2026-12-01): "aylık abonelik kısmı yok, fiyatları
 * göreceği bir yer yok". Fiyatlar karpanel.settings'ten okunur — koda
 * sabit yazılmaz; settings okunamazsa fiyat GÖSTERİLMEZ.
 */

const STATUS_LABEL: Record<string, string> = {
  demo: "Demo",
  active: "Aktif abonelik",
  frozen: "Donduruldu",
  closed: "Kapalı",
  pending: "Onay bekliyor",
};

export default async function KarpanelSettingsPage() {
  const session = await loadKarpanelSession();
  if (!session?.tenant) return null;
  const tenant = session.tenant;

  const kp = await createKarpanelDataClient();
  const [ledgerResult, settingsResult] = await Promise.all([
    kp.from("credit_ledger").select("delta").eq("tenant_id", tenant.id),
    kp.from("settings").select("key, value").in("key", ["abonelik", "kredi_paketleri", "kredi_kurallari"]),
  ]);
  const balance = (ledgerResult.data ?? []).reduce((sum, entry) => sum + entry.delta, 0);
  const pricing = parseKarpanelPricing(settingsResult.data);

  const rows: [string, string][] = [
    ["Mağaza", tenant.name],
    ["Giriş e-postası", session.user.email ?? "—"],
    ["Rol", session.role === "owner" ? "Sahip" : "Ekip"],
    ["Durum", STATUS_LABEL[tenant.status] ?? tenant.status],
    ["Demo bitişi", tenant.demo_expires_at ? tenant.demo_expires_at.slice(0, 10) : "—"],
    ["Abonelik bitişi", tenant.subscription_until ? tenant.subscription_until.slice(0, 10) : "—"],
    ["Kredi bakiyesi", String(balance)],
  ];

  return (
    <div>
      <h1>Ayarlar</h1>
      <p className="kp-lead">Hesap bilgilerin ve şifren. Mağaza adı, abonelik ve kredi işlemleri için bize yaz — panelden saniyede yapılır.</p>

      <div className="kp-panelbox" style={{ maxWidth: 560 }}>
        <h2>Hesap</h2>
        <table className="kp-table">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <td style={{ color: "#5d6476", width: 160 }}>{label}</td>
                <td style={{ fontWeight: 600 }}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="kp-panelbox" style={{ maxWidth: 560 }}>
        <h2>Abonelik ve fiyatlar</h2>
        {pricing.monthlyTry === null && pricing.creditPacks.length === 0 ? (
          <p style={{ margin: 0, color: "#5d6476", fontSize: 14 }}>
            Güncel fiyatlar için Talepler&apos;den bize yaz.
          </p>
        ) : (
          <>
            {pricing.monthlyTry !== null ? (
              <div className="kp-price-row">
                <div>
                  <b>Panel aboneliği</b>
                  <span className="kp-sub" style={{ display: "block" }}>
                    Sipariş, kâr, stok, reklam ekranları · Shopify/Meta/kargo bağlantıları · ayda {pricing.monthlyLite} Lite analiz
                  </span>
                </div>
                <div className="kp-price-tag">
                  {formatTry(pricing.monthlyTry)}
                  <small>/ ay</small>
                </div>
              </div>
            ) : null}
            {pricing.launchTry !== null && pricing.launchMonths !== null ? (
              <p className="kp-note" style={{ margin: "10px 0 0" }}>
                <b>Lansman fiyatı:</b> ilk {pricing.launchMonths} ay {formatTry(pricing.launchTry)} / ay. Uygunluk için bize yaz.
              </p>
            ) : null}
            {pricing.creditPacks.length > 0 ? (
              <>
                <p style={{ margin: "16px 0 8px", fontWeight: 600, fontSize: 14 }}>
                  Pazar Radarı derin analiz kredileri
                </p>
                <table className="kp-table">
                  <tbody>
                    {pricing.creditPacks.map((pack) => (
                      <tr key={pack.qty}>
                        <td>{pack.qty} kredi</td>
                        <td className="kp-num" style={{ textAlign: "right", fontWeight: 600 }}>{formatTry(pack.priceTry)}</td>
                        <td className="kp-num" style={{ textAlign: "right", color: "#5d6476" }}>
                          {formatTry(Math.round(pack.perAnalysisTry * 100) / 100)} / analiz
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="kp-sub" style={{ margin: "8px 0 0" }}>
                  Bir derin analiz 1 kredidir. <a href="/panel/pazar-radari" style={{ fontWeight: 600 }}>Pazar Radarı</a>&apos;nda
                  raporun içeriğini ve örneğini görebilirsin.
                </p>
              </>
            ) : null}
            <p className="kp-sub" style={{ margin: "14px 0 0" }}>
              Fiyatlara KDV dahildir.
            </p>
            <p className="kp-sub" style={{ margin: "6px 0 0" }}>
              Abonelik başlatma, yenileme ve kredi yükleme için <a href="/panel/talepler" style={{ fontWeight: 600 }}>Talepler</a>&apos;den
              yaz — panelden saniyesinde tanımlanır.
            </p>
          </>
        )}
      </div>

      <div className="kp-panelbox" style={{ maxWidth: 560 }}>
        <h2>Şifre değiştir</h2>
        <SettingsPasswordForm />
      </div>
    </div>
  );
}
