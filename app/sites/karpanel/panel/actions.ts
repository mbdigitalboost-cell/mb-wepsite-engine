"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import type { PanelFormState } from "./form-state";

/**
 * [karpanel] Faz 3 — mağaza sahibinin veri girişleri. HEPSİ kullanıcının
 * kendi oturumuyla (anon + RLS) çalışır; service role yok. tenant_id yine de
 * AÇIKÇA yazılır (kural 6) — RLS zaten başka tenant'ı reddeder, bu sadece
 * emniyet kemerinin ikinci kilididir.
 */

async function requireTenant() {
  const session = await loadKarpanelSession();
  if (!session || !session.tenant || session.lock || session.mustChangePassword) return null;
  return { tenantId: session.tenant.id };
}

const moneySchema = z.coerce.number().min(0).max(10_000_000);

const productSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(1, "Ürün adı gerekli.").max(200),
  sku: z.string().trim().max(60),
  unitCost: moneySchema,
  packagingCost: moneySchema,
  active: z.coerce.boolean(),
});

export async function upsertProductAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const parsed = productSchema.safeParse({
    id: formData.get("id") ?? "",
    name: formData.get("name"),
    sku: formData.get("sku") ?? "",
    unitCost: formData.get("unitCost"),
    packagingCost: formData.get("packagingCost"),
    active: formData.get("active") === "on" || formData.get("active") === "true",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const { id, name, sku, unitCost, packagingCost, active } = parsed.data;

  const kp = await createKarpanelDataClient();
  const row = { name, sku: sku || null, unit_cost: unitCost, packaging_cost: packagingCost, active };
  const { error } = id
    ? await kp.from("products").update(row).eq("id", id).eq("tenant_id", ctx.tenantId)
    : await kp.from("products").insert({ ...row, tenant_id: ctx.tenantId });
  if (error) {
    return { error: /unique|duplicate/i.test(error.message) ? "Bu SKU zaten kayıtlı." : error.message, success: null };
  }
  revalidatePath("/panel/urunler");
  return { error: null, success: id ? "Ürün güncellendi." : "Ürün eklendi." };
}

const adSpendSchema = z.object({
  spendDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tarih seç."),
  amount: moneySchema,
  source: z.enum(["Meta", "Google", "TikTok", "Diğer"]),
});

export async function upsertAdSpendAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const parsed = adSpendSchema.safeParse({
    spendDate: formData.get("spendDate"),
    amount: formData.get("amount"),
    source: formData.get("source") ?? "Meta",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };

  const kp = await createKarpanelDataClient();
  const { error } = await kp
    .from("ad_spend")
    .upsert(
      { tenant_id: ctx.tenantId, spend_date: parsed.data.spendDate, source: parsed.data.source, amount: parsed.data.amount },
      { onConflict: "tenant_id,spend_date,source" },
    );
  if (error) return { error: error.message, success: null };
  revalidatePath("/panel/reklam");
  revalidatePath("/panel");
  return { error: null, success: "Harcama kaydedildi (aynı gün/kaynak üzerine yazılır)." };
}

const orderSchema = z.object({
  orderedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tarih seç."),
  channel: z.enum(["Shopify", "WhatsApp", "Instagram", "Telefon"]),
  orderNo: z.string().trim().max(40),
  customerName: z.string().trim().max(120),
  phone: z.string().trim().max(20),
  city: z.string().trim().max(60),
  items: z
    .array(
      z.object({
        productId: z.string().uuid("Ürün seç."),
        qty: z.coerce.number().int().min(1).max(999),
        unitPrice: moneySchema,
      }),
    )
    .min(1, "En az bir ürün kalemi gir.")
    .max(20, "En fazla 20 kalem."),
  shippingCost: moneySchema,
  paymentFee: moneySchema,
  cod: z.coerce.boolean(),
});

export async function createOrderAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  // Çoklu kalem: aynı ada sahip alanlar satır sırasıyla gelir.
  const productIds = formData.getAll("productId");
  const itemRows = productIds
    .map((productId, index) => ({
      productId,
      qty: formData.getAll("qty")[index],
      unitPrice: formData.getAll("unitPrice")[index],
    }))
    // Boş bırakılan ek satırlar (ürün seçilmemiş) sessizce atlanır.
    .filter((row) => typeof row.productId === "string" && row.productId !== "");
  const parsed = orderSchema.safeParse({
    orderedAt: formData.get("orderedAt"),
    channel: formData.get("channel"),
    orderNo: formData.get("orderNo") ?? "",
    customerName: formData.get("customerName") ?? "",
    phone: formData.get("phone") ?? "",
    city: formData.get("city") ?? "",
    items: itemRows,
    shippingCost: formData.get("shippingCost"),
    paymentFee: formData.get("paymentFee"),
    cod: formData.get("cod") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const data = parsed.data;

  const kp = await createKarpanelDataClient();
  const { data: products, error: productError } = await kp
    .from("products")
    .select("id, name, unit_cost, packaging_cost")
    .in("id", data.items.map((item) => item.productId))
    .eq("tenant_id", ctx.tenantId);
  if (productError) return { error: productError.message, success: null };
  const productById = new Map((products ?? []).map((product) => [product.id, product]));
  if (data.items.some((item) => !productById.has(item.productId))) {
    return { error: "Ürün bulunamadı.", success: null };
  }

  const orderNo = data.orderNo || `S-${Date.now().toString(36).toUpperCase()}`;
  const total = data.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  const { data: order, error: orderError } = await kp
    .from("orders")
    .insert({
      tenant_id: ctx.tenantId,
      order_no: orderNo,
      channel: data.channel,
      customer_name: data.customerName || null,
      phone: data.phone || null,
      city: data.city || null,
      cod: data.cod,
      total,
      shipping_cost: data.shippingCost,
      payment_fee: data.paymentFee,
      ordered_at: data.orderedAt,
    })
    .select("id")
    .single();
  if (orderError || !order) {
    return { error: /unique|duplicate/i.test(orderError?.message ?? "") ? "Bu sipariş no zaten var." : (orderError?.message ?? "Sipariş kaydedilemedi."), success: null };
  }

  // Kalem maliyeti = ürün birim maliyeti + paketleme (motor paketlemeyi ayrıca bilmez).
  const { error: itemError } = await kp.from("order_items").insert(
    data.items.map((item) => {
      const product = productById.get(item.productId)!;
      return {
        tenant_id: ctx.tenantId,
        order_id: order.id,
        product_id: product.id,
        name: product.name,
        qty: item.qty,
        unit_price: item.unitPrice,
        unit_cost: Number(product.unit_cost) + Number(product.packaging_cost),
      };
    }),
  );
  if (itemError) {
    await kp.from("orders").delete().eq("id", order.id).eq("tenant_id", ctx.tenantId);
    return { error: `Kalem yazılamadı: ${itemError.message}`, success: null };
  }

  revalidatePath("/panel/siparisler");
  revalidatePath("/panel");
  return { error: null, success: `${orderNo} kaydedildi.` };
}

const orderStatusSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum(["Hazırlanıyor", "Kargoda", "Teslim", "İade", "İptal"]),
  codConfirmation: z.enum(["Bekliyor", "Onaylandı", "Ulaşılamadı"]),
});

export async function updateOrderStatusAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const parsed = orderStatusSchema.safeParse({
    orderId: formData.get("orderId"),
    status: formData.get("status"),
    codConfirmation: formData.get("codConfirmation"),
  });
  if (!parsed.success) return { error: "Geçersiz form.", success: null };

  const kp = await createKarpanelDataClient();
  const { error } = await kp
    .from("orders")
    .update({
      status: parsed.data.status,
      cod_confirmation: parsed.data.codConfirmation,
      delivered_at: parsed.data.status === "Teslim" ? new Date().toISOString().slice(0, 10) : null,
    })
    .eq("id", parsed.data.orderId)
    .eq("tenant_id", ctx.tenantId);
  if (error) return { error: error.message, success: null };
  revalidatePath("/panel/siparisler");
  revalidatePath("/panel");
  return { error: null, success: "Güncellendi." };
}

/**
 * Shopify'daki bütün ürünleri (ve stoklarını) panele çeker.
 * Kullanıcı isteği 2026-12-05: "tüm ürünleri otomatik çekmeyi diyorum,
 * siparişi beklemek yerine". Admin API belirteci gerektirir.
 */
export async function importShopifyProductsAction(_prev: PanelFormState): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const { importShopifyProducts } = await import("@/lib/sites/karpanel/shopify");
  const result = await importShopifyProducts(ctx.tenantId);
  if (result.error) return { error: result.error, success: null };
  revalidatePath("/panel/urunler");
  revalidatePath("/panel/stok");
  const parts = [`${result.added} yeni ürün eklendi`];
  if (result.stockSynced > 0) parts.push(`${result.stockSynced} üründe stok güncellendi`);
  return {
    error: null,
    success: `${parts.join(", ")}. Maliyetler 0 geldi — aşağıdan doldur.`,
  };
}
