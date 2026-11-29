import "server-only";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ibanLast4, toBankTransferDetails } from "@/lib/commerce/payments/bank-transfer";
import { getStoreBrandFallback } from "@/lib/commerce/public/store-brand-assets";
import type { SettingsHubInput } from "./settings-hub";

type ServerSupabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/** Kullanıcının bu mağazadaki katmanı; RLS'in okutmadığı ayar "yok" değil "bilinmiyor" sayılsın diye. */
export interface HubAccess {
  /** Platform yöneticisi. */
  isAdmin: boolean;
  /** store_editor+ (iade, e-posta, yasal metin, satıcı bilgisi okuyabilir). */
  canEdit: boolean;
  /** store_admin+ (ödeme ve kargo ayarlarını görebilir). */
  canAdminister: boolean;
}

/** Tek bir durum okuması: hata (fırlatılan ya da dönen) merkezi çökertmez, satır "—" olur. */
async function safe<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    console.error("[settings-hub] durum okunamadı:", error instanceof Error ? error.message : "bilinmeyen hata");
    return null;
  }
}

function fail(message: string): never {
  throw new Error(message);
}

/**
 * Admin Yenileme Faz 5 — Ayarlar merkezinin durum girdileri.
 *
 * GİZLİ DEĞER KURALI: API anahtarı, gizli anahtar ve kargo token'ı SORGUYA
 * BİLE ALINMAZ; "anahtar var mı" bilgisi `is not null` süzgeciyle öğrenilir.
 * IBAN, Ödeme sayfasındaki kartla aynı yoldan (kullanıcı oturumu, yönetici
 * katmanı RLS) okunur ve bu fonksiyondan yalnız SON 4 HANESİ çıkar.
 *
 * Ödeme ve kargo bağlantı tabloları yalnız servis rolüyle okunabildiği için
 * (Ödeme/Kargo sayfaları da öyle okur) bu iki okuma yalnız `canAdminister`
 * kullanıcı için yapılır; diğerlerinde satır "—" kalır. Bütün sorgular
 * `store_id` ile süzülür.
 */
export async function loadSettingsHubInput(supabase: ServerSupabase, storeId: string, storeSlug: string, access: HubAccess): Promise<SettingsHubInput> {
  const [profile, seller, payment, shipping, settings, returns, email, legal] = await Promise.all([
    safe(async () => {
      const { data, error } = await supabase.from("store_profiles").select("logo_url, phone").eq("store_id", storeId).maybeSingle();
      if (error) fail(error.message);
      // Vitrin logoyu önce buradan, yoksa mağaza tasarımının yedeğinden çözer (resolveStoreLogoUrl); durum da aynı sırayı izler.
      return { hasLogo: Boolean(data?.logo_url?.trim()), hasFallbackLogo: Boolean(getStoreBrandFallback(storeSlug)?.logo), phone: data?.phone ?? null };
    }),
    access.canEdit
      ? safe(async () => {
          const { data, error } = await supabase.from("store_seller_profiles").select("legal_name, tax_number").eq("store_id", storeId).maybeSingle();
          if (error) fail(error.message);
          return { legalName: data?.legal_name ?? null, taxNumber: data?.tax_number ?? null };
        })
      : null,
    access.canAdminister
      ? safe(async () => {
          const admin = createSupabaseAdminClient();
          const [integration, transfer] = await Promise.all([
            // Satır yalnız iki anahtar da kayıtlıysa döner; anahtarların kendisi seçilmez.
            admin.from("store_payment_integrations").select("mode, is_active").eq("store_id", storeId).not("api_key", "is", null).not("secret_key", "is", null).maybeSingle(),
            supabase.from("store_bank_transfer_details").select("account_holder, bank_name, iban").eq("store_id", storeId).maybeSingle(),
          ]);
          if (integration.error) fail(integration.error.message);
          if (transfer.error) fail(transfer.error.message);
          const details = toBankTransferDetails(transfer.data);
          return {
            iyzicoActive: Boolean(integration.data?.is_active),
            iyzicoMode: integration.data ? (integration.data.mode === "live" ? ("live" as const) : ("sandbox" as const)) : null,
            transferLast4: details ? ibanLast4(details.iban) : null,
          };
        })
      : null,
    access.canAdminister
      ? safe(async () => {
          const admin = createSupabaseAdminClient();
          const [integration, fee] = await Promise.all([
            // Satır yalnız token kayıtlıysa döner; token seçilmez.
            admin.from("store_shipping_integrations").select("is_active").eq("store_id", storeId).not("api_token", "is", null).maybeSingle(),
            supabase.from("store_shipping_fee_settings").select("shipping_fee, free_shipping_threshold").eq("store_id", storeId).maybeSingle(),
          ]);
          if (integration.error) fail(integration.error.message);
          if (fee.error) fail(fee.error.message);
          return {
            basitKargoConnected: Boolean(integration.data?.is_active),
            fee: fee.data ? Number(fee.data.shipping_fee) : null,
            freeThreshold: fee.data?.free_shipping_threshold != null ? Number(fee.data.free_shipping_threshold) : null,
          };
        })
      : null,
    safe(async () => {
      const { data, error } = await supabase.from("store_settings").select("currency, locale, tax_mode, maintenance_mode").eq("store_id", storeId).maybeSingle();
      if (error) fail(error.message);
      // Satır yoksa formların gösterdiği varsayılanlar (settings/general ile aynı).
      return { currency: data?.currency ?? "TRY", locale: data?.locale ?? "tr-TR", taxMode: data?.tax_mode ?? "excluded", maintenance: data?.maintenance_mode ?? false };
    }),
    access.canEdit
      ? safe(async () => {
          const { data, error } = await supabase.from("store_return_settings").select("returns_enabled, return_window_days").eq("store_id", storeId).maybeSingle();
          if (error) fail(error.message);
          return { enabled: Boolean(data?.returns_enabled), windowDays: data?.return_window_days ?? null };
        })
      : null,
    access.canEdit
      ? safe(async () => {
          const { data, error } = await supabase.from("store_email_settings").select("from_email").eq("store_id", storeId).maybeSingle();
          if (error) fail(error.message);
          return { fromEmail: data?.from_email ?? null };
        })
      : null,
    access.canEdit
      ? safe(async () => {
          const { data, error } = await supabase.from("store_legal_documents").select("kind, version, reviewed_by_lawyer").eq("store_id", storeId);
          if (error) fail(error.message);
          // Her türün SON sürümü sayılır.
          const latest = new Map<string, { version: number; reviewed: boolean }>();
          for (const row of data ?? []) {
            const current = latest.get(row.kind);
            if (!current || row.version > current.version) latest.set(row.kind, { version: row.version, reviewed: row.reviewed_by_lawyer });
          }
          return { total: latest.size, unreviewed: [...latest.values()].filter((doc) => !doc.reviewed).length };
        })
      : null,
  ]);

  return {
    isAdmin: access.isAdmin,
    profile,
    seller,
    payment,
    shipping,
    general: settings ? { currency: settings.currency, locale: settings.locale, taxMode: settings.taxMode } : null,
    returns,
    email,
    legal,
    maintenance: settings ? { enabled: settings.maintenance } : null,
  };
}
