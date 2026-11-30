-- [karpanel] Bağlantılar (Faz 6): tenant başına Shopify bağlantısı.
-- access_token ve webhook_secret müşteriye GERİ OKUTULMAZ: RLS açık,
-- policy/grant yok → yalnız service role (lib/sites/karpanel/shopify.ts,
-- belgeli istisna). Webhook, mağazayı shop_domain'den çözer ve o domain
-- TEK tenant'a kilitlidir (unique) — plan kuralı: anahtar değişse bile
-- başka mağazanın siparişi kabul edilmez.

create table karpanel.connections (
  id             uuid        primary key default gen_random_uuid(),
  tenant_id      uuid        not null references karpanel.tenants(id) on delete cascade,
  provider       text        not null default 'shopify' check (provider = 'shopify'),
  shop_domain    text        not null check (shop_domain ~ '^[a-z0-9][a-z0-9-]*\.myshopify\.com$'),
  access_token   text        not null,
  webhook_secret text        not null,
  status         text        not null default 'active' check (status in ('active', 'disabled')),
  last_sync_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (tenant_id, provider),
  unique (shop_domain)
);
alter table karpanel.connections enable row level security;

-- Plan kuralı: mağaza bağlantısı ayda en çok 1 kez DEĞİŞTİRİLEBİLİR
-- (ilk kurulum sayılmaz). Sayaç DB'de; admin desteği sonra.
create table karpanel.conn_changes (
  tenant_id uuid    not null references karpanel.tenants(id) on delete cascade,
  month     text    not null check (month ~ '^\d{4}-\d{2}$'),
  cnt       integer not null default 0,
  primary key (tenant_id, month)
);
alter table karpanel.conn_changes enable row level security;
