"use client";

import { useActionState, useEffect, useState } from "react";
import { sendQuoteRequest, type QuoteState } from "./actions";
import { ESTIMATE_EVENT, type EstimateDetail } from "./calculator";

const INITIAL: QuoteState = { status: "idle" };

/** [kibrisfile] Teklif formu. Hesaplayıcıdan gelen ölçü ve fiyat alanlara dolar. */
export function QuoteForm({
  services,
  regions,
  whatsapp,
  instagramHandle,
  initialService,
}: {
  services: string[];
  regions: string[];
  whatsapp: string;
  instagramHandle: string;
  initialService?: string;
}) {
  const [state, action, pending] = useActionState(sendQuoteRequest, INITIAL);
  const [service, setService] = useState(initialService ?? "");
  const [area, setArea] = useState("");
  const [estimate, setEstimate] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onEstimate = (e: Event) => {
      const d = (e as CustomEvent<EstimateDetail>).detail;
      setService(d.service);
      setArea(String(d.area));
      setEstimate(d.range);
    };
    window.addEventListener(ESTIMATE_EVENT, onEstimate);
    return () => window.removeEventListener(ESTIMATE_EVENT, onEstimate);
  }, []);

  if ((state.status === "saved" || state.status === "unsaved") && state.message !== undefined) {
    const text = state.message;
    const wa = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}` : "";
    return (
      <div className="kf-form-done" role="status">
        <h3>{state.status === "saved" ? "Talebiniz bize ulaştı" : "Talebiniz kaydedilemedi"}</h3>
        <p>
          {state.status === "saved"
            ? "En kısa sürede sizi arayacağız. Daha hızlı dönüş için aynı mesajı bize doğrudan da gönderebilirsiniz."
            : "Bağlantıda bir sorun oldu. Bilgileriniz aşağıda hazır; tek dokunuşla bize mesaj olarak gönderin."}
        </p>
        {text ? <pre className="kf-form-msg">{text}</pre> : null}
        <div className="kf-form-actions">
          {wa ? (
            <a className="kf-btn kf-btn--hi" href={wa} target="_blank" rel="noopener noreferrer">
              WhatsApp’tan gönder
            </a>
          ) : (
            <>
              <button
                type="button"
                className="kf-btn kf-btn--hi"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(text);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
              >
                {copied ? "Mesaj kopyalandı" : "Mesajı kopyala"}
              </button>
              <a className="kf-btn kf-btn--line" href={`https://ig.me/m/${instagramHandle}`} target="_blank" rel="noopener noreferrer">
                Instagram’dan yaz
              </a>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="kf-form">
      <div className="kf-form-row">
        <label>
          Ad soyad
          <input name="name" required minLength={2} maxLength={120} autoComplete="name" />
        </label>
        <label>
          Telefon
          <input name="phone" required type="tel" inputMode="tel" maxLength={40} autoComplete="tel" placeholder="05xx xxx xx xx" />
        </label>
      </div>
      <div className="kf-form-row">
        <label>
          Bölge
          <select name="region" defaultValue="">
            <option value="">Seçin</option>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
            <option>Diğer</option>
          </select>
        </label>
        <label>
          Hizmet
          <select name="service" value={service} onChange={(e) => setService(e.target.value)}>
            <option value="">Seçin</option>
            {services.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="kf-form-narrow">
          Alan (m²)
          <input name="area" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Bilmiyorsanız boş bırakın" />
        </label>
      </div>
      <label>
        Eklemek istedikleriniz
        <textarea name="message" rows={3} maxLength={2000} placeholder="Kat, bina türü, uygun olduğunuz gün…" />
      </label>
      <input type="hidden" name="estimate" value={estimate} />
      {/* Bal küpü — ziyaretçiye görünmez */}
      <div className="kf-hp" aria-hidden="true">
        <label>
          Web siteniz
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {estimate ? <p className="kf-form-est">Hesaplayıcıdaki ortalama fiyat: {estimate}</p> : null}
      {state.status === "invalid" && state.error ? (
        <p className="kf-form-err" role="alert">
          {state.error}
        </p>
      ) : null}
      <button type="submit" className="kf-btn kf-btn--hi" disabled={pending}>
        {pending ? "Gönderiliyor…" : "Teklif iste"}
      </button>
    </form>
  );
}
