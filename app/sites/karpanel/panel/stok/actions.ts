"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import type { PanelFormState } from "../form-state";

/** [karpanel] Stok hareketi — giriş (+) / çıkış (−); güncel stok = hareketlerin toplamı. */

const moveSchema = z.object({
  productId: z.string().uuid("Ürün seç."),
  direction: z.enum(["in", "out"]),
  qty: z.coerce.number().int().min(1, "Adet gir.").max(100000),
  reason: z.string().trim().max(200),
});

export async function addStockMoveAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const session = await loadKarpanelSession();
  if (!session?.tenant || session.lock || session.mustChangePassword) return { error: "Oturum bulunamadı.", success: null };
  const parsed = moveSchema.safeParse({
    productId: formData.get("productId"),
    direction: formData.get("direction") ?? "in",
    qty: formData.get("qty"),
    reason: formData.get("reason") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const delta = parsed.data.direction === "in" ? parsed.data.qty : -parsed.data.qty;

  const kp = await createKarpanelDataClient();
  const { error } = await kp.from("stock_moves").insert({
    tenant_id: session.tenant.id,
    product_id: parsed.data.productId,
    delta,
    reason: parsed.data.reason || (delta > 0 ? "Stok girişi" : "Stok çıkışı"),
  });
  if (error) return { error: error.message, success: null };
  revalidatePath("/panel/stok");
  return { error: null, success: `Hareket işlendi (${delta > 0 ? "+" : ""}${delta}).` };
}
