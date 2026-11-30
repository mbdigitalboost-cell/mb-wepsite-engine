"use server";

import { revalidatePath } from "next/cache";
import * as XLSX from "xlsx";
import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";

/**
 * [karpanel] Excel/CSV sipariş içe aktarma.
 * Şablon sütunları (büyük/küçük harf duyarsız): Tarih, Sipariş No, Kanal,
 * Müşteri, Telefon, Şehir, Ürün, Adet, Birim Fiyat, Kargo, Komisyon,
 * Kapıda Ödeme, Durum. Aynı "Sipariş No"lu satırlar TEK siparişin
 * kalemleri olur. Ürün SKU'yla, yoksa adla eşleşir. Hatalı satırlar
 * siparişi atlatır ve raporda tek tek gerekçesiyle listelenir.
 */

export interface ImportResult {
  error: string | null;
  inserted: number;
  skipped: { row: number; reason: string }[];
  done: boolean;
}
const EMPTY: ImportResult = { error: null, inserted: 0, skipped: [], done: false };

const STATUSES = new Set(["Hazırlanıyor", "Kargoda", "Teslim", "İade", "İptal"]);
const CHANNELS = new Set(["Shopify", "WhatsApp", "Instagram", "Telefon"]);
const MAX_ROWS = 500;

function headerKey(raw: string): string {
  return raw
    .toLocaleLowerCase("tr")
    .replace(/[âà]/g, "a")
    .replace(/\s+/g, " ")
    .trim();
}

const HEADER_MAP: Record<string, string> = {
  tarih: "date",
  "siparis no": "orderNo",
  "sipariş no": "orderNo",
  kanal: "channel",
  "musteri": "customer",
  "müşteri": "customer",
  telefon: "phone",
  "sehir": "city",
  "şehir": "city",
  "urun": "product",
  "ürün": "product",
  adet: "qty",
  "birim fiyat": "price",
  kargo: "shipping",
  komisyon: "fee",
  "kapida odeme": "cod",
  "kapıda ödeme": "cod",
  durum: "status",
};

function parseDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  const text = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const dotted = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (dotted) return `${dotted[3]}-${dotted[2].padStart(2, "0")}-${dotted[1].padStart(2, "0")}`;
  return null;
}

function parseMoney(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return 0;
  const num = typeof value === "number" ? value : Number(String(value).replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(num) || num < 0 || num > 10_000_000) return null;
  return num;
}

export async function importOrdersAction(_prev: ImportResult, formData: FormData): Promise<ImportResult> {
  const session = await loadKarpanelSession();
  if (!session?.tenant || session.lock || session.mustChangePassword) {
    return { ...EMPTY, error: "Oturum bulunamadı.", done: true };
  }
  const tenantId = session.tenant.id;

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ...EMPTY, error: "Dosya seç (.xlsx ya da .csv).", done: true };
  if (file.size > 2 * 1024 * 1024) return { ...EMPTY, error: "Dosya 2 MB'den büyük olamaz.", done: true };

  let rows: Record<string, unknown>[];
  try {
    const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) return { ...EMPTY, error: "Dosyada sayfa bulunamadı.", done: true };
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    rows = raw.map((row) => {
      const mapped: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(row)) {
        const normalized = HEADER_MAP[headerKey(key)];
        if (normalized) mapped[normalized] = value;
      }
      return mapped;
    });
  } catch {
    return { ...EMPTY, error: "Dosya okunamadı — .xlsx ya da .csv olduğundan emin ol.", done: true };
  }
  if (rows.length === 0) return { ...EMPTY, error: "Dosyada satır yok.", done: true };
  if (rows.length > MAX_ROWS) return { ...EMPTY, error: `En fazla ${MAX_ROWS} satır (dosyada ${rows.length} var).`, done: true };

  const kp = await createKarpanelDataClient();
  const { data: products } = await kp.from("products").select("id, name, sku, unit_cost, packaging_cost").eq("tenant_id", tenantId);
  const bySku = new Map<string, NonNullable<typeof products>[number]>();
  const byName = new Map<string, NonNullable<typeof products>[number]>();
  for (const product of products ?? []) {
    if (product.sku) bySku.set(product.sku.toLocaleLowerCase("tr").trim(), product);
    byName.set(product.name.toLocaleLowerCase("tr").trim(), product);
  }

  // Satır → doğrulanmış kalem; aynı sipariş no tek siparişte toplanır.
  interface ParsedRow {
    row: number;
    date: string;
    orderNo: string | null;
    channel: string;
    customer: string;
    phone: string;
    city: string;
    product: NonNullable<typeof products>[number];
    qty: number;
    price: number;
    shipping: number;
    fee: number;
    cod: boolean;
    status: string;
  }
  const skipped: { row: number; reason: string }[] = [];
  const parsedRows: ParsedRow[] = [];
  rows.forEach((row, index) => {
    const rowNo = index + 2; // başlık 1. satır
    const date = parseDate(row.date);
    if (!date) return skipped.push({ row: rowNo, reason: "Tarih okunamadı (GG.AA.YYYY ya da YYYY-AA-GG)." });
    const productKey = String(row.product ?? "").toLocaleLowerCase("tr").trim();
    if (!productKey) return skipped.push({ row: rowNo, reason: "Ürün boş." });
    const product = bySku.get(productKey) ?? byName.get(productKey);
    if (!product) return skipped.push({ row: rowNo, reason: `Ürün eşleşmedi: "${String(row.product).trim()}" (SKU ya da ad).` });
    const qty = Number(String(row.qty ?? "").trim() || "1");
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) return skipped.push({ row: rowNo, reason: "Adet geçersiz." });
    const price = parseMoney(row.price);
    const shipping = parseMoney(row.shipping);
    const fee = parseMoney(row.fee);
    if (price === null || shipping === null || fee === null) return skipped.push({ row: rowNo, reason: "Tutar okunamadı." });
    const channelRaw = String(row.channel ?? "").trim();
    const channel = CHANNELS.has(channelRaw) ? channelRaw : "Shopify";
    const statusRaw = String(row.status ?? "").trim();
    const status = STATUSES.has(statusRaw) ? statusRaw : "Hazırlanıyor";
    const codRaw = String(row.cod ?? "").toLocaleLowerCase("tr").trim();
    const cod = codRaw === "" ? true : ["e", "evet", "1", "true"].includes(codRaw);
    parsedRows.push({
      row: rowNo,
      date,
      orderNo: String(row.orderNo ?? "").trim() || null,
      channel,
      customer: String(row.customer ?? "").trim(),
      phone: String(row.phone ?? "").trim(),
      city: String(row.city ?? "").trim(),
      product,
      qty,
      price,
      shipping,
      fee,
      cod,
      status,
    });
  });

  // Gruplama: sipariş no doluysa o no, boşsa satır başına tekil sipariş.
  const groups = new Map<string, ParsedRow[]>();
  parsedRows.forEach((row) => {
    const key = row.orderNo ? `no:${row.orderNo}` : `row:${row.row}`;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  });

  let inserted = 0;
  for (const group of groups.values()) {
    const first = group[0];
    const orderNo = first.orderNo ?? `S-${Date.now().toString(36).toUpperCase()}-${first.row}`;
    const total = group.reduce((sum, row) => sum + row.qty * row.price, 0);
    const { data: order, error: orderError } = await kp
      .from("orders")
      .insert({
        tenant_id: tenantId,
        order_no: orderNo,
        channel: first.channel,
        customer_name: first.customer || null,
        phone: first.phone || null,
        city: first.city || null,
        cod: first.cod,
        status: first.status,
        total,
        shipping_cost: first.shipping,
        payment_fee: first.fee,
        ordered_at: first.date,
        delivered_at: first.status === "Teslim" ? first.date : null,
      })
      .select("id")
      .single();
    if (orderError || !order) {
      const reason = /unique|duplicate/i.test(orderError?.message ?? "")
        ? `"${orderNo}" zaten kayıtlı — atlandı.`
        : (orderError?.message ?? "Sipariş yazılamadı.");
      skipped.push(...group.map((row) => ({ row: row.row, reason })));
      continue;
    }
    const { error: itemError } = await kp.from("order_items").insert(
      group.map((row) => ({
        tenant_id: tenantId,
        order_id: order.id,
        product_id: row.product.id,
        name: row.product.name,
        qty: row.qty,
        unit_price: row.price,
        unit_cost: Number(row.product.unit_cost) + Number(row.product.packaging_cost),
      })),
    );
    if (itemError) {
      await kp.from("orders").delete().eq("id", order.id).eq("tenant_id", tenantId);
      skipped.push(...group.map((row) => ({ row: row.row, reason: `Kalem yazılamadı: ${itemError.message}` })));
      continue;
    }
    inserted += 1;
  }

  revalidatePath("/panel/siparisler");
  revalidatePath("/panel");
  return { error: null, inserted, skipped: skipped.slice(0, 30), done: true };
}
