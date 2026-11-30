import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { RiskAddForm, RiskQueryForm, RiskSyncForm } from "./risk-forms";

/**
 * [karpanel] Red Kalkanı — KârPanel mağazalarının ORTAK risk havuzu.
 * Numaralar yalnız SHA-256 hash olarak saklanır; sorgu "kaç farklı mağazada
 * işaretli" sayısından fazlasını DÖNDÜREMEZ (security-definer risk_count).
 * Hangi mağazanın işaretlediği hiçbir mağazaya gösterilmez.
 */

export default async function KarpanelRiskShieldPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const { data: riskyOrders } = await kp
    .from("orders")
    .select("id, phone")
    .eq("tenant_id", tenantId)
    .not("phone", "is", null)
    .or("status.eq.İade,cod_confirmation.eq.Ulaşılamadı")
    .limit(2000);
  const riskyPhoneCount = new Set((riskyOrders ?? []).map((order) => order.phone?.replace(/\D/g, ""))).size;

  return (
    <div>
      <h1>Red Kalkanı</h1>
      <p className="kp-lead">
        Kapıda ödeme reddi yiyen numaralar tüm KârPanel mağazalarının ortak havuzunda. Şüpheli bir siparişte numarayı sorgula;
        kendi iade/ulaşılamayanlarını da havuza işle ki kalkan herkes için büyüsün. Havuzda ham numara durmaz — yalnız şifrelenmiş izi (hash).
      </p>

      <div className="kp-panelbox">
        <h2>Numara sorgula</h2>
        <RiskQueryForm />
      </div>

      <div className="kp-panelbox">
        <h2>Kendi risklilerini havuza işle</h2>
        <p style={{ color: "#5d6476", margin: "0 0 12px", fontSize: 14 }}>
          Siparişlerinde durumu <b>İade</b> olan ya da kapıda onayı <b>Ulaşılamadı</b> kalan, telefonu girili <b>{riskyPhoneCount}</b> numara var.
        </p>
        <RiskSyncForm />
      </div>

      <div className="kp-panelbox">
        <h2>Elle işaretle</h2>
        <p style={{ color: "#5d6476", margin: "0 0 12px", fontSize: 14 }}>
          Sipariş kaydı olmayan bir numarayı (örn. sahte sipariş denemesi) doğrudan işaretleyebilirsin.
        </p>
        <RiskAddForm />
      </div>
    </div>
  );
}
