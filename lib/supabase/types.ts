/**
 * Hand-written to match the Platform migrations exactly:
 *   supabase/platform/migrations/0001_profiles_customers_websites.sql
 *   supabase/platform/migrations/0002_customer_users.sql
 *   supabase/platform/migrations/0003_audit_logs.sql
 *   supabase/platform/migrations/0004_platform_rls.sql
 *   supabase/platform/migrations/0005_expand_roles_enum.sql
 *   supabase/platform/migrations/0006_expand_roles_rbac.sql
 *   supabase/platform/migrations/0007_stores.sql
 *   supabase/platform/migrations/0008_store_extension_helpers.sql (fonksiyon, tablo eklemiyor)
 *   supabase/platform/migrations/0009_store_profile_settings.sql
 *   supabase/platform/migrations/0010_store_branding_navigation.sql
 *   supabase/platform/migrations/0011_store_homepage_builder.sql
 *
 * PHASE 2 NOTU: 0008-0011 henüz production'a UYGULANMADI (bkz. o
 * dosyaların başlığı) — bu tip tanımları migration SQL'iyle birebir
 * eşleşecek şekilde ELLE yazıldı ki kod bugünden itibaren type-check
 * edilebilsin. Migration'lar production'a uygulandıktan SONRA bu blok
 * `generate_typescript_types` ile yeniden üretilip DOĞRULANMALI (elle
 * yazılmış olması, canlı şemadan sapma riski taşır — bkz. PHASE 2 final
 * raporundaki "kalan riskler" bölümü).
 *
 * Once a real Platform Supabase project exists, this can be regenerated
 * from the live schema with:
 *
 *   npx supabase gen types typescript --project-id <project-id> > lib/supabase/types.ts
 *
 * Until then, keep this file in sync by hand whenever a platform
 * migration file changes — it's what keeps every `.from("customers")` /
 * `.from("customer_users")` call type-checked against the real schema
 * instead of `any`.
 *
 * This describes the PLATFORM project's schema only. Each customer's own
 * Supabase project (site_settings, hero_sections, solutions, ...) will
 * get its own, separate types file once the customer-template migrations
 * exist (Phase 5) — the two schemas are never mixed here.
 *
 * FAZ 2A EKİ (2026-09-16): aşağıdaki 8 tablo —
 *   supabase/platform/migrations/0016_categories_brands.sql
 *   supabase/platform/migrations/0017_products.sql
 *   supabase/platform/migrations/0018_product_variants_options.sql
 *   supabase/platform/migrations/0019_product_images.sql
 * — bu dördü PRODUCTION'A UYGULANDI (TAKTİKALP46 P0 PRODUCTION MIGRATION
 * RESULT raporu) ve production'daki gerçek pg_constraint/pg_policies
 * çıktısıyla doğrulandı; bu blok o gerçek şemayla birebir eşleşecek
 * şekilde elle yazıldı (tahmin değil). category_id/brand_id (products) ve
 * variant_id (product_images) composite FK'leri
 * `on delete set null (<col>)` kullanıyor — bu, hangi kolonun null
 * olacağını PostgreSQL'e açıkça söyler (store_id ASLA null olmaz); bu
 * TypeScript tip tanımlarında görünmez (FK davranışı DB'de yaşar), sadece
 * Relationships dizisindeki `columns`/`referencedColumns` çift-kolonlu
 * (composite) olarak yansıtılır.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type CustomerStatus = "active" | "inactive";
export type WebsiteStatus = "active" | "inactive";
/** Phase 1, migration 0007_stores.sql. */
export type StoreStatus = "active" | "inactive";
/** Phase 2, migration 0009_store_profile_settings.sql. */
export type StoreTaxMode = "included" | "excluded" | "disabled";
/** Phase 2, migration 0010_store_branding_navigation.sql. */
export type StoreButtonStyle = "rounded" | "square" | "pill";
/** FAZ 2, migration 0029_orders.sql. */
export type OrderStatus = "pending" | "confirmed" | "preparing" | "shipped" | "completed" | "cancelled";
/** FAZ 2.5, migration 0029_orders.sql — independent of OrderStatus, see that enum's own comment. */
/** Faz 30 (migration 0045): "partially_refunded" — kısmi iade sonrası. */
export type PaymentStatus = "unpaid" | "paid" | "partially_refunded" | "refunded";
/** Faz 30 — order_returns. */
export type OrderReturnKind = "cancel" | "return";
export type OrderReturnStatus = "requested" | "approved" | "received" | "refunded" | "closed" | "rejected" | "cancelled_by_customer";
export type OrderReturnReason = "changed_mind" | "damaged" | "wrong_item" | "not_fit" | "other";
export type OrderReturnChannel = "member" | "guest";
export type OrderReturnRefundMethod = "iyzico" | "iban" | "none";

/** Faz 21 — orders.shipping_sync_status (migration 0039 CHECK constraint ile aynı üç değer). */
export type ShippingSyncStatus = "not_sent" | "sent" | "failed";
/** Faz 22 — store_payment_integrations.mode (migration 0040). */
export type PaymentIntegrationMode = "sandbox" | "live";
/** Faz 22 — orders.billing_type (migration 0040). */
export type BillingType = "individual" | "corporate";
/** "Aboneler" — migration 0036_customer_discounts.sql. 'auto' requires store_customer_id NOT NULL (DB CHECK) — see that migration's own security-decision comment. */
/** Faz 33 — yasal metin türleri (migration 0048 CHECK ile birebir). */
export type LegalDocumentKind = "distance_sales" | "pre_information" | "returns" | "privacy_kvkk" | "cookies" | "withdrawal_form";
export type CustomerDiscountType = "code" | "auto";
export type CustomerDiscountValueType = "percentage" | "fixed";
export type StoreColorMode = "light" | "dark" | "system";
export type StoreNavigationMenuType = "main" | "footer" | "category";
/**
 * Phase 1 (migration 0005_expand_roles_enum.sql +
 * 0006_expand_roles_rbac.sql — enum değerleri ve onların kullanımı,
 * Postgres'in "yeni enum değeri eklendiği transaction'da kullanılamaz"
 * kısıtlaması nedeniyle İKİ AYRI dosyaya bölündü, bkz. o dosyaların
 * yorumu) genişletti: eski "admin"/"customer" iki-rollü model,
 * admin-eşdeğeri (customer_id NULL) ve store-eşdeğeri (customer_id NOT
 * NULL) iki AİLEye ayrıldı:
 *
 *   admin-eşdeğeri: super_admin, platform_admin   (+ eski "admin" —
 *     Postgres enum'dan değer SİLİNEMEZ, bu yüzden etiket enum'da kalıyor
 *     ama migration 0006'dan sonra hiçbir satırda kullanılmıyor)
 *   store-eşdeğeri: store_admin, store_editor, store_viewer (+ eski
 *     "customer", aynı sebeple)
 *
 * `customer_users_role_scope_check` (migration 0006) bu iki aileyi
 * customer_id NULL/NOT NULL kuralına bağlıyor. Kodda HİÇBİR YERDE bu
 * string'lerle doğrudan karşılaştırma yapılmamalı — bkz.
 * lib/auth/roles.ts (isAdminRole/isStoreRole/isStoreWriteRole).
 */
export type AppRole =
  | "admin"
  | "customer"
  | "super_admin"
  | "platform_admin"
  | "store_admin"
  | "store_editor"
  | "store_viewer";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      customers: {
        Row: {
          id: string;
          name: string;
          slug: string;
          status: CustomerStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          status?: CustomerStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          status?: CustomerStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      websites: {
        Row: {
          id: string;
          customer_id: string;
          name: string;
          slug: string;
          domain: string | null;
          status: WebsiteStatus;
          template: string | null;
          supabase_connection_key: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          name: string;
          slug: string;
          domain?: string | null;
          status?: WebsiteStatus;
          template?: string | null;
          supabase_connection_key: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          name?: string;
          slug?: string;
          domain?: string | null;
          status?: WebsiteStatus;
          template?: string | null;
          supabase_connection_key?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "websites_customer_id_fkey";
            columns: ["customer_id"];
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_users: {
        Row: {
          id: string;
          customer_id: string | null;
          user_id: string;
          role: AppRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id?: string | null;
          user_id: string;
          role: AppRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string | null;
          user_id?: string;
          role?: AppRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_users_customer_id_fkey";
            columns: ["customer_id"];
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_users_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          user_id: string | null;
          customer_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          customer_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          customer_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_customer_id_fkey";
            columns: ["customer_id"];
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      stores: {
        Row: {
          id: string;
          customer_id: string;
          name: string;
          slug: string;
          status: StoreStatus;
          supabase_connection_key: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          name: string;
          slug: string;
          status?: StoreStatus;
          supabase_connection_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          name?: string;
          slug?: string;
          status?: StoreStatus;
          supabase_connection_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stores_customer_id_fkey";
            columns: ["customer_id"];
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      /** Phase 2, migration 0009_store_profile_settings.sql. Henüz production'a uygulanmadı. */
      store_profiles: {
        Row: {
          store_id: string;
          display_name: string | null;
          description: string | null;
          logo_url: string | null;
          favicon_url: string | null;
          phone: string | null;
          email: string | null;
          address: string | null;
          social_links: Json;
          business_info: Json;
          /** Vitrin V4, migration 0078 — ana sayfa başlığı/açıklaması (mağaza SEO ayarı). */
          seo_title: string | null;
          seo_description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          display_name?: string | null;
          description?: string | null;
          logo_url?: string | null;
          favicon_url?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          social_links?: Json;
          business_info?: Json;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          store_id?: string;
          display_name?: string | null;
          description?: string | null;
          logo_url?: string | null;
          favicon_url?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          social_links?: Json;
          business_info?: Json;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_profiles_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      /** Phase 2, migration 0009_store_profile_settings.sql. Henüz production'a uygulanmadı. */
      store_settings: {
        Row: {
          store_id: string;
          currency: string;
          locale: string;
          tax_mode: StoreTaxMode;
          maintenance_mode: boolean;
          maintenance_message: string | null;
          customer_settings: Json;
          order_settings: Json;
          general_preferences: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          currency?: string;
          locale?: string;
          tax_mode?: StoreTaxMode;
          maintenance_mode?: boolean;
          maintenance_message?: string | null;
          customer_settings?: Json;
          order_settings?: Json;
          general_preferences?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          store_id?: string;
          currency?: string;
          locale?: string;
          tax_mode?: StoreTaxMode;
          maintenance_mode?: boolean;
          maintenance_message?: string | null;
          customer_settings?: Json;
          order_settings?: Json;
          general_preferences?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_settings_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      /** Phase 2, migration 0010_store_branding_navigation.sql. Henüz production'a uygulanmadı. */
      store_branding: {
        Row: {
          store_id: string;
          primary_color: string | null;
          secondary_color: string | null;
          accent_color: string | null;
          button_style: StoreButtonStyle | null;
          typography: string | null;
          color_mode: StoreColorMode;
          theme_config: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          primary_color?: string | null;
          secondary_color?: string | null;
          accent_color?: string | null;
          button_style?: StoreButtonStyle | null;
          typography?: string | null;
          color_mode?: StoreColorMode;
          theme_config?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          store_id?: string;
          primary_color?: string | null;
          secondary_color?: string | null;
          accent_color?: string | null;
          button_style?: StoreButtonStyle | null;
          typography?: string | null;
          color_mode?: StoreColorMode;
          theme_config?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_branding_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      /** Phase 2, migration 0010_store_branding_navigation.sql. Henüz production'a uygulanmadı. */
      store_navigation_menus: {
        Row: {
          id: string;
          store_id: string;
          menu_type: StoreNavigationMenuType;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          menu_type: StoreNavigationMenuType;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          menu_type?: StoreNavigationMenuType;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_navigation_menus_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      /** Phase 2, migration 0010_store_branding_navigation.sql. Henüz production'a uygulanmadı. */
      store_navigation_items: {
        Row: {
          id: string;
          menu_id: string;
          store_id: string;
          parent_item_id: string | null;
          label: string;
          url: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          menu_id: string;
          store_id: string;
          parent_item_id?: string | null;
          label: string;
          url: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          menu_id?: string;
          store_id?: string;
          parent_item_id?: string | null;
          label?: string;
          url?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_navigation_items_menu_id_fkey";
            columns: ["menu_id"];
            referencedRelation: "store_navigation_menus";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "store_navigation_items_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      /** Phase 2, migration 0011_store_homepage_builder.sql. Henüz production'a uygulanmadı. */
      homepage_section_types: {
        Row: {
          key: string;
          label: string;
          description: string | null;
          default_config: Json;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          key: string;
          label: string;
          description?: string | null;
          default_config?: Json;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          key?: string;
          label?: string;
          description?: string | null;
          default_config?: Json;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      /** Phase 2, migration 0011_store_homepage_builder.sql. Henüz production'a uygulanmadı. */
      store_homepage_sections: {
        Row: {
          id: string;
          store_id: string;
          section_type_key: string;
          internal_label: string | null;
          title: string | null;
          description: string | null;
          image_url: string | null;
          link_url: string | null;
          config: Json;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          section_type_key: string;
          internal_label?: string | null;
          title?: string | null;
          description?: string | null;
          image_url?: string | null;
          link_url?: string | null;
          config?: Json;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          section_type_key?: string;
          internal_label?: string | null;
          title?: string | null;
          description?: string | null;
          image_url?: string | null;
          link_url?: string | null;
          config?: Json;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_homepage_sections_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "store_homepage_sections_section_type_key_fkey";
            columns: ["section_type_key"];
            referencedRelation: "homepage_section_types";
            referencedColumns: ["key"];
          },
        ];
      };
      /** FAZ 2A, migration 0016_categories_brands.sql. Production'a uygulandı. */
      categories: {
        Row: {
          id: string;
          store_id: string;
          name: string;
          slug: string;
          description: string | null;
          image_url: string | null;
          parent_id: string | null;
          sort_order: number;
          is_active: boolean;
          seo_title: string | null;
          seo_description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          name: string;
          slug: string;
          description?: string | null;
          image_url?: string | null;
          parent_id?: string | null;
          sort_order?: number;
          is_active?: boolean;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          image_url?: string | null;
          parent_id?: string | null;
          sort_order?: number;
          is_active?: boolean;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categories_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "categories_parent_id_fkey";
            columns: ["parent_id"];
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      /** FAZ 2A, migration 0016_categories_brands.sql. Production'a uygulandı. */
      brands: {
        Row: {
          id: string;
          store_id: string;
          name: string;
          slug: string;
          description: string | null;
          logo_url: string | null;
          is_active: boolean;
          seo_title: string | null;
          seo_description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          name: string;
          slug: string;
          description?: string | null;
          logo_url?: string | null;
          is_active?: boolean;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          logo_url?: string | null;
          is_active?: boolean;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brands_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      /** Migration 0038_brand_models.sql — merkezi marka/model kataloğu. No updated_at (option_values ile aynı gerekçe). */
      brand_models: {
        Row: {
          id: string;
          store_id: string;
          brand_id: string;
          name: string;
          sort_order: number;
          created_at: string;
          /** Migration 0079 — Silahını Seç model kartı görseli (store-branding public URL). null: ilk uyumlu ürünün görseli kullanılır. */
          image_url: string | null;
        };
        Insert: {
          id?: string;
          store_id: string;
          brand_id: string;
          name: string;
          sort_order?: number;
          created_at?: string;
          image_url?: string | null;
        };
        Update: {
          id?: string;
          store_id?: string;
          brand_id?: string;
          name?: string;
          sort_order?: number;
          created_at?: string;
          image_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "brand_models_brand_id_store_id_fkey";
            columns: ["brand_id", "store_id"];
            referencedRelation: "brands";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * FAZ 2A, migration 0017_products.sql. Production'a uygulandı.
       * category_id/brand_id: composite FK (col, store_id) -> categories/brands(id, store_id),
       * `on delete set null (category_id)` / `on delete set null (brand_id)` — store_id ASLA null olmaz
       * (bkz. P0 MIGRATION HARDENING FIX raporu). sku NULLABLE'dır (DB'de `not null` yok) — app-layer'da
       * (lib/validation/product.ts) zorunlu kılınması ayrı bir iş kararı, DB kısıtı değil. is_published
       * KOLONU YOK (bilinçli — bkz. migration dosyasının kendi header yorumu): is_active tek başına hem
       * admin togglesı hem anon RLS kapısı, store_homepage_sections/store_navigation_items ile aynı desen.
       */
      products: {
        Row: {
          id: string;
          store_id: string;
          category_id: string | null;
          brand_id: string | null;
          name: string;
          slug: string;
          sku: string | null;
          /** FAZ 9, migration 0034_products_models_array.sql — replaces FAZ 2C-4 STEP 23's single-value `model` (migration 0027). Nullable free-text array (e.g. {"TP9", "TP9 SFx"}) for brand/model storefront filtering — no dictionary/FK, see that migration's header for why. */
          models: string[] | null;
          /** FAZ 2C-6 STEP 25, migration 0028_products_barcode.sql — DRAFT, NOT YET APPLIED. Nullable, store-scoped-unique (`products_barcode_unique`) — no format enforced. Internal commerce field, never exposed in PublicProduct. */
          barcode: string | null;
          short_description: string | null;
          description: string | null;
          price: number;
          compare_at_price: number | null;
          stock: number;
          track_inventory: boolean;
          is_active: boolean;
          sort_order: number;
          seo_title: string | null;
          seo_description: string | null;
          created_at: string;
          updated_at: string;
          is_personalized_non_returnable: boolean;
          /** Migration 0080 — YouTube bağlantısı (temizlenmiş); null: video yok. */
          video_url: string | null;
        };
        Insert: {
          id?: string;
          store_id: string;
          category_id?: string | null;
          brand_id?: string | null;
          name: string;
          slug: string;
          sku?: string | null;
          models?: string[] | null;
          barcode?: string | null;
          short_description?: string | null;
          description?: string | null;
          price: number;
          compare_at_price?: number | null;
          stock?: number;
          track_inventory?: boolean;
          is_active?: boolean;
          sort_order?: number;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
          is_personalized_non_returnable?: boolean;
          video_url?: string | null;
        };
        Update: {
          id?: string;
          store_id?: string;
          category_id?: string | null;
          brand_id?: string | null;
          name?: string;
          slug?: string;
          sku?: string | null;
          models?: string[] | null;
          barcode?: string | null;
          short_description?: string | null;
          description?: string | null;
          price?: number;
          compare_at_price?: number | null;
          stock?: number;
          track_inventory?: boolean;
          is_active?: boolean;
          sort_order?: number;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
          is_personalized_non_returnable?: boolean;
          video_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "products_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_category_id_store_id_fkey";
            columns: ["category_id", "store_id"];
            referencedRelation: "categories";
            referencedColumns: ["id", "store_id"];
          },
          {
            foreignKeyName: "products_brand_id_store_id_fkey";
            columns: ["brand_id", "store_id"];
            referencedRelation: "brands";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * FAZ 2A, migration 0018_product_variants_options.sql. Production'a uygulandı.
       * price/compare_at_price NULLABLE = ürünün fiyatını miras alır (app katmanında çözülür).
       */
      product_variants: {
        Row: {
          id: string;
          store_id: string;
          product_id: string;
          sku: string | null;
          name: string;
          price: number | null;
          compare_at_price: number | null;
          stock: number;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          product_id: string;
          sku?: string | null;
          name: string;
          price?: number | null;
          compare_at_price?: number | null;
          stock?: number;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          product_id?: string;
          sku?: string | null;
          name?: string;
          price?: number | null;
          compare_at_price?: number | null;
          stock?: number;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_variants_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_variants_product_id_store_id_fkey";
            columns: ["product_id", "store_id"];
            referencedRelation: "products";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * FAZ 2A, migration 0019_product_images.sql. Production'a uygulandı.
       * variant_id: composite FK (variant_id, store_id) -> product_variants(id, store_id),
       * `on delete set null (variant_id)` — store_id ASLA null olmaz. storage_path bir Supabase
       * Storage BUCKET PATH'idir, public URL DEĞİL (bkz. migration'ın kendi header yorumu).
       * DİKKAT: bu tabloda updated_at KOLONU YOK (diğer FAZ 2A tablolarının aksine).
       */
      product_images: {
        Row: {
          id: string;
          store_id: string;
          product_id: string;
          variant_id: string | null;
          /** Vitrin V4, migration 0078 — görselin bağlı olduğu seçenek değeri (on delete set null). */
          option_value_id: string | null;
          storage_path: string;
          alt_text: string | null;
          sort_order: number;
          is_primary: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          product_id: string;
          variant_id?: string | null;
          option_value_id?: string | null;
          storage_path: string;
          alt_text?: string | null;
          sort_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          product_id?: string;
          variant_id?: string | null;
          option_value_id?: string | null;
          storage_path?: string;
          alt_text?: string | null;
          sort_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_images_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_images_product_id_store_id_fkey";
            columns: ["product_id", "store_id"];
            referencedRelation: "products";
            referencedColumns: ["id", "store_id"];
          },
          {
            foreignKeyName: "product_images_variant_id_store_id_fkey";
            columns: ["variant_id", "store_id"];
            referencedRelation: "product_variants";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * FAZ 2A, migration 0018_product_variants_options.sql. Production'a uygulandı.
       * DİKKAT: is_active KOLONU YOK — option_groups dashboard/configurator-only'dir (anon SELECT
       * policy'si yok), gizlenecek bir "public" görünüm olmadığı için bir bayrağa ihtiyaç yok.
       */
      option_groups: {
        Row: {
          id: string;
          store_id: string;
          product_id: string;
          name: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          product_id: string;
          name: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          product_id?: string;
          name?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "option_groups_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "option_groups_product_id_store_id_fkey";
            columns: ["product_id", "store_id"];
            referencedRelation: "products";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * FAZ 2A, migration 0018_product_variants_options.sql. Production'a uygulandı.
       * DİKKAT: is_active YOK, updated_at YOK — satırlar etkin olarak değişmez kimlikler
       * (sadece sort_order/silme değişir), bkz. migration'ın kendi header yorumu.
       */
      /** Migration 0081 — mağazanın özel desen kataloğu (süblimasyon). Vitrin aktifleri okur. */
      store_patterns: {
        Row: {
          id: string;
          store_id: string;
          name: string;
          image_url: string;
          thumb_url: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          name: string;
          image_url: string;
          thumb_url?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          name?: string;
          image_url?: string;
          thumb_url?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_patterns_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      option_values: {
        Row: {
          id: string;
          store_id: string;
          option_group_id: string;
          value: string;
          sort_order: number;
          requires_pattern: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          option_group_id: string;
          value: string;
          sort_order?: number;
          requires_pattern?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          option_group_id?: string;
          value?: string;
          sort_order?: number;
          requires_pattern?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "option_values_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "option_values_group_id_store_id_fkey";
            columns: ["option_group_id", "store_id"];
            referencedRelation: "option_groups";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * FAZ 2A, migration 0018_product_variants_options.sql. Production'a uygulandı.
       * Saf junction tablo — kendi `id`'si, `created_at`/`updated_at`'ı YOK; primary key
       * (variant_id, option_value_id) çiftidir. variant_id yönü CASCADE, option_value_id yönü
       * RESTRICT (bilinçli asimetri, bkz. migration'ın kendi header yorumu).
       */
      variant_option_values: {
        Row: {
          variant_id: string;
          option_value_id: string;
          store_id: string;
        };
        Insert: {
          variant_id: string;
          option_value_id: string;
          store_id: string;
        };
        Update: {
          variant_id?: string;
          option_value_id?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "variant_option_values_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "variant_option_values_variant_id_store_id_fkey";
            columns: ["variant_id", "store_id"];
            referencedRelation: "product_variants";
            referencedColumns: ["id", "store_id"];
          },
          {
            foreignKeyName: "variant_option_values_option_value_id_store_id_fkey";
            columns: ["option_value_id", "store_id"];
            referencedRelation: "option_values";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * FAZ 2C-2, migration 0022_product_addons.sql. HENÜZ production'a uygulanmadı.
       * Product-scoped opsiyonel ek parça/hizmet (variant ile KARIŞTIRILMAMALI — bkz.
       * migration'ın kendi header yorumu). price_delta ana ürün/variant fiyatını EZMEZ,
       * server-authoritative olarak üstüne eklenir (bkz. lib/commerce/pricing.ts, sonraki adım).
       */
      product_addons: {
        Row: {
          id: string;
          store_id: string;
          product_id: string;
          name: string;
          sku: string | null;
          price_delta: number;
          stock: number | null;
          track_inventory: boolean;
          image_url: string | null;
          is_required: boolean;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
          is_personalized_non_returnable: boolean;
        };
        Insert: {
          id?: string;
          store_id: string;
          product_id: string;
          name: string;
          sku?: string | null;
          price_delta?: number;
          stock?: number | null;
          track_inventory?: boolean;
          image_url?: string | null;
          is_required?: boolean;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
          is_personalized_non_returnable?: boolean;
        };
        Update: {
          id?: string;
          store_id?: string;
          product_id?: string;
          name?: string;
          sku?: string | null;
          price_delta?: number;
          stock?: number | null;
          track_inventory?: boolean;
          image_url?: string | null;
          is_required?: boolean;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
          is_personalized_non_returnable?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "product_addons_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_addons_product_id_store_id_fkey";
            columns: ["product_id", "store_id"];
            referencedRelation: "products";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * Faz 21, migration 0039_store_shipping_integrations.sql. RLS açık,
       * SIFIR policy, anon/authenticated'tan tüm yetkiler REVOKE — SADECE
       * service-role (lib/integrations/store-shipping-integration.ts)
       * okur/yazar. api_token/webhook_secret client'a asla dönmez.
       */
      store_shipping_integrations: {
        Row: {
          store_id: string;
          provider: string;
          api_token: string | null;
          webhook_secret: string;
          default_desi: number;
          auto_push_on_confirm: boolean;
          is_active: boolean;
          last_test_at: string | null;
          last_test_ok: boolean | null;
          last_test_message: string | null;
          last_webhook_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          provider?: string;
          api_token?: string | null;
          webhook_secret: string;
          default_desi?: number;
          auto_push_on_confirm?: boolean;
          is_active?: boolean;
          last_test_at?: string | null;
          last_test_ok?: boolean | null;
          last_test_message?: string | null;
          last_webhook_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          store_id?: string;
          provider?: string;
          api_token?: string | null;
          webhook_secret?: string;
          default_desi?: number;
          auto_push_on_confirm?: boolean;
          is_active?: boolean;
          last_test_at?: string | null;
          last_test_ok?: boolean | null;
          last_test_message?: string | null;
          last_webhook_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_shipping_integrations_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      /**
       * Faz 22, migration 0040 — magaza basina iyzico ayarlari. RLS acik,
       * SIFIR policy, anon/authenticated REVOKE: yalnizca service-role
       * (lib/integrations/store-payment-integration.ts). api_key/secret_key
       * client'a asla donmez.
       */
      store_payment_integrations: {
        Row: {
          store_id: string;
          provider: string;
          api_key: string | null;
          secret_key: string | null;
          mode: PaymentIntegrationMode;
          is_active: boolean;
          last_test_at: string | null;
          last_test_ok: boolean | null;
          last_test_message: string | null;
          last_webhook_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          provider?: string;
          api_key?: string | null;
          secret_key?: string | null;
          mode?: PaymentIntegrationMode;
          is_active?: boolean;
          last_test_at?: string | null;
          last_test_ok?: boolean | null;
          last_test_message?: string | null;
          last_webhook_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          store_id?: string;
          provider?: string;
          api_key?: string | null;
          secret_key?: string | null;
          mode?: PaymentIntegrationMode;
          is_active?: boolean;
          last_test_at?: string | null;
          last_test_ok?: boolean | null;
          last_test_message?: string | null;
          last_webhook_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_payment_integrations_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      /** Faz 27, migration 0043 — ürün ↔ kategori (çoklu). is_primary satırı products.category_id ile trigger üzerinden senkron. */
      /** Faz 30, migration 0045 — mağaza iade ayarları (editor+ okur, admin-tier yazar). */
      store_return_settings: {
        Row: {
          store_id: string;
          returns_enabled: boolean;
          return_window_days: number;
          return_carrier_name: string | null;
          return_code: string | null;
          return_instructions: string | null;
          return_address: string | null;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          returns_enabled?: boolean;
          return_window_days?: number;
          return_carrier_name?: string | null;
          return_code?: string | null;
          return_instructions?: string | null;
          return_address?: string | null;
          updated_at?: string;
        };
        Update: {
          store_id?: string;
          returns_enabled?: boolean;
          return_window_days?: number;
          return_carrier_name?: string | null;
          return_code?: string | null;
          return_instructions?: string | null;
          return_address?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      /** Faz 30, migration 0045 — iptal/iade talepleri. INSERT yalnız service-role. */
      order_returns: {
        Row: {
          id: string;
          store_id: string;
          order_id: string;
          return_number: number;
          kind: OrderReturnKind;
          status: OrderReturnStatus;
          reason: OrderReturnReason;
          customer_note: string | null;
          channel: OrderReturnChannel;
          refund_method: OrderReturnRefundMethod | null;
          refund_amount: number;
          refund_reference: string | null;
          refunded_at: string | null;
          return_code: string | null;
          return_carrier_name: string | null;
          return_instructions_snapshot: string | null;
          admin_note: string | null;
          rejection_reason: string | null;
          restock: boolean;
          requested_at: string;
          decided_at: string | null;
          handed_to_carrier_at: string | null;
          received_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          order_id: string;
          kind: OrderReturnKind;
          status?: OrderReturnStatus;
          reason: OrderReturnReason;
          customer_note?: string | null;
          channel: OrderReturnChannel;
          refund_method?: OrderReturnRefundMethod | null;
          refund_amount?: number;
          refund_reference?: string | null;
          refunded_at?: string | null;
          return_code?: string | null;
          return_carrier_name?: string | null;
          return_instructions_snapshot?: string | null;
          admin_note?: string | null;
          rejection_reason?: string | null;
          restock?: boolean;
          requested_at?: string;
          decided_at?: string | null;
          handed_to_carrier_at?: string | null;
          received_at?: string | null;
        };
        Update: {
          status?: OrderReturnStatus;
          refund_method?: OrderReturnRefundMethod | null;
          refund_amount?: number;
          refund_reference?: string | null;
          refunded_at?: string | null;
          return_code?: string | null;
          return_carrier_name?: string | null;
          return_instructions_snapshot?: string | null;
          admin_note?: string | null;
          rejection_reason?: string | null;
          restock?: boolean;
          decided_at?: string | null;
          handed_to_carrier_at?: string | null;
          received_at?: string | null;
        };
        Relationships: [];
      };
      /** Faz 30, migration 0045 — talep kalemleri. */
      order_return_items: {
        Row: {
          id: string;
          store_id: string;
          return_id: string;
          order_item_id: string;
          quantity: number;
          refund_amount: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          return_id: string;
          order_item_id: string;
          quantity: number;
          refund_amount?: number;
        };
        Update: {
          quantity?: number;
          refund_amount?: number;
        };
        Relationships: [];
      };
      /** Faz 30, migration 0045 — IBAN (kişisel veri). Policy YOK; yalnız service-role. */
      order_return_bank_details: {
        Row: {
          return_id: string;
          store_id: string;
          account_holder: string;
          iban: string;
          created_at: string;
        };
        Insert: {
          return_id: string;
          store_id: string;
          account_holder: string;
          iban: string;
        };
        Update: {
          account_holder?: string;
          iban?: string;
        };
        Relationships: [];
      };
      /** Faz 31, migration 0046 — kargo ücreti ayarı (vitrin okur, admin-tier yazar). */
      store_shipping_fee_settings: {
        Row: {
          store_id: string;
          shipping_fee: number;
          free_shipping_threshold: number | null;
          threshold_basis: "before_discount" | "after_discount";
          cod_fee: number;
          bank_transfer_discount_percent: number;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          shipping_fee?: number;
          free_shipping_threshold?: number | null;
          threshold_basis?: "before_discount" | "after_discount";
          cod_fee?: number;
          bank_transfer_discount_percent?: number;
        };
        Update: {
          shipping_fee?: number;
          free_shipping_threshold?: number | null;
          threshold_basis?: "before_discount" | "after_discount";
          cod_fee?: number;
          bank_transfer_discount_percent?: number;
        };
        Relationships: [];
      };
      /** Faz 32, migration 0047 — başarısız indirim kodu denemeleri (yalnız service-role; anahtar = HMAC(mağaza+IP)). */
      discount_code_attempts: {
        Row: {
          id: number;
          store_id: string;
          key_hash: string;
          created_at: string;
        };
        Insert: {
          store_id: string;
          key_hash: string;
          created_at?: string;
        };
        Update: {
          created_at?: string;
        };
        Relationships: [];
      };
      /** Faz 33, migration 0048 — satıcı kimliği (vitrin okur, admin yazar). */
      store_seller_profiles: {
        Row: {
          store_id: string;
          legal_name: string;
          owner_name: string | null;
          tax_number: string | null;
          tax_office: string | null;
          mersis_number: string | null;
          address: string | null;
          phone: string | null;
          email: string | null;
          kep_address: string | null;
          etbis_info: string | null;
          etbis_url: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          store_id: string;
          legal_name: string;
          owner_name?: string | null;
          tax_number?: string | null;
          tax_office?: string | null;
          mersis_number?: string | null;
          address?: string | null;
          phone?: string | null;
          email?: string | null;
          kep_address?: string | null;
          etbis_info?: string | null;
          etbis_url?: string | null;
          updated_by?: string | null;
        };
        Update: {
          legal_name?: string;
          owner_name?: string | null;
          tax_number?: string | null;
          tax_office?: string | null;
          mersis_number?: string | null;
          address?: string | null;
          phone?: string | null;
          email?: string | null;
          kep_address?: string | null;
          etbis_info?: string | null;
          etbis_url?: string | null;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      /** Faz 33, migration 0048 — yasal metin sürümleri (yayımlanmış satır değişmez; yalnız reviewed_*). */
      store_legal_documents: {
        Row: {
          id: string;
          store_id: string;
          kind: LegalDocumentKind;
          title: string;
          body: string;
          version: number;
          status: "published";
          reviewed_by_lawyer: boolean;
          reviewed_at: string | null;
          reviewed_by: string | null;
          created_at: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          store_id: string;
          kind: LegalDocumentKind;
          title: string;
          body: string;
          version: number;
          status?: "published";
          reviewed_by_lawyer?: boolean;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          updated_by?: string | null;
        };
        Update: {
          reviewed_by_lawyer?: boolean;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      /** Faz 33, migration 0048 — siparişte sözleşme kabulü + anlık görüntü (yalnız service-role yazar). */
      order_legal_acceptances: {
        Row: {
          id: string;
          store_id: string;
          order_id: string;
          pre_information_document_id: string;
          distance_sales_document_id: string;
          pre_information_version: number;
          distance_sales_version: number;
          pre_information_snapshot: string;
          distance_sales_snapshot: string;
          accepted_at: string;
          marketing_consent: boolean;
          marketing_consent_text: string | null;
          created_at: string;
        };
        Insert: {
          store_id: string;
          order_id: string;
          pre_information_document_id: string;
          distance_sales_document_id: string;
          pre_information_version: number;
          distance_sales_version: number;
          pre_information_snapshot: string;
          distance_sales_snapshot: string;
          accepted_at?: string;
          marketing_consent?: boolean;
          marketing_consent_text?: string | null;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      /** Faz 35, migration 0051 — mağaza başına Meta Pixel / GA4 / Google Ads (vitrin okur, admin yazar). */
      store_tracking_settings: {
        Row: {
          store_id: string;
          meta_pixel_id: string | null;
          meta_enabled: boolean;
          ga4_measurement_id: string | null;
          ga4_enabled: boolean;
          google_ads_id: string | null;
          google_ads_purchase_label: string | null;
          google_ads_enabled: boolean;
          consent_version: number;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          store_id: string;
          meta_pixel_id?: string | null;
          meta_enabled?: boolean;
          ga4_measurement_id?: string | null;
          ga4_enabled?: boolean;
          google_ads_id?: string | null;
          google_ads_purchase_label?: string | null;
          google_ads_enabled?: boolean;
          consent_version?: number;
          updated_by?: string | null;
        };
        Update: {
          meta_pixel_id?: string | null;
          meta_enabled?: boolean;
          ga4_measurement_id?: string | null;
          ga4_enabled?: boolean;
          google_ads_id?: string | null;
          google_ads_purchase_label?: string | null;
          google_ads_enabled?: boolean;
          consent_version?: number;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      /** Faz 40, migration 0054 — mağaza başına e-posta göndereni ve tür anahtarları. Satır yoksa e-posta gönderilmez. */
      store_email_settings: {
        Row: {
          store_id: string;
          from_name: string;
          from_email: string;
          reply_to_email: string | null;
          order_notification_emails: string[];
          send_order_confirmation: boolean;
          send_shipped: boolean;
          send_cancel_refund: boolean;
          send_store_new_order: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          from_name: string;
          from_email: string;
          reply_to_email?: string | null;
          order_notification_emails?: string[];
          send_order_confirmation?: boolean;
          send_shipped?: boolean;
          send_cancel_refund?: boolean;
          send_store_new_order?: boolean;
        };
        Update: {
          from_name?: string;
          from_email?: string;
          reply_to_email?: string | null;
          order_notification_emails?: string[];
          send_order_confirmation?: boolean;
          send_shipped?: boolean;
          send_cancel_refund?: boolean;
          send_store_new_order?: boolean;
        };
        Relationships: [];
      };
      /** Faz 40, migration 0056 — mağazanın Havale/EFT bilgileri. Vitrin erişimi yok; panelde yalnız store_admin+. */
      store_bank_transfer_details: {
        Row: {
          store_id: string;
          account_holder: string;
          bank_name: string;
          iban: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          account_holder: string;
          bank_name: string;
          iban: string;
        };
        Update: {
          account_holder?: string;
          bank_name?: string;
          iban?: string;
        };
        Relationships: [];
      };
      /** Faz 40, migration 0054 — sipariş e-postası gönderim kaydı (içerik tutulmaz; yalnız service-role yazar). */
      order_email_log: {
        Row: {
          id: string;
          store_id: string;
          order_id: string | null;
          return_id: string | null;
          kind: string;
          recipient: string;
          provider_message_id: string | null;
          status: string;
          error: string | null;
          attempts: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          order_id?: string | null;
          return_id?: string | null;
          kind: string;
          recipient: string;
          provider_message_id?: string | null;
          status: string;
          error?: string | null;
          attempts?: number;
        };
        Update: {
          recipient?: string;
          provider_message_id?: string | null;
          status?: string;
          error?: string | null;
          attempts?: number;
        };
        Relationships: [];
      };
      /** Faz 39, migration 0052 — mağaza başına vitrin metinleri. Boş alan = parça gösterilmez. */
      store_storefront_texts: {
        Row: {
          store_id: string;
          announcement_items: string[];
          cta_band_title: string | null;
          cta_band_subtitle: string | null;
          own_production_title: string | null;
          own_production_subtitle: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          store_id: string;
          announcement_items?: string[];
          cta_band_title?: string | null;
          cta_band_subtitle?: string | null;
          own_production_title?: string | null;
          own_production_subtitle?: string | null;
        };
        Update: {
          announcement_items?: string[];
          cta_band_title?: string | null;
          cta_band_subtitle?: string | null;
          own_production_title?: string | null;
          own_production_subtitle?: string | null;
        };
        Relationships: [];
      };
      /** Faz 35, migration 0051 — çerez rızası ispatı (yalnız service-role). */
      cookie_consent_records: {
        Row: {
          id: number;
          store_id: string;
          consent_id: string;
          analytics: boolean;
          marketing: boolean;
          consent_version: number;
          cookie_policy_version: number | null;
          action: "accept_all" | "reject_all" | "custom" | "withdraw";
          created_at: string;
        };
        Insert: {
          store_id: string;
          consent_id: string;
          analytics: boolean;
          marketing: boolean;
          consent_version: number;
          cookie_policy_version?: number | null;
          action: "accept_all" | "reject_all" | "custom" | "withdraw";
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      product_categories: {
        Row: {
          product_id: string;
          category_id: string;
          store_id: string;
          is_primary: boolean;
          created_at: string;
        };
        Insert: {
          product_id: string;
          category_id: string;
          store_id: string;
          is_primary?: boolean;
          created_at?: string;
        };
        Update: {
          product_id?: string;
          category_id?: string;
          store_id?: string;
          is_primary?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      /**
       * FAZ 2, migration 0029_orders.sql. No anon RLS policy at all (any
       * operation) — written EXCLUSIVELY via createSupabaseAdminClient()
       * from app/store/[storeSlug]/sepet/actions.ts. store_editor+ can
       * SELECT/UPDATE (status/payment_status/carrier/tracking_number in
       * practice); no DELETE for any role (permanent audit trail).
       * payment_status/paid_at/carrier/tracking_number/shipped_at are
       * FAZ 2.5 additions, folded into this same migration before it was
       * ever applied.
       */
      orders: {
        Row: {
          id: string;
          store_id: string;
          order_number: number;
          status: OrderStatus;
          customer_name: string;
          customer_phone: string;
          customer_email: string | null;
          customer_user_id: string | null;
          address_city: string;
          address_district: string;
          address_line: string;
          address_neighborhood: string | null;
          note: string | null;
          subtotal: number;
          payment_status: PaymentStatus;
          payment_method: string | null;
          paid_at: string | null;
          carrier: string | null;
          tracking_number: string | null;
          shipped_at: string | null;
          created_at: string;
          updated_at: string;
          discount_amount: number;
          discount_code: string | null;
          applied_discount_id: string | null;
          shipping_provider_order_id: string | null;
          shipping_sync_status: ShippingSyncStatus;
          shipping_sync_error: string | null;
          payment_provider: string | null;
          payment_provider_token: string | null;
          payment_provider_payment_id: string | null;
          payment_error: string | null;
          billing_type: BillingType;
          billing_name: string | null;
          billing_identity_number: string | null;
          billing_tax_office: string | null;
          billing_same_as_shipping: boolean;
          billing_address_city: string | null;
          billing_address_district: string | null;
          billing_address_line: string | null;
          delivered_at: string | null;
          is_test: boolean;
          shipping_fee: number;
          cod_fee: number;
          payment_discount_amount: number;
          payment_discount_percent: number | null;
        };
        Insert: {
          id?: string;
          store_id: string;
          order_number?: number;
          status?: OrderStatus;
          customer_name: string;
          customer_phone: string;
          customer_email?: string | null;
          customer_user_id?: string | null;
          address_city: string;
          address_district: string;
          address_line: string;
          address_neighborhood?: string | null;
          note?: string | null;
          subtotal: number;
          payment_status?: PaymentStatus;
          payment_method?: string | null;
          paid_at?: string | null;
          carrier?: string | null;
          tracking_number?: string | null;
          shipped_at?: string | null;
          created_at?: string;
          updated_at?: string;
          discount_amount?: number;
          discount_code?: string | null;
          applied_discount_id?: string | null;
          shipping_provider_order_id?: string | null;
          shipping_sync_status?: ShippingSyncStatus;
          shipping_sync_error?: string | null;
          payment_provider?: string | null;
          payment_provider_token?: string | null;
          payment_provider_payment_id?: string | null;
          payment_error?: string | null;
          billing_type?: BillingType;
          billing_name?: string | null;
          billing_identity_number?: string | null;
          billing_tax_office?: string | null;
          billing_same_as_shipping?: boolean;
          billing_address_city?: string | null;
          billing_address_district?: string | null;
          billing_address_line?: string | null;
          delivered_at?: string | null;
          is_test?: boolean;
          shipping_fee?: number;
          cod_fee?: number;
          payment_discount_amount?: number;
          payment_discount_percent?: number | null;
        };
        Update: {
          id?: string;
          store_id?: string;
          order_number?: number;
          status?: OrderStatus;
          customer_name?: string;
          customer_phone?: string;
          customer_email?: string | null;
          customer_user_id?: string | null;
          address_city?: string;
          address_district?: string;
          address_line?: string;
          address_neighborhood?: string | null;
          note?: string | null;
          subtotal?: number;
          payment_status?: PaymentStatus;
          payment_method?: string | null;
          paid_at?: string | null;
          carrier?: string | null;
          tracking_number?: string | null;
          shipped_at?: string | null;
          created_at?: string;
          updated_at?: string;
          discount_amount?: number;
          discount_code?: string | null;
          applied_discount_id?: string | null;
          shipping_provider_order_id?: string | null;
          shipping_sync_status?: ShippingSyncStatus;
          shipping_sync_error?: string | null;
          payment_provider?: string | null;
          payment_provider_token?: string | null;
          payment_provider_payment_id?: string | null;
          payment_error?: string | null;
          billing_type?: BillingType;
          billing_name?: string | null;
          billing_identity_number?: string | null;
          billing_tax_office?: string | null;
          billing_same_as_shipping?: boolean;
          billing_address_city?: string | null;
          billing_address_district?: string | null;
          billing_address_line?: string | null;
          delivered_at?: string | null;
          is_test?: boolean;
          shipping_fee?: number;
          cod_fee?: number;
          payment_discount_amount?: number;
          payment_discount_percent?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "orders_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_customer_user_id_fkey";
            columns: ["customer_user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_applied_discount_id_fkey";
            columns: ["applied_discount_id"];
            referencedRelation: "customer_discounts";
            referencedColumns: ["id"];
          },
        ];
      };
      /**
       * FAZ 2, migration 0029_orders.sql. product_name/variant_label/
       * unit_price/line_total are SNAPSHOTS taken at order-creation time —
       * never re-read live from products/product_variants afterward.
       * product_id/variant_id are nullable (ON DELETE SET NULL) so a later
       * product/variant deletion never destroys this historical row.
       */
      order_items: {
        Row: {
          id: string;
          store_id: string;
          order_id: string;
          product_id: string | null;
          variant_id: string | null;
          product_name: string;
          variant_label: string | null;
          unit_price: number;
          quantity: number;
          line_total: number;
          pattern_id: string | null;
          pattern_name: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          order_id: string;
          product_id?: string | null;
          variant_id?: string | null;
          product_name: string;
          variant_label?: string | null;
          unit_price: number;
          quantity: number;
          line_total: number;
          pattern_id?: string | null;
          pattern_name?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          order_id?: string;
          product_id?: string | null;
          variant_id?: string | null;
          product_name?: string;
          variant_label?: string | null;
          unit_price?: number;
          quantity?: number;
          line_total?: number;
          pattern_id?: string | null;
          pattern_name?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_order_id_store_id_fkey";
            columns: ["order_id", "store_id"];
            referencedRelation: "orders";
            referencedColumns: ["id", "store_id"];
          },
          {
            foreignKeyName: "order_items_product_id_store_id_fkey";
            columns: ["product_id", "store_id"];
            referencedRelation: "products";
            referencedColumns: ["id", "store_id"];
          },
          {
            foreignKeyName: "order_items_variant_id_store_id_fkey";
            columns: ["variant_id", "store_id"];
            referencedRelation: "product_variants";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * FAZ 2, migration 0029_orders.sql. addon_name/price_delta are
       * SNAPSHOTS, same reasoning as order_items.
       */
      order_item_addons: {
        Row: {
          id: string;
          store_id: string;
          order_item_id: string;
          addon_id: string | null;
          addon_name: string;
          price_delta: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          store_id: string;
          order_item_id: string;
          addon_id?: string | null;
          addon_name: string;
          price_delta: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          store_id?: string;
          order_item_id?: string;
          addon_id?: string | null;
          addon_name?: string;
          price_delta?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_item_addons_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_item_addons_order_item_id_store_id_fkey";
            columns: ["order_item_id", "store_id"];
            referencedRelation: "order_items";
            referencedColumns: ["id", "store_id"];
          },
          {
            foreignKeyName: "order_item_addons_addon_id_store_id_fkey";
            columns: ["addon_id", "store_id"];
            referencedRelation: "product_addons";
            referencedColumns: ["id", "store_id"];
          },
        ];
      };
      /**
       * FAZ 5.1, migration 0031_store_customers.sql. Links a shared
       * Supabase Auth identity (profiles.id) to a specific store's
       * customer base — unique(user_id, store_id), NOT unique on user_id
       * alone, so the same person can be a customer of more than one
       * store. phone is nullable: no UI this phase ever fills it.
       */
      store_customers: {
        Row: {
          id: string;
          user_id: string;
          store_id: string;
          email: string;
          phone: string | null;
          full_name: string | null;
          address_city: string | null;
          address_district: string | null;
          address_neighborhood: string | null;
          address_line: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          store_id: string;
          email: string;
          phone?: string | null;
          full_name?: string | null;
          address_city?: string | null;
          address_district?: string | null;
          address_neighborhood?: string | null;
          address_line?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          store_id?: string;
          email?: string;
          phone?: string | null;
          full_name?: string | null;
          address_city?: string | null;
          address_district?: string | null;
          address_neighborhood?: string | null;
          address_line?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_customers_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "store_customers_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      /**
       * "Aboneler" — migration 0036_customer_discounts.sql. Exactly one of
       * store_customer_id (registered) or guest_email/guest_phone (guest) is
       * set (DB CHECK) — never both, never neither. discount_type='auto'
       * requires store_customer_id NOT NULL (DB CHECK) — see that
       * migration's own security-decision comment for why a guest can never
       * be 'auto' targeted.
       */
      customer_discounts: {
        Row: {
          id: string;
          store_id: string;
          store_customer_id: string | null;
          guest_email: string | null;
          guest_phone: string | null;
          discount_type: CustomerDiscountType;
          code: string | null;
          value_type: CustomerDiscountValueType;
          value: number;
          is_active: boolean;
          expires_at: string | null;
          created_at: string;
          created_by: string;
          /** Faz 12 devamı, migration 0037. NULL = sınırsız. Kullanım SAYISI burada tutulmaz — orders.applied_discount_id sayılarak hesaplanır. */
          max_uses: number | null;
          /** Faz 12 devamı, migration 0037. NULL = şart yok. */
          min_order_amount: number | null;
        };
        Insert: {
          id?: string;
          store_id: string;
          store_customer_id?: string | null;
          guest_email?: string | null;
          guest_phone?: string | null;
          discount_type: CustomerDiscountType;
          code?: string | null;
          value_type: CustomerDiscountValueType;
          value: number;
          is_active?: boolean;
          expires_at?: string | null;
          created_at?: string;
          created_by: string;
          max_uses?: number | null;
          min_order_amount?: number | null;
        };
        Update: {
          id?: string;
          store_id?: string;
          store_customer_id?: string | null;
          guest_email?: string | null;
          guest_phone?: string | null;
          discount_type?: CustomerDiscountType;
          code?: string | null;
          value_type?: CustomerDiscountValueType;
          value?: number;
          is_active?: boolean;
          expires_at?: string | null;
          created_at?: string;
          created_by?: string;
          max_uses?: number | null;
          min_order_amount?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "customer_discounts_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_discounts_store_customer_store_fkey";
            columns: ["store_customer_id"];
            referencedRelation: "store_customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_discounts_created_by_fkey";
            columns: ["created_by"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      /**
       * FAZ 6.2, migration 0033_store_customer_addresses.sql. A signed-in
       * customer's saved delivery addresses, scoped per store. At most one
       * is_default=true per store_customer_id (partial unique index, DB
       * level — see that migration's own comment). label/recipient_name/
       * phone all nullable — a saved address doesn't have to name a
       * different recipient or carry its own phone number.
       */
      store_customer_addresses: {
        Row: {
          id: string;
          user_id: string;
          store_customer_id: string;
          store_id: string;
          label: string | null;
          recipient_name: string | null;
          phone: string | null;
          address_city: string;
          address_district: string;
          address_neighborhood: string | null;
          address_line: string;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          store_customer_id: string;
          store_id: string;
          label?: string | null;
          recipient_name?: string | null;
          phone?: string | null;
          address_city: string;
          address_district: string;
          address_neighborhood?: string | null;
          address_line: string;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          store_customer_id?: string;
          store_id?: string;
          label?: string | null;
          recipient_name?: string | null;
          phone?: string | null;
          address_city?: string;
          address_district?: string;
          address_neighborhood?: string | null;
          address_line?: string;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "store_customer_addresses_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "store_customer_addresses_store_customer_id_fkey";
            columns: ["store_customer_id"];
            referencedRelation: "store_customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "store_customer_addresses_store_id_fkey";
            columns: ["store_id"];
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      /** Faz 33, migration 0048 — aktif mağazaların her yasal metin türünün SON sürümü. */
      store_public_legal_documents: {
        Row: {
          id: string;
          store_id: string;
          kind: LegalDocumentKind;
          title: string;
          body: string;
          version: number;
          created_at: string;
        };
        Relationships: [];
      };
      /** Phase 2, migration 0009_store_profile_settings.sql. Henüz production'a uygulanmadı. Read-only projeksiyon — Insert/Update yok. */
      store_public_settings: {
        Row: {
          store_id: string;
          currency: string;
          locale: string;
          maintenance_mode: boolean;
          maintenance_message: string | null;
        };
        Relationships: [];
      };
      /** FAZ 2C-3, migration 0024_public_storefront_foundation.sql — DRAFT, NOT YET APPLIED to production. Read-only projection — Insert/Update yok. `status='active'` filtresi view tanımının kendisinde. */
      store_public_stores: {
        Row: {
          id: string;
          name: string;
          slug: string;
          status: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      /** Faz 35, migration 0051 — son dönem çerez kararı sayıları (SECURITY DEFINER; içeride is_store_editor_member). */
      store_consent_summary: {
        Args: { p_store_id: string; p_since: string };
        Returns: Array<{ action: string; total: number }>;
      };
      /** Faz 26, migration 0042 — seçenek grubu + değerler + varyantlar + bağlantılar tek transaction'da (SECURITY INVOKER). Dönüş: oluşturulan varyant sayısı. */
      create_product_option_setup: {
        Args: {
          p_store_id: string;
          p_product_id: string;
          p_group: Json | null;
          p_values: Json;
          p_variants: Json;
        };
        Returns: number;
      };
      /** Faz 27, migration 0043 — ürünün kategori kümesini atomik yazar (SECURITY INVOKER). Dönüş: üründeki bağ sayısı. */
      /** Faz 30, migration 0045 — satış raporu satırları (SECURITY INVOKER, RLS geçerli; is_test hariç). */
      store_sales_report_orders: {
        Args: { p_store_id: string; p_from: string; p_to: string };
        Returns: Array<{
          order_id: string;
          order_number: number;
          created_at: string;
          status: OrderStatus;
          payment_status: PaymentStatus;
          payment_method: string | null;
          subtotal: number;
          discount_amount: number;
          item_quantity: number;
          refunded_amount: number;
          customer_name: string;
          shipping_fee: number;
          cod_fee: number;
        }>;
      };
      set_product_categories: {
        Args: {
          p_store_id: string;
          p_product_id: string;
          p_category_ids: string[];
          p_primary_category_id: string | null;
        };
        Returns: number;
      };
      /** Sağlamlık 2, migration 0058 — eski mağaza adresinden yeni adrese yönlendirme hedefi (SECURITY DEFINER; eşleşme yoksa null). */
      resolve_store_slug_redirect: {
        Args: { p_store_id: string; p_entity_type: string; p_slug: string };
        Returns: string | null;
      };
    };
    Enums: {
      customer_status: CustomerStatus;
      website_status: WebsiteStatus;
      app_role: AppRole;
      store_status: StoreStatus;
      order_status: OrderStatus;
      payment_status: PaymentStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
