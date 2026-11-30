import { NextResponse } from "next/server";
import { getCurrentSite } from "@/lib/sites/current";
import { applyKargoWebhook } from "@/lib/sites/karpanel/kargo";

/**
 * [karpanel] Basit Kargo "Durum Değişikliği" webhook'u (Kârdayım müşterileri).
 * Yalnız saas sitesinde açıktır (route-policy). Tenant ?secret= ile çözülür
 * (Basit Kargo imza başlığı sunmaz — motordaki Taktikalp webhook'uyla aynı
 * yöntem, ama BU rota karpanel şemasına yazar, mağaza motoruna değil).
 */

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (getCurrentSite().kind !== "saas") {
    return NextResponse.json({ error: "not here" }, { status: 404 });
  }
  const url = new URL(request.url);
  const secret = url.searchParams.get("secret") ?? request.headers.get("x-webhook-secret") ?? "";
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const result = await applyKargoWebhook(secret, (body ?? {}) as Record<string, unknown>);
  if (result === "unauthorized") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ ok: true, result });
}
