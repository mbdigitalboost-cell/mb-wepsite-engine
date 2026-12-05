"use client";

import { useActionState, useId, useState } from "react";
import { initialPanelFormState } from "../form-state";
import { resetShopifyAction, resyncShopifyAction, saveShopifyKeyAction } from "./actions";

/**
 * [karpanel] Shopify kurulumu — BASİT AKIŞ (prototipteki ekran): müşteri
 * token/uygulama kurmaz; Shopify'ın kendi webhook sayfasından 4 adımda
 * bağlar, yalnız imzalama anahtarını yapıştırır.
 */

const stepStyle: React.CSSProperties = { display: "flex", gap: 10, alignItems: "flex-start" };
const numStyle: React.CSSProperties = {
  flex: "0 0 auto", width: 22, height: 22, borderRadius: "50%", background: "#101114", color: "#fff",
  fontSize: 12, fontWeight: 700, display: "grid", placeItems: "center", marginTop: 2,
};

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div style={stepStyle}>
      <span style={numStyle}>{n}</span>
      <div style={{ fontSize: 14, lineHeight: 1.55 }}>{children}</div>
    </div>
  );
}

export function ShopifySetupForm({ webhookUrl, keySaved, shopDomain }: { webhookUrl: string; keySaved: boolean; shopDomain: string | null }) {
  const [state, formAction, pending] = useActionState(saveShopifyKeyAction, initialPanelFormState);
  const [copied, setCopied] = useState(false);
  const id = useId();
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <Step n={1}>
        Shopify yöneticinde soldan <b>Ayarlar</b> → <b>Bildirimler</b> → <b>Webhook&apos;lar</b>.
        Sayfanın altına in, <b>&quot;Web kancası oluştur&quot;</b> düğmesine bas.
      </Step>

      <Step n={2}>
        Açılan kutuda: olay <b>&quot;Sipariş oluşturma&quot;</b>, biçim <b>JSON</b>. Adres alanına
        aşağıdaki adresi yapıştır — bu adres yalnız senin mağazana aittir, kimseyle paylaşma.
        <code style={{ display: "block", background: "#f4f5f6", borderRadius: 8, padding: "9px 11px", margin: "8px 0 6px", fontSize: 12.5, wordBreak: "break-all" }}>{webhookUrl}</code>
        <button
          type="button"
          className="kp-btn"
          onClick={() => { void navigator.clipboard?.writeText(webhookUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}
        >
          {copied ? "Kopyalandı ✓" : "Adresi kopyala"}
        </button>
        <p style={{ margin: "10px 0 0", fontSize: 13, lineHeight: 1.5, color: "#8a6414", background: "#fdf2dd", borderRadius: 8, padding: "9px 11px" }}>
          Shopify <b>&quot;Adres şu alan adlarından biri olamaz&quot;</b> derse, yanlış şeyi yapıştırmışsındır:
          adres <b>kardayim.com</b> ile başlamalı, kendi mağaza adresinle değil. Yukarıdaki düğmeyle kopyala.
        </p>
      </Step>

      <Step n={3}>
        Kaydettikten sonra <b>aynı sayfanın en altındaki</b> &quot;İmzalama gizli anahtarı&quot; kutusunu aç
        (göz simgesi), anahtarı kopyala ve aşağıya yapıştır. Bu anahtar, gelen siparişin gerçekten
        senin mağazandan geldiğini doğrulamamızı sağlar.
      </Step>

      <Step n={4}>
        Aynı adresle şu olayları da ekle. Her biri panele başka bir şey taşır:
        <table className="kp-evt">
          <tbody>
            <tr>
              <td><b>Sipariş oluşturma</b><span>zorunlu</span></td>
              <td>Yeni sipariş, kalemleri ve tutarı panele düşer. <b>Ürünler de bu olayla oluşur.</b></td>
            </tr>
            <tr>
              <td><b>Sipariş güncelleme</b></td>
              <td>Sipariş sonradan değişirse (adres, kalem, ödeme durumu) panel günceller.</td>
            </tr>
            <tr>
              <td><b>Sipariş iptali</b></td>
              <td>İptal edilen sipariş kârdan düşülür. Eklemezsen iptaller satış görünmeye devam eder.</td>
            </tr>
            <tr>
              <td><b>Sipariş gönderimi</b></td>
              <td>Kargoya verilince durum ve takip numarası gelir; Basit Kargo eşleşmesi buna dayanır.</td>
            </tr>
          </tbody>
        </table>
        Yalnız birincisini eklersen siparişler düşer ama durumları hiç güncellenmez.
      </Step>

      <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: "#5d6476", borderLeft: "3px solid var(--kp-gold-2)", paddingLeft: 11 }}>
        {keySaved
          ? "Anahtarın kayıtlı. Shopify'daki webhook satırının sağındaki \u2026 menüsünden \u201cTest bildirimi gönder\u201d dersen bağlantı anında \u201cBağlı\u201d olur — satış beklemene gerek yok."
          : "Henüz imzalama anahtarı kaydedilmedi. Yukarıdaki 3. adımı tamamlayınca burası \u201cBağlı\u201d olmayı bekler."}
      </p>

      <form action={formAction} style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <input id={`${id}-key`} name="signingKey" type="password" placeholder="İmzalama anahtarı" required autoComplete="off" style={{ flex: 1 }} />
          <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Kaydet"}</button>
        </div>

        <details>
          <summary style={{ cursor: "pointer", fontSize: 13.5, fontWeight: 600 }}>Eski siparişleri de çekmek ister misin? (isteğe bağlı)</summary>
          <div style={{ display: "grid", gap: 10, padding: "10px 0 2px" }}>
            <p className="kp-sub" style={{ margin: 0 }}>
              Webhook yalnız YENİ siparişleri getirir. Geçmiş ~1000 siparişi de almak istersen Shopify&apos;da küçük bir uygulama gerekir:
              <i> Ayarlar → Uygulamalar → Uygulama geliştir → Oluştur</i> → <b>read_orders</b> iznini ver → yükle → <b>Admin API erişim belirtecini</b> (shpat_…) buraya yaz.
              İstemezsen boş bırak — bugünden sonrası zaten kendiliğinden düşer.
            </p>
            <label className="kp-f" htmlFor={`${id}-shop`}>Mağaza adresi (.myshopify.com)
              <input id={`${id}-shop`} name="shopDomain" defaultValue={shopDomain ?? ""} placeholder="magazam.myshopify.com" />
            </label>
            <label className="kp-f" htmlFor={`${id}-token`}>Admin API erişim belirteci (shpat_…)
              <input id={`${id}-token`} name="accessToken" type="password" placeholder="shpat_…" autoComplete="off" />
            </label>
          </div>
        </details>

        {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
        {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14, fontWeight: 600 }}>{state.success}</p> : null}
      </form>

      <details>
        <summary style={{ cursor: "pointer", fontSize: 13.5, fontWeight: 600 }}>Webhook sayfasını bulamıyor musun?</summary>
        <p className="kp-sub" style={{ margin: "8px 0 0" }}>
          Shopify yöneticisinde sol alttaki <b>Ayarlar</b> (Settings) → <b>Bildirimler</b> (Notifications) → sayfanın en altında
          <b> Webhook&apos;lar</b> bölümü. İngilizce panelde: Settings → Notifications → Webhooks. İmzalama anahtarı
          (&quot;Your webhooks will be signed with…&quot;) webhook listesinin hemen altında yazar.
        </p>
      </details>

      {keySaved ? (
        <p className="kp-sub" style={{ margin: 0 }}>
          Anahtar kayıtlı ✓ — bağlantı, ilk doğrulanmış webhook (test bildirimi ya da gerçek sipariş) gelince &quot;Bağlı&quot; olur.
        </p>
      ) : null}
    </div>
  );
}

export function ShopifyResyncForm() {
  const [state, formAction, pending] = useActionState(resyncShopifyAction, initialPanelFormState);
  return (
    <form action={formAction} style={{ display: "grid", gap: 8, justifyItems: "start" }}>
      <button className="kp-btn" type="submit" disabled={pending}>
        {pending ? "Çekiliyor…" : "Eski siparişleri tekrar çek"}
      </button>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}

export function ShopifyResetForm() {
  const [state, formAction, pending] = useActionState(resetShopifyAction, initialPanelFormState);
  const [armed, setArmed] = useState(false);
  return (
    <form action={formAction} style={{ display: "grid", gap: 8, justifyItems: "start" }}>
      {armed ? (
        <button className="kp-btn" type="submit" disabled={pending} style={{ color: "#d93d52" }}>
          {pending ? "Sıfırlanıyor…" : "Evet, bağlantıyı sıfırla (ayda 1 hak)"}
        </button>
      ) : (
        <button className="kp-btn" type="button" onClick={() => setArmed(true)}>Mağazayı değiştir / bağlantıyı sıfırla</button>
      )}
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}
