"use client";

import { useActionState, useId, useState } from "react";
import { karpanelSignUpAction } from "../actions";
import { initialKarpanelAuthFormState } from "../auth-form-state";

/**
 * [karpanel] Üye olma formu — hesap anında açılır, mağaza onay bekleyerek
 * başlar.
 *
 * Kullanıcı isteği (2026-12-01): "üye olurken abonelik seçsin, nerede
 * görecek kabul edecek". Bu yüzden form önce PLAN seçtirir ve fiyatı
 * gösterir, sonunda koşulları onaylatır.
 *
 * DÜRÜSTLÜK: Burada ödeme ALINMAZ (ödeme altyapısı henüz yok). Seçim bir
 * NİYET beyanıdır: "hemen abone ol" diyen müşteriye MB ödeme bilgisini
 * iletir ve aboneliği panelden başlatır. Ekranda bu açıkça yazar; hiçbir
 * yerde "aboneliğin başladı" denmez.
 */

interface Props {
  monthlyLabel: string | null;
  launchLabel: string | null;
  launchMonths: number | null;
  demoDays: number;
  monthlyLite: number;
  analysisLabel: string | null;
  creditValidityMonths: number;
}

export function KarpanelSignupForm({
  monthlyLabel,
  launchLabel,
  launchMonths,
  demoDays,
  monthlyLite,
  analysisLabel,
  creditValidityMonths,
}: Props) {
  const [state, formAction, pending] = useActionState(karpanelSignUpAction, initialKarpanelAuthFormState);
  const [plan, setPlan] = useState<"demo" | "monthly">("demo");
  const formId = useId();

  return (
    <form action={formAction} className="kp-card" style={{ display: "grid", gap: 14, maxWidth: 480 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="kp-dot">K</span>
        <div>
          <div className="kp-brandname">Üye ol</div>
          <div className="kp-sub">Kârdayım — e-ticaretin kâr paneli</div>
        </div>
      </div>
      <p style={{ margin: 0 }}>Hesabın hemen açılır; mağazan kısa bir onaydan sonra kullanıma hazır olur.</p>

      <fieldset className="kp-plans">
        <legend>Nasıl başlamak istersin?</legend>

        <label className={`kp-plan ${plan === "demo" ? "sel" : ""}`}>
          <input
            type="radio"
            name="planChoice"
            value="demo"
            checked={plan === "demo"}
            onChange={() => setPlan("demo")}
          />
          <span className="kp-plan-body">
            <span className="kp-plan-top">
              <b>Önce deneyeyim</b>
              <span className="kp-plan-price">{demoDays} gün<small>ücretsiz</small></span>
            </span>
            <span className="kp-plan-note">Panelin tamamı açık. Kart istemiyoruz, deneme kendiliğinden ücrete dönmez.</span>
          </span>
        </label>

        <label className={`kp-plan ${plan === "monthly" ? "sel" : ""}`}>
          <input
            type="radio"
            name="planChoice"
            value="monthly"
            checked={plan === "monthly"}
            onChange={() => setPlan("monthly")}
          />
          <span className="kp-plan-body">
            <span className="kp-plan-top">
              <b>Hemen abone olayım</b>
              {monthlyLabel ? (
                <span className="kp-plan-price">
                  {launchLabel ?? monthlyLabel}
                  <small>/ ay</small>
                </span>
              ) : null}
            </span>
            <span className="kp-plan-note">
              {launchLabel && launchMonths && monthlyLabel ? (
                <>Lansman fiyatı: ilk {launchMonths} ay {launchLabel}, sonrasında {monthlyLabel} / ay. </>
              ) : null}
              Ödeme bilgisini onaydan sonra WhatsApp&apos;tan iletiyoruz — bu adımda kart bilgisi istenmez.
            </span>
          </span>
        </label>
      </fieldset>

      {/* Bot tuzağı: insanlar görmez, botlar doldurur. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />

      <label className="kp-f" htmlFor={`${formId}-store`}>
        Mağaza adı
        <input id={`${formId}-store`} name="storeName" type="text" required minLength={2} maxLength={120} placeholder="örn. Floriva" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-name`}>
        Ad soyad
        <input id={`${formId}-name`} name="fullName" type="text" required autoComplete="name" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-email`}>
        E-posta
        <input id={`${formId}-email`} name="email" type="email" required autoComplete="email" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-phone`}>
        Telefon (WhatsApp)
        <input id={`${formId}-phone`} name="phone" type="tel" required autoComplete="tel" placeholder="05xx xxx xx xx" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-p1`}>
        Şifre
        <input id={`${formId}-p1`} name="password" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-p2`}>
        Şifre (tekrar)
        <input id={`${formId}-p2`} name="passwordAgain" type="password" required minLength={8} autoComplete="new-password" />
      </label>

      <div className="kp-terms">
        <b>Kısaca koşullar</b>
        <ul>
          <li>Deneme {demoDays} gün, onayla başlar; kendiliğinden ücretli aboneliğe dönmez.</li>
          {monthlyLabel ? <li>Abonelik aylıktır ({monthlyLabel} / ay, KDV dahil); her ay elle yenilenir, otomatik çekim yoktur.</li> : null}
          <li>Aboneliğe ayda {monthlyLite} Lite analiz dahildir. Derin analiz {analysisLabel ? `${analysisLabel} (1 kredi)` : "1 kredi"}.</li>
          <li>Yüklenen krediler {creditValidityMonths} ay geçerlidir; yapılamayan analizin kredisi iade edilir.</li>
          <li>İstediğin zaman durdurabilirsin — panelden Talepler&apos;e yazman yeterli.</li>
          <li>Verilerin yalnız senin mağazana aittir; başka müşteriye gösterilmez.</li>
        </ul>
        <label className="kp-check" htmlFor={`${formId}-accept`}>
          <input id={`${formId}-accept`} name="acceptTerms" type="checkbox" value="yes" required />
          <span>Yukarıdaki koşulları okudum, kabul ediyorum.</span>
        </label>
      </div>

      {state.error ? (
        <p className="kp-note" style={{ margin: 0, color: "#b4232f", background: "#fdeeee" }}>{state.error}</p>
      ) : null}
      <button className="kp-btn kp-pri" type="submit" disabled={pending}>
        {pending ? "Hesap açılıyor…" : plan === "monthly" ? "Üye ol ve abonelik iste" : `Üye ol — ${demoDays} gün ücretsiz`}
      </button>
      <a href="/giris" className="kp-sub" style={{ textAlign: "center", textDecoration: "underline" }}>
        Zaten hesabın var mı? Giriş yap
      </a>
      <a
        className="kp-mbb"
        href="https://www.instagram.com/mbdigitalboost/"
        target="_blank"
        rel="noopener"
        style={{ justifySelf: "center" }}
      >
        Bir <b>MB Digital Boost</b> ürünüdür · @mbdigitalboost
      </a>
    </form>
  );
}
