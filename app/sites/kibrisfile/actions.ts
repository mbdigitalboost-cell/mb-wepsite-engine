"use server";

import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";

/* [kibrisfile] Teklif formu — talebi panelin okuduğu tabloya yazar (migration 0082).
   Anon anahtarıyla, yalnız INSERT izniyle (siteye service role konmaz).
   Kayıt başarısız olursa form yine de mesajı WhatsApp/Instagram'dan göndermeyi önerir. */

export interface QuoteState {
  status: "idle" | "saved" | "unsaved" | "invalid";
  error?: string;
  /** Müşterinin WhatsApp/Instagram'dan gönderebileceği hazır metin. */
  message?: string;
}

const clip = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

// Basit hız sınırı (aynı sunucu örneğinde IP başına 5 dk'da 5 talep).
const recent = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((t) => now - t < 300_000);
  if (list.length >= 5) {
    recent.set(ip, list);
    return true;
  }
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return false;
}

export async function sendQuoteRequest(_prev: QuoteState, form: FormData): Promise<QuoteState> {
  // Bal küpü: gerçek ziyaretçi bu alanı görmez.
  if (clip(form.get("website"), 200)) return { status: "saved", message: "" };

  const name = clip(form.get("name"), 120);
  const phone = clip(form.get("phone"), 40);
  const region = clip(form.get("region"), 60);
  const service = clip(form.get("service"), 80);
  const areaRaw = Number(clip(form.get("area"), 20).replace(",", "."));
  const area = Number.isFinite(areaRaw) && areaRaw > 0 && areaRaw <= 100000 ? Math.round(areaRaw * 100) / 100 : null;
  const estimate = clip(form.get("estimate"), 60);
  const note = clip(form.get("message"), 2000);

  if (name.length < 2) return { status: "invalid", error: "Adınızı yazın." };
  if (phone.replace(/\D/g, "").length < 7) return { status: "invalid", error: "Size ulaşabileceğimiz bir telefon numarası yazın." };

  const message = [
    "Merhaba, sitenizden teklif istiyorum.",
    `Ad: ${name}`,
    `Telefon: ${phone}`,
    region ? `Bölge: ${region}` : "",
    service ? `Hizmet: ${service}` : "",
    area ? `Alan: ${area} m²` : "",
    estimate ? `Sitedeki ortalama fiyat: ${estimate}` : "",
    note ? `Not: ${note}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || limited(ip)) return { status: "unsaved", message };

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await db.from("kibrisfile_quote_requests").insert({
      name,
      phone,
      region: region || null,
      service: service || null,
      area_m2: area,
      estimate: estimate || null,
      message: note || null,
    });
    return { status: error ? "unsaved" : "saved", message };
  } catch {
    return { status: "unsaved", message };
  }
}
