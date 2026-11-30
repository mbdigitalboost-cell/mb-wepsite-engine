-- [karpanel] Bağlantılar genişlemesi: Meta reklam + Basit Kargo (Faz 6 devamı).
-- connections artık üç sağlayıcı taşır; Shopify'a özgü alanlar yalnız
-- shopify satırında zorunludur. config: sağlayıcıya özel ayar (Meta:
-- ad_account_id + token bitiş tahmini; Basit Kargo: boş — secret
-- webhook_secret kolonunda). Tablolar müşteriye kapalı kalmaya devam eder.

alter table karpanel.connections
  alter column shop_domain drop not null,
  alter column access_token drop not null,
  alter column webhook_secret drop not null;
alter table karpanel.connections drop constraint connections_provider_check;
alter table karpanel.connections drop constraint connections_shop_domain_check;
alter table karpanel.connections
  add constraint connections_provider_check
    check (provider in ('shopify', 'meta', 'basitkargo')),
  add constraint connections_shopify_fields
    check (
      provider <> 'shopify'
      or (
        shop_domain is not null
        and access_token is not null
        and webhook_secret is not null
        and shop_domain ~ '^[a-z0-9][a-z0-9-]*\.myshopify\.com$'
      )
    ),
  add constraint connections_meta_fields
    check (provider <> 'meta' or access_token is not null),
  add constraint connections_basitkargo_fields
    check (provider <> 'basitkargo' or webhook_secret is not null),
  add column config jsonb not null default '{}'::jsonb;

-- Kargo eşlemesi için takip numarası (Shopify fulfillment'tan yakalanır,
-- Basit Kargo webhook'u barcode ile eşler).
alter table karpanel.orders add column tracking_no text;
create index orders_tracking_idx on karpanel.orders(tenant_id, tracking_no);

-- Meta token bitiş uyarısı da sent_notices'tan tekrar korumalı gitsin.
alter table karpanel.sent_notices drop constraint sent_notices_kind_check;
alter table karpanel.sent_notices
  add constraint sent_notices_kind_check
    check (kind in ('demo_uyari', 'abonelik_uyari', 'kredi_bitti', 'meta_token'));
