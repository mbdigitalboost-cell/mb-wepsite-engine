import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { SettingsPasswordForm } from "./password-form";

/**
 * [karpanel] Ayarlar — hesap ve abonelik görünümü + şifre değiştirme.
 * Mağaza adı/durumu/abonelik MB panelinden yönetilir (müşteri salt okur);
 * değişiklik için iletişim. Kredi bakiyesi deftere bakar.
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
  const { data: ledger } = await kp.from("credit_ledger").select("delta").eq("tenant_id", tenant.id);
  const balance = (ledger ?? []).reduce((sum, entry) => sum + entry.delta, 0);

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
        <h2>Şifre değiştir</h2>
        <SettingsPasswordForm />
      </div>
    </div>
  );
}
