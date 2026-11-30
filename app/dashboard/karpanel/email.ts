import "server-only";

/**
 * [panel] Kârdayım adına e-posta — PANEL çalışma zamanından gönderim
 * (onay/hoş geldin). Anahtar RESEND_API_KEY_KARDAYIM: Taktikalp'in
 * RESEND_API_KEY'inden AYRIDIR ve yalnız kardayim.com'dan gönderebilir
 * (izolasyon kural 8: e-posta göndereni site başına).
 * Not: şablon lib/sites/karpanel/email.ts'tekiyle aynı görünümdedir ama
 * bilerek KOPYADIR — panel modülü site klasöründen import edemez.
 */

const FROM = "Kârdayım <no-reply@kardayim.com>";
const ORIGIN = "https://www.kardayim.com";

export interface KardayimPanelEmail {
  to: string;
  subject: string;
  heading: string;
  paragraphs: string[];
  cta?: { label: string; url: string };
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function render(email: KardayimPanelEmail): string {
  const paragraphs = email.paragraphs
    .map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#2b2e3a;">${escapeHtml(p)}</p>`)
    .join("");
  const cta = email.cta
    ? `<a href="${escapeHtml(email.cta.url)}" style="display:inline-block;background:#17181d;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px;margin-top:4px;">${escapeHtml(email.cta.label)}</a>`
    : "";
  return `<!doctype html><html lang="tr"><body style="margin:0;padding:0;background:#f6f6f7;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6f7;padding:28px 12px;"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;">
      <tr><td style="background:#101114;padding:18px 26px;">
        <span style="display:inline-block;width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,#e5c585,#b98d3e);color:#1a1409;font:700 16px/26px Arial,sans-serif;text-align:center;vertical-align:middle;">K</span>
        <span style="color:#ffffff;font:700 19px Arial,sans-serif;vertical-align:middle;margin-left:9px;">Kârdayım</span>
      </td></tr>
      <tr><td style="padding:26px;font-family:Arial,Helvetica,sans-serif;">
        <h1 style="margin:0 0 14px;font-size:20px;color:#191c2b;">${escapeHtml(email.heading)}</h1>
        ${paragraphs}
        ${cta}
      </td></tr>
      <tr><td style="padding:16px 26px 22px;font-family:Arial,sans-serif;font-size:12px;color:#8b8f9c;border-top:1px solid #eeeef1;">
        Kârdayım — e-ticaretin kâr paneli · <a href="${ORIGIN}" style="color:#8b8f9c;">kardayim.com</a>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
}

export async function sendKardayimEmailFromPanel(email: KardayimPanelEmail): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY_KARDAYIM;
  if (!apiKey) {
    console.error("[panel-kardayim-email] RESEND_API_KEY_KARDAYIM tanımlı değil.");
    return false;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [email.to], subject: email.subject, html: render(email) }),
    });
    if (!response.ok) {
      console.error("[panel-kardayim-email] Resend hata:", response.status, await response.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error("[panel-kardayim-email] gönderim hatası:", error);
    return false;
  }
}
