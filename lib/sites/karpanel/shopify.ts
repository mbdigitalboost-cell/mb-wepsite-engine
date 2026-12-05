import "server-only";

import { createClient } from "@supabase/supabase-js";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { publicEnv, serverEnv } from "@/lib/config/env";
import { KARDAYIM_ORIGIN } from "./email";
import { allowStatusUpdate, mapShopifyOrder, type MappedOrder, type ProductRef, type ShopifyOrderPayload } from "./shopify-map";

/**
 * [karpanel] Shopify bağlantısı — BASİT AKIŞ (kullanıcı kararı 2026-12-01,
 * prototipteki ekran): müşteri custom app/token KURMAZ. Shopify yöneticisinde
 * Ayarlar → Bildirimler → Webhook'lar'dan tenant'a özel adresimizi ekler ve o
 * sayfadaki İMZALAMA ANAHTARINI panele yapıştırır. Mağaza domaini ilk
 * doğrulanmış webhook'tan öğrenilir ve KİLİTLENİR. Admin API belirteci yalnız
 * eski siparişleri çekmek isteyene İSTEĞE BAĞLIDIR.
 *
 * Belgeli service-role istisnası: anahtarlar müşteriye bile geri okutulmaz
 * (connections'ta policy yok). Her sorgu açık tenant_id / hook_token filtresi
 * taşır (izolasyon kural 6). Plan kuralları: bir abonelik = bir mağaza;
 * bağlantı sıfırlama/mağaza değişimi ayda en çok 1 (sayaç conn_changes);
 * webhook domaine kilitlidir — imza doğru olsa bile başka mağazanın isteği
 * başka tenant'a yazamaz.
 */

const API_VERSION = "2025-01";
const BACKFILL_PAGES = 4; // 4 × 250 = en çok 1000 eski sipariş
/** Shopify "test bildirimi gönder" örnek siparişinin sabit kimliği. */
const SHOPIFY_TEST_ORDER_ID = 820982911946154508;

function service() {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) throw new Error("[karpanel-shopify] Supabase env eksik.");
  return createClient(publicEnv.supabaseUrl, key, {
    db: { schema: "karpanel" },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function normalizeShopDomain(raw: string): string | null {
  let domain = raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (domain && !domain.includes(".")) domain = `${domain}.myshopify.com`;
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain) ? domain : null;
}

/**
 * Dış ağ çağrılarında ZAMAN AŞIMI şart (2026-12-05): karşı taraf cevap
 * vermezse sunucu eylemi sonsuza kadar bekler ve kullanıcı dönen bir çark
 * görür. Kullanıcı "dönüp duruyor" diye bildirdi.
 */
const SHOPIFY_TIMEOUT_MS = 15_000;

async function shopifyFetch(shopDomain: string, accessToken: string, path: string, init?: RequestInit) {
  return fetch(`https://${shopDomain}/admin/api/${API_VERSION}/${path}`, {
    ...init,
    signal: AbortSignal.timeout(SHOPIFY_TIMEOUT_MS),
    headers: {
      "X-Shopify-Access-Token": accessToken,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
}

async function loadProductIndex(tenantId: string): Promise<ProductRef[]> {
  const kp = service();
  const { data } = await kp.from("products").select("id, name, sku, unit_cost, packaging_cost").eq("tenant_id", tenantId);
  return (data ?? []).map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    unitCost: Number(product.unit_cost) + Number(product.packaging_cost),
  }));
}

/**
 * Siparişte geçen ama panelde olmayan ürünleri OTOMATİK oluşturur.
 *
 * Kullanıcı isteği (2026-12-05): "ürünler sayfasına satış yaptığı ürünleri
 * otomatik çeksin, adam elle ürün girmesin, sadece alış fiyatını manuel
 * girsin." Önceden eşleşmeyen kalem ürünsüz kalıyor ve maliyeti 0 yazılıyordu;
 * satıcı kârı olduğundan büyük görüyordu ve ürünleri elle girmesi gerekiyordu.
 *
 * Maliyet BİLEREK 0 bırakılır — uydurulmaz. Ürünler sayfası maliyeti
 * girilmemişleri ayrıca işaretler; satıcının tek işi o alanı doldurmaktır.
 *
 * Eşleşme sırası mapShopifyOrder ile aynı: önce SKU, sonra ad. Böylece aynı
 * ürün ikinci siparişte tekrar oluşturulmaz.
 */
async function ensureProductsFromPayload(
  tenantId: string,
  payload: ShopifyOrderPayload,
  products: ProductRef[],
): Promise<ProductRef[]> {
  const key = (value: string) => value.toLocaleLowerCase("tr").trim();
  const bySku = new Map(products.filter((p) => p.sku).map((p) => [key(p.sku as string), p]));
  const byName = new Map(products.map((p) => [key(p.name), p]));

  const missing = new Map<string, { name: string; sku: string | null }>();
  for (const line of payload.line_items ?? []) {
    const title = (line.title ?? line.name ?? "Ürün").trim();
    if (!title) continue;
    const sku = (line.sku ?? "").trim() || null;
    if (sku && bySku.has(key(sku))) continue;
    if (byName.has(key(title))) continue;
    const dedupe = sku ? `sku:${key(sku)}` : `ad:${key(title)}`;
    if (!missing.has(dedupe)) missing.set(dedupe, { name: title.slice(0, 200), sku });
  }
  if (missing.size === 0) return products;

  const kp = service();
  const { error } = await kp.from("products").insert(
    [...missing.values()].map((item) => ({
      tenant_id: tenantId,
      name: item.name,
      sku: item.sku,
      unit_cost: 0,
      packaging_cost: 0,
    })),
  );
  if (error) {
    // Ürün oluşturulamazsa sipariş yine de yazılsın: kalem ürünsüz kalır,
    // maliyeti 0 olur. Sessiz kalmamak için günlüğe düşer.
    console.error("[karpanel/shopify] ürün otomatik oluşturulamadı:", error.message);
    return products;
  }
  return loadProductIndex(tenantId);
}

export interface ShopifyStatus {
  /** İlk doğrulanmış webhook geldi, bağlantı canlı. */
  connected: boolean;
  /** İmzalama anahtarı kaydedildi, ilk webhook bekleniyor. */
  keySaved: boolean;
  /** Eski siparişleri çekebilecek Admin API belirteci kayıtlı mı? */
  canBackfill: boolean;
  shopDomain: string | null;
  lastSyncAt: string | null;
  webhookUrl: string;
  changeUsedThisMonth: boolean;
  /** Bağlantı kaydı oluşturulamadıysa sebebi; normalde null. */
  setupError?: string | null;
}

/** Tenant'ın webhook satırını (ve adresini) garantiler; durumuyla döner. */
export async function getShopifyStatus(tenantId: string): Promise<ShopifyStatus> {
  const kp = service();
  const month = new Date().toISOString().slice(0, 7);
  let { data: conn } = await kp
    .from("connections")
    .select("hook_token, shop_domain, status, last_sync_at, webhook_secret, access_token")
    .eq("tenant_id", tenantId)
    .eq("provider", "shopify")
    .maybeSingle();
  if (!conn) {
    const hookToken = `kd_${randomBytes(15).toString("hex")}`;
    const { data: created, error: insertError } = await kp
      .from("connections")
      .insert({ tenant_id: tenantId, provider: "shopify", hook_token: hookToken, status: "pending" })
      .select("hook_token, shop_domain, status, last_sync_at, webhook_secret, access_token")
      .single();
    if (created) {
      conn = created;
    } else {
      // Araya başka bir istek girmiş olabilir (aynı anda iki sekme): tekrar oku.
      const { data: retried } = await kp
        .from("connections")
        .select("hook_token, shop_domain, status, last_sync_at, webhook_secret, access_token")
        .eq("tenant_id", tenantId)
        .eq("provider", "shopify")
        .maybeSingle();
      if (!retried) {
        // 2026-12-05: BURASI eskiden hatayı yutup, veritabanında KARŞILIĞI
        // OLMAYAN bir hook_token ile sahte bir webhook adresi gösteriyordu.
        // Müşteri o adresi Shopify'a yapıştırıyor, sonra imzalama anahtarı
        // "webhook adresin oluşmamış" diye reddediliyordu.
        //
        // Çözüm sessiz kalmamak, ama SAYFAYI ÇÖKERTMEK de değil: önce
        // throw ediyordum, bu bütün Bağlantılar sayfasını düşürüyordu.
        // Artık adres yerine boş dönüp hatayı bildiriyoruz; sayfa açılır,
        // kullanıcı sorunun ne olduğunu görür.
        console.error("[karpanel/shopify] bağlantı kaydı oluşturulamadı:", insertError?.message ?? insertError);
        return {
          connected: false,
          keySaved: false,
          canBackfill: false,
          shopDomain: null,
          lastSyncAt: null,
          webhookUrl: "",
          changeUsedThisMonth: false,
          setupError: insertError?.message ?? "Bağlantı kaydı oluşturulamadı.",
        };
      }
      conn = retried;
    }
  }
  const { data: change } = await kp.from("conn_changes").select("cnt").eq("tenant_id", tenantId).eq("month", month).maybeSingle();
  return {
    connected: conn.status === "active",
    keySaved: Boolean(conn.webhook_secret),
    canBackfill: Boolean(conn.access_token && conn.shop_domain),
    shopDomain: conn.shop_domain,
    lastSyncAt: conn.last_sync_at,
    webhookUrl: `${KARDAYIM_ORIGIN}/api/webhooks/shopify?hook=${conn.hook_token}`,
    changeUsedThisMonth: (change?.cnt ?? 0) >= 1,
    setupError: null,
  };
}

/**
 * İmzalama anahtarını kaydet. İsteğe bağlı: eski siparişleri çekmek için
 * mağaza adresi + Admin API belirteci. Hata metni döner, yoksa null.
 */
export async function saveShopifySigning(
  tenantId: string,
  input: { signingKey: string; shopDomain?: string; accessToken?: string },
): Promise<string | null> {
  const signingKey = input.signingKey.trim();
  if (signingKey.length < 10) return "İmzalama anahtarını gir — Shopify'daki webhook sayfasının en altında yazar.";

  const kp = service();
  const { data: existing } = await kp
    .from("connections")
    .select("id, shop_domain")
    .eq("tenant_id", tenantId)
    .eq("provider", "shopify")
    .maybeSingle();
  if (!existing) return "Önce Bağlantılar sayfasını yenile (webhook adresin oluşmamış).";

  const update: Record<string, unknown> = { webhook_secret: signingKey, updated_at: new Date().toISOString() };

  const rawDomain = input.shopDomain?.trim() ?? "";
  const rawToken = input.accessToken?.trim() ?? "";
  if (rawToken && !rawDomain) return "Eski siparişleri çekmek için mağaza adresini de gir (xxx.myshopify.com).";
  if (rawDomain) {
    const shopDomain = normalizeShopDomain(rawDomain);
    if (!shopDomain) return "Mağaza adresi xxx.myshopify.com biçiminde olmalı.";
    // Ayda 1 değişiklik kuralı: yalnız DOLU bir domain DEĞİŞİYORSA sayılır.
    const month = new Date().toISOString().slice(0, 7);
    const isDomainChange = Boolean(existing.shop_domain && existing.shop_domain !== shopDomain);
    if (isDomainChange) {
      const { data: change } = await kp.from("conn_changes").select("cnt").eq("tenant_id", tenantId).eq("month", month).maybeSingle();
      if ((change?.cnt ?? 0) >= 1) return "Mağaza bağlantısı ayda en çok 1 kez değiştirilebilir. Destek için Talepler'den yaz.";
      const { data: again } = await kp.from("conn_changes").select("cnt").eq("tenant_id", tenantId).eq("month", month).maybeSingle();
      await kp.from("conn_changes").upsert({ tenant_id: tenantId, month, cnt: (again?.cnt ?? 0) + 1 });
    }
    update.shop_domain = shopDomain;
    if (rawToken) {
      if (!rawToken.startsWith("shpat_")) return "Admin API erişim belirteci shpat_ ile başlar.";
      try {
        const response = await shopifyFetch(shopDomain, rawToken, "shop.json");
        if (response.status === 401 || response.status === 403) return "Shopify belirteci reddetti — belirteci ve read_orders iznini kontrol et.";
        if (!response.ok) return `Shopify'a ulaşılamadı (${response.status}). Mağaza adresini kontrol et.`;
      } catch {
        return "Shopify'a bağlanılamadı — adresi kontrol edip tekrar dene.";
      }
      update.access_token = rawToken;
    }
  }

  const { error } = await kp.from("connections").update(update).eq("tenant_id", tenantId).eq("provider", "shopify");
  if (error) {
    return /unique|duplicate/i.test(error.message)
      ? "Bu mağaza başka bir Kârdayım hesabına bağlı. Destek için Talepler'den yaz."
      : error.message;
  }
  return null;
}

/** Bağlantıyı sıfırla (mağaza değişimi için): ayda en çok 1 kez. */
export async function resetShopifyConnection(tenantId: string): Promise<string | null> {
  const kp = service();
  const { data: existing } = await kp
    .from("connections")
    .select("id, shop_domain")
    .eq("tenant_id", tenantId)
    .eq("provider", "shopify")
    .maybeSingle();
  if (!existing) return null;
  const month = new Date().toISOString().slice(0, 7);
  if (existing.shop_domain) {
    const { data: change } = await kp.from("conn_changes").select("cnt").eq("tenant_id", tenantId).eq("month", month).maybeSingle();
    if ((change?.cnt ?? 0) >= 1) return "Mağaza bağlantısı ayda en çok 1 kez değiştirilebilir. Destek için Talepler'den yaz.";
    await kp.from("conn_changes").upsert({ tenant_id: tenantId, month, cnt: (change?.cnt ?? 0) + 1 });
  }
  await kp
    .from("connections")
    .update({
      shop_domain: null,
      access_token: null,
      webhook_secret: null,
      status: "pending",
      hook_token: `kd_${randomBytes(15).toString("hex")}`,
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId)
    .eq("provider", "shopify");
  return null;
}

async function insertMappedOrder(tenantId: string, mapped: MappedOrder): Promise<"inserted" | "skipped" | "failed"> {
  const kp = service();
  const { data: order, error: orderError } = await kp
    .from("orders")
    .insert({
      tenant_id: tenantId,
      order_no: mapped.orderNo,
      channel: "Shopify",
      customer_name: mapped.customerName,
      phone: mapped.phone,
      city: mapped.city,
      status: mapped.status,
      cod: mapped.cod,
      total: mapped.total,
      shipping_cost: mapped.shippingCost,
      payment_fee: 0,
      ordered_at: mapped.orderedAt,
      tracking_no: mapped.trackingNo,
    })
    .select("id")
    .single();
  if (orderError || !order) return /unique|duplicate/i.test(orderError?.message ?? "") ? "skipped" : "failed";
  if (mapped.items.length > 0) {
    const { error: itemError } = await kp.from("order_items").insert(
      mapped.items.map((item) => ({
        tenant_id: tenantId,
        order_id: order.id,
        product_id: item.productId,
        name: item.name,
        qty: item.qty,
        unit_price: item.unitPrice,
        unit_cost: item.unitCost,
      })),
    );
    if (itemError) {
      await kp.from("orders").delete().eq("id", order.id).eq("tenant_id", tenantId);
      return "failed";
    }
  }
  return "inserted";
}

/** Eski siparişleri çek (en yeni ~1000). İsteğe bağlı Admin API belirteci gerekir. */
export async function backfillShopifyOrders(tenantId: string): Promise<{ error: string | null; inserted: number; skipped: number }> {
  const kp = service();
  const { data: conn } = await kp
    .from("connections")
    .select("shop_domain, access_token")
    .eq("tenant_id", tenantId)
    .eq("provider", "shopify")
    .maybeSingle();
  if (!conn?.access_token || !conn.shop_domain) {
    return { error: "Eski siparişler için Bağlantılar'daki isteğe bağlı alandan mağaza adresi + Admin API belirteci kaydet.", inserted: 0, skipped: 0 };
  }

  let products = await loadProductIndex(tenantId);
  let inserted = 0;
  let skipped = 0;
  let path: string | null = `orders.json?status=any&limit=250&order=created_at+desc`;
  try {
    for (let page = 0; page < BACKFILL_PAGES && path; page += 1) {
      const response = await shopifyFetch(conn.shop_domain, conn.access_token, path);
      if (!response.ok) return { error: `Shopify sipariş listesi alınamadı (${response.status}).`, inserted, skipped };
      const body = (await response.json()) as { orders?: ShopifyOrderPayload[] };
      for (const payload of body.orders ?? []) {
        // Eski siparişlerde geçen ürünler de panele düşsün.
        products = await ensureProductsFromPayload(tenantId, payload, products);
        const mapped = mapShopifyOrder(payload, products);
        if (!mapped) continue;
        const result = await insertMappedOrder(tenantId, mapped);
        if (result === "inserted") inserted += 1;
        else skipped += 1;
      }
      // Sayfalama: Link başlığındaki rel="next".
      const link = response.headers.get("link") ?? "";
      const next = link.match(/<[^>]*[?&](page_info=[^&>]+)[^>]*>;\s*rel="next"/);
      path = next ? `orders.json?limit=250&${next[1]}` : null;
    }
  } catch {
    return { error: "Shopify'a ulaşılamadı — tekrar dene.", inserted, skipped };
  }
  await kp.from("connections").update({ last_sync_at: new Date().toISOString() }).eq("tenant_id", tenantId).eq("provider", "shopify");
  return { error: null, inserted, skipped };
}

export function verifyShopifyHmac(secret: string, rawBody: string, hmacHeader: string): boolean {
  const digest = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  const a = Buffer.from(digest);
  const b = Buffer.from(hmacHeader);
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface ShopifyHookConn {
  tenantId: string;
  secret: string;
  shopDomain: string | null;
  status: string;
}

/** Webhook adresindeki hook_token ile bağlantıyı bul (imza doğrulama için). */
export async function getShopifyHookConn(hookToken: string): Promise<ShopifyHookConn | null> {
  if (!hookToken.startsWith("kd_")) return null;
  const kp = service();
  const { data } = await kp
    .from("connections")
    .select("tenant_id, webhook_secret, shop_domain, status")
    .eq("provider", "shopify")
    .eq("hook_token", hookToken)
    .maybeSingle();
  if (!data?.webhook_secret) return null;
  return { tenantId: data.tenant_id, secret: data.webhook_secret, shopDomain: data.shop_domain, status: data.status };
}

/**
 * Doğrulanmış webhook'u işle. İmza ÇAĞIRANDA doğrulanmış olmalı.
 * İlk webhook: mağaza domainini kaydedip bağlantıyı "active" yapar (domain
 * başka tenant'ta kayıtlıysa reddeder). Sonraki webhook'larda farklı domain
 * gelirse yazmaz (domain kilidi). Shopify'ın test bildirimi sipariş yazmaz,
 * yalnız bağlantıyı canlı işaretler.
 */
export async function applyShopifyWebhook(conn: ShopifyHookConn, headerDomain: string, payload: ShopifyOrderPayload): Promise<"ok" | "domain-mismatch" | "domain-taken"> {
  const kp = service();
  const tenantId = conn.tenantId;
  const now = new Date().toISOString();

  if (!conn.shopDomain) {
    const { error } = await kp
      .from("connections")
      .update({ shop_domain: headerDomain, status: "active", last_sync_at: now, updated_at: now })
      .eq("tenant_id", tenantId)
      .eq("provider", "shopify");
    if (error) {
      console.error("[karpanel-shopify-webhook] domain claim failed", tenantId, headerDomain, error.message);
      return "domain-taken";
    }
  } else if (conn.shopDomain !== headerDomain) {
    return "domain-mismatch";
  } else {
    await kp
      .from("connections")
      .update({ status: "active", last_sync_at: now })
      .eq("tenant_id", tenantId)
      .eq("provider", "shopify");
  }

  // Shopify "test bildirimi": sipariş yazma, bağlantı canlandı demek yeterli.
  if (Number(payload.id) === SHOPIFY_TEST_ORDER_ID) return "ok";

  // Siparişte geçen yeni ürünler önce panele düşsün; eşleşme ondan sonra
  // yapılsın ki kalem ürünsüz ve maliyetsiz kalmasın.
  const products = await ensureProductsFromPayload(tenantId, payload, await loadProductIndex(tenantId));
  const mapped = mapShopifyOrder(payload, products);
  if (!mapped) return "ok";

  const { data: existing } = await kp
    .from("orders")
    .select("id, status, tracking_no")
    .eq("tenant_id", tenantId)
    .eq("order_no", mapped.orderNo)
    .maybeSingle();

  if (!existing) {
    await insertMappedOrder(tenantId, mapped);
    return "ok";
  }
  const update: Record<string, unknown> = {};
  if (mapped.trackingNo && !existing.tracking_no) update.tracking_no = mapped.trackingNo;
  if (allowStatusUpdate(existing.status, mapped.status)) {
    update.status = mapped.status;
    update.total = mapped.total;
    update.shipping_cost = mapped.shippingCost;
    update.delivered_at = null;
  }
  if (Object.keys(update).length === 0) return "ok";
  await kp.from("orders").update(update).eq("id", existing.id).eq("tenant_id", tenantId);
  return "ok";
}

/**
 * Shopify'daki BÜTÜN ürünleri (ve istenirse stoklarını) panele çeker.
 *
 * Kullanıcı isteği (2026-12-05): "tüm ürünleri otomatik çekmeyi diyorum,
 * siparişi beklemek yerine". Webhook bunu YAPAMAZ — webhook yalnız bundan
 * sonra olanı bildirir, mevcut katalogdan haberi olmaz. Katalog için
 * Shopify'ın ürün listesini okumak, o da Admin API belirteci gerektirir
 * (eski siparişler için istenen belirtecin aynısı; `read_products` izni
 * eklenmiş olmalı).
 *
 * MALİYETLERE DOKUNULMAZ: var olan ürünün unit_cost/packaging_cost değeri
 * korunur. Shopify maliyet bilmez; oraya yazmak satıcının girdiği veriyi
 * silmek olurdu.
 *
 * Stok: panel stoğu hareket defteridir, mutlak sayı tutmaz. Bu yüzden
 * Shopify'daki miktara ulaşmak için FARK kadar bir "sayım" hareketi yazılır.
 */
export async function importShopifyProducts(
  tenantId: string,
  options: { syncStock: boolean } = { syncStock: true },
): Promise<{ error: string | null; added: number; stockSynced: number }> {
  const kp = service();
  const { data: conn } = await kp
    .from("connections")
    .select("shop_domain, access_token")
    .eq("tenant_id", tenantId)
    .eq("provider", "shopify")
    .maybeSingle();
  if (!conn?.access_token || !conn.shop_domain) {
    return {
      error: "Ürünleri çekmek için Bağlantılar sayfasındaki isteğe bağlı alandan mağaza adresi + Admin API belirteci kaydet (read_products izniyle).",
      added: 0,
      stockSynced: 0,
    };
  }

  type Variant = { sku?: string | null; title?: string | null; inventory_quantity?: number | null };
  type Product = { title?: string | null; status?: string | null; variants?: Variant[] };

  const wanted: { name: string; sku: string | null; qty: number | null }[] = [];
  let path: string | null = "products.json?limit=250";
  try {
    for (let page = 0; page < 4 && path; page += 1) {
      const response = await shopifyFetch(conn.shop_domain, conn.access_token, path);
      if (response.status === 401 || response.status === 403) {
        return { error: "Shopify belirteci reddetti — belirtece read_products iznini ekleyip tekrar dene.", added: 0, stockSynced: 0 };
      }
      if (!response.ok) return { error: `Shopify ürün listesi alınamadı (${response.status}).`, added: 0, stockSynced: 0 };
      const body = (await response.json()) as { products?: Product[] };
      for (const product of body.products ?? []) {
        const base = (product.title ?? "").trim();
        if (!base) continue;
        for (const variant of product.variants ?? [{}]) {
          const variantName = (variant.title ?? "").trim();
          const name = variantName && variantName.toLowerCase() !== "default title" ? `${base} — ${variantName}` : base;
          wanted.push({
            name: name.slice(0, 200),
            sku: (variant.sku ?? "").trim() || null,
            qty: typeof variant.inventory_quantity === "number" ? variant.inventory_quantity : null,
          });
        }
      }
      const link = response.headers.get("link") ?? "";
      const next = /<[^>]*\/products\.json\?([^>]*)>;\s*rel="next"/.exec(link);
      path = next ? `products.json?${next[1]}` : null;
    }
  } catch {
    return { error: "Shopify'a bağlanılamadı — biraz sonra tekrar dene.", added: 0, stockSynced: 0 };
  }
  if (wanted.length === 0) return { error: "Shopify'da ürün bulunamadı.", added: 0, stockSynced: 0 };

  const existing = await loadProductIndex(tenantId);
  const key = (value: string) => value.toLocaleLowerCase("tr").trim();
  const bySku = new Map(existing.filter((p) => p.sku).map((p) => [key(p.sku as string), p]));
  const byName = new Map(existing.map((p) => [key(p.name), p]));

  const fresh = wanted.filter((item) => !(item.sku && bySku.has(key(item.sku))) && !byName.has(key(item.name)));
  // Aynı çekimde tekrar eden kalemleri de ele.
  const seen = new Set<string>();
  const toInsert = fresh.filter((item) => {
    const dedupe = item.sku ? `sku:${key(item.sku)}` : `ad:${key(item.name)}`;
    if (seen.has(dedupe)) return false;
    seen.add(dedupe);
    return true;
  });

  if (toInsert.length > 0) {
    const { error } = await kp.from("products").insert(
      toInsert.map((item) => ({
        tenant_id: tenantId,
        name: item.name,
        sku: item.sku,
        unit_cost: 0,
        packaging_cost: 0,
      })),
    );
    if (error) return { error: `Ürünler kaydedilemedi: ${error.message}`, added: 0, stockSynced: 0 };
  }

  let stockSynced = 0;
  if (options.syncStock) {
    const index = await loadProductIndex(tenantId);
    const idBySku = new Map(index.filter((p) => p.sku).map((p) => [key(p.sku as string), p.id]));
    const idByName = new Map(index.map((p) => [key(p.name), p.id]));
    const { data: moves } = await kp.from("stock_moves").select("product_id, delta").eq("tenant_id", tenantId).limit(10000);
    const current = new Map<string, number>();
    for (const move of moves ?? []) current.set(move.product_id, (current.get(move.product_id) ?? 0) + Number(move.delta));

    const rows: { tenant_id: string; product_id: string; delta: number; reason: string }[] = [];
    for (const item of wanted) {
      if (item.qty === null) continue;
      const productId = (item.sku ? idBySku.get(key(item.sku)) : undefined) ?? idByName.get(key(item.name));
      if (!productId) continue;
      const delta = item.qty - (current.get(productId) ?? 0);
      if (delta === 0) continue;   // stock_moves delta <> 0 kısıtı
      rows.push({ tenant_id: tenantId, product_id: productId, delta, reason: "Shopify stok sayımı" });
      current.set(productId, item.qty);
    }
    if (rows.length > 0) {
      const { error } = await kp.from("stock_moves").insert(rows);
      if (!error) stockSynced = rows.length;
    }
  }

  return { error: null, added: toInsert.length, stockSynced };
}
