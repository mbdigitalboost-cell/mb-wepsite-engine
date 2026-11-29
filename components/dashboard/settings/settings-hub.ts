/**
 * Admin Yenileme Faz 5 — AYARLAR MERKEZİNİN MODELİ (saf; JSX yok,
 * `node --test` ile test edilir): satırlar, gruplar ve durum metinleri.
 *
 * Girdi yalnız ÖZET bilgidir (var/yok, mod, IBAN'ın son 4 hanesi, tutarlar);
 * API anahtarı, token ya da tam IBAN bu modele hiç gelmez. Bir ayar
 * okunamadıysa (`null`) satır "—" gösterir; durum metni uydurulmaz.
 *
 * Satırın görünmesi yetki vermez: her hedef sayfanın kendi `require*`
 * kontrolü yerindedir.
 */
export interface SettingsHubInput {
  /** Platform yöneticisi mi ("Kullanıcılar" satırı yalnız ona görünür). */
  isAdmin: boolean;
  /** `hasLogo`: panelden yüklenmiş logo. `hasFallbackLogo`: yüklenmemiş ama mağaza tasarımıyla (repo yedeği) gelen logo. */
  profile: { hasLogo: boolean; hasFallbackLogo?: boolean; phone: string | null } | null;
  seller: { legalName: string | null; taxNumber: string | null } | null;
  payment: { iyzicoActive: boolean; iyzicoMode: "sandbox" | "live" | null; transferLast4: string | null } | null;
  shipping: { basitKargoConnected: boolean; fee: number | null; freeThreshold: number | null } | null;
  general: { currency: string; locale: string; taxMode: string } | null;
  returns: { enabled: boolean; windowDays: number | null } | null;
  email: { fromEmail: string | null } | null;
  legal: { total: number; unreviewed: number } | null;
  maintenance: { enabled: boolean } | null;
}

export type HubGroup = "Mağaza" | "Satış" | "Yasal ve sistem";
export type HubTone = "ok" | "warn" | "off" | "unknown";

export interface HubRow {
  key: string;
  group: HubGroup;
  label: string;
  description: string;
  href: string;
  status: string;
  tone: HubTone;
}

export const HUB_GROUPS: readonly HubGroup[] = ["Mağaza", "Satış", "Yasal ve sistem"];

/** KDV seçim kutusundaki (settings-form.tsx) Türkçe etiketler. Bilinmeyen değer olduğu gibi yazılır. */
const TAX_MODE_LABELS: Record<string, string> = { included: "Fiyata Dahil", excluded: "Fiyata Dahil Değil" };

type Status = { status: string; tone: HubTone };

const UNKNOWN: Status = { status: "—", tone: "unknown" };

/** ₺ ve tr-TR binlik ayraç, kuruşsuz ("₺2.000"). */
function lira(amount: number): string {
  return `₺${Math.round(amount).toLocaleString("tr-TR", { maximumFractionDigits: 0 })}`;
}

function paymentStatus(payment: NonNullable<SettingsHubInput["payment"]>): Status {
  const iyzico = payment.iyzicoActive ? `iyzico açık (${payment.iyzicoMode === "live" ? "canlı" : "test"})` : "iyzico kapalı";
  const transfer = payment.transferLast4 ? `Havale ••••${payment.transferLast4}` : "Havale kapalı";
  return { status: `${iyzico} · ${transfer}`, tone: payment.iyzicoActive || payment.transferLast4 ? "ok" : "warn" };
}

function shippingStatus(shipping: NonNullable<SettingsHubInput["shipping"]>): Status {
  const parts = [shipping.basitKargoConnected ? "Basit Kargo bağlı" : "Basit Kargo bağlı değil"];
  if (shipping.fee !== null) parts.push(lira(shipping.fee));
  if (shipping.freeThreshold !== null) parts.push(`${lira(shipping.freeThreshold)} üstü ücretsiz`);
  return { status: parts.join(" · "), tone: shipping.basitKargoConnected ? "ok" : "warn" };
}

/** `base`: mağazanın panel kökü (`/dashboard/customers/…/stores/…`). */
export function buildSettingsHub(input: SettingsHubInput, base: string): HubRow[] {
  const rows: HubRow[] = [];
  const add = (key: string, group: HubGroup, label: string, description: string, href: string, state: Status) => {
    rows.push({ key, group, label, description, href, status: state.status, tone: state.tone });
  };

  add(
    "profile",
    "Mağaza",
    "Mağaza bilgileri",
    "Görünen ad, logo, iletişim, sosyal medya",
    `${base}/profile`,
    // Vitrinle aynı çözüm sırası: önce yüklenen logo, yoksa tasarımla gelen, yoksa yok.
    input.profile
      ? input.profile.hasLogo
        ? { status: "Logo yüklü", tone: "ok" }
        : input.profile.hasFallbackLogo
          ? { status: "Logo var (tasarımla geliyor)", tone: "ok" }
          : { status: "Logo yok", tone: "warn" }
      : UNKNOWN,
  );
  add(
    "seller",
    "Mağaza",
    "İşletme / satıcı bilgileri",
    "Unvan, vergi no, adres — yasal metinlerde kullanılır",
    `${base}/seller`,
    input.seller ? (input.seller.legalName?.trim() && input.seller.taxNumber?.trim() ? { status: "Tamam", tone: "ok" } : { status: "Eksik", tone: "warn" }) : UNKNOWN,
  );
  if (input.isAdmin) add("users", "Mağaza", "Kullanıcılar ve yetkiler", "Panele kim girebilir", "/dashboard/users", UNKNOWN);

  add("payment", "Satış", "Ödeme", "Kart (iyzico) ve havale", `${base}/payment`, input.payment ? paymentStatus(input.payment) : UNKNOWN);
  add("shipping", "Satış", "Kargo", "Firma bağlantısı, ücret, ücretsiz kargo sınırı", `${base}/shipping`, input.shipping ? shippingStatus(input.shipping) : UNKNOWN);
  add(
    "general",
    "Satış",
    "Para birimi, dil ve KDV",
    "Fiyatların gösterimi",
    `${base}/settings/general`,
    input.general ? { status: `${input.general.currency} · ${input.general.locale} · ${TAX_MODE_LABELS[input.general.taxMode] ?? input.general.taxMode}`, tone: "ok" } : UNKNOWN,
  );
  add(
    "returns",
    "Satış",
    "İade ayarları",
    "Müşterinin sitede iade/iptal talebi açması",
    `${base}/settings/returns`,
    input.returns
      ? input.returns.enabled
        ? { status: input.returns.windowDays !== null ? `Açık · ${input.returns.windowDays} gün` : "Açık", tone: "ok" }
        : { status: "Kapalı", tone: "off" }
      : UNKNOWN,
  );
  add(
    "email",
    "Satış",
    "E-posta bildirimleri",
    "Müşteriye ve size giden e-postalar",
    `${base}/settings/email`,
    input.email ? (input.email.fromEmail?.trim() ? { status: input.email.fromEmail.trim(), tone: "ok" } : { status: "Ayarlanmadı", tone: "warn" }) : UNKNOWN,
  );

  add(
    "legal",
    "Yasal ve sistem",
    "Yasal metinler",
    "KVKK, mesafeli satış, iade, çerez…",
    `${base}/legal`,
    input.legal
      ? input.legal.unreviewed > 0
        ? { status: `${input.legal.total} metin · ${input.legal.unreviewed} hukukçu kontrolü bekliyor`, tone: "warn" }
        : { status: `${input.legal.total} metin`, tone: "ok" }
      : UNKNOWN,
  );
  add(
    "maintenance",
    "Yasal ve sistem",
    "Bakım modu",
    "Mağazayı geçici olarak ziyaretçiye kapat",
    `${base}/settings/maintenance`,
    input.maintenance ? (input.maintenance.enabled ? { status: "Açık", tone: "warn" } : { status: "Kapalı", tone: "off" }) : UNKNOWN,
  );
  return rows;
}
