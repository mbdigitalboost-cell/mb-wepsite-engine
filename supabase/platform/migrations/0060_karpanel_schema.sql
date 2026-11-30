-- 0060 — [karpanel] Faz 2a: KârPanel'in AYRI şeması (çok kiracılı kâr takip SaaS'ı).
--
-- İzolasyon tasarımı (SITE_IZOLASYON.md + KARPANEL_FAZ2 planı):
--  * Bütün tablolar `karpanel` şemasında durur: public'teki platform/mağaza
--    tablolarıyla isim uzayı ayrı, aralarında TEK BİR FK bile yok. Tek dış
--    referans auth.users'tır (giriş hesapları; app_metadata.app='karpanel').
--  * Her iş tablosunda tenant_id + RLS: bir müşteri yalnız kendi tenant'ının
--    satırlarını görür. Eşleme: auth.uid() → karpanel.tenant_users.
--  * Tenant'lar kendi verisini YAZABİLİR ama tenants/settings/credit_ledger
--    gibi "yönetim" tabloları salt okunur; oraya yalnız panel (service role,
--    sunucu tarafı) yazar. Kredi hareketi defter (ledger) olduğu için
--    güncellenmez/silinmez, yalnız eklenir.
--  * Red Kalkanı havuzu (risk_pool) tenant'lar ARASI ortak ağdır ama ham
--    tablo kimseye açılmaz: sorgu yalnız security definer fonksiyonla,
--    hash'le, sayı döner (hangi tenant'ın bildirdiği görünmez).
--
-- Not: üst plandaki "demo_accounts" ayrı tablo yerine tenants.status +
-- demo_expires_at olarak sadeleşti (tek doğruluk kaynağı).

create schema if not exists karpanel;

grant usage on schema karpanel to authenticated, service_role;
-- anon'a usage YOK: KârPanel verisi girişsiz hiç okunamaz.

-- ---------------------------------------------------------------- tenants
create table karpanel.tenants (
  id               uuid        primary key default gen_random_uuid(),
  name             text        not null check (length(name) between 1 and 120),
  slug             text        not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  status           text        not null default 'demo'
                               check (status in ('demo', 'active', 'frozen', 'closed')),
  demo_expires_at  timestamptz,
  subscription_until timestamptz,
  subscription_note  text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table karpanel.tenant_users (
  id            uuid        primary key default gen_random_uuid(),
  tenant_id     uuid        not null references karpanel.tenants(id) on delete cascade,
  auth_user_id  uuid        not null unique references auth.users(id) on delete cascade,
  role          text        not null default 'owner' check (role in ('owner', 'staff')),
  created_at    timestamptz not null default now()
);
create index tenant_users_tenant_idx on karpanel.tenant_users(tenant_id);

-- Üyenin tenant'ları (RLS politikalarının tek kaynağı; definer: tenant_users'a
-- doğrudan select hakkı vermeden eşlemeyi çözer).
create function karpanel.my_tenant_ids()
returns setof uuid
language sql
security definer
set search_path = ''
stable
as $$
  select tenant_id from karpanel.tenant_users where auth_user_id = (select auth.uid());
$$;
revoke all on function karpanel.my_tenant_ids() from public;
grant execute on function karpanel.my_tenant_ids() to authenticated;

-- Aynı auth havuzunu mağaza müşterileri de kullanıyor (tek platform projesi);
-- "KârPanel üyesi mi" sorusu bu fonksiyonla sorulur ve karpanel'e özgü
-- okumalar (settings, risk ağı) buna bağlanır.
create function karpanel.is_member()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (select 1 from karpanel.tenant_users where auth_user_id = (select auth.uid()));
$$;
revoke all on function karpanel.is_member() from public;
grant execute on function karpanel.is_member() to authenticated;

-- ---------------------------------------------------------------- settings (global)
create table karpanel.settings (
  key        text        primary key,
  value      jsonb       not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

insert into karpanel.settings (key, value) values
  ('abonelik',     '{"aylik_try": 599, "lansman_try": 399, "lansman_ay": 3, "lansman_kisi": 20}'),
  ('kredi_paketleri', '[{"adet":1,"fiyat_try":349},{"adet":3,"fiyat_try":899},{"adet":10,"fiyat_try":2490}]'),
  ('kredi_kurallari', '{"gecerlilik_ay":6,"gunluk_derin":3,"aylik_lite":2,"cache_gun":30}');

-- ---------------------------------------------------------------- kredi defteri
create table karpanel.credit_ledger (
  id         uuid        primary key default gen_random_uuid(),
  tenant_id  uuid        not null references karpanel.tenants(id) on delete cascade,
  delta      integer     not null check (delta <> 0),
  reason     text        not null check (length(reason) between 1 and 300),
  package    text,
  price_try  numeric(10,2),
  expires_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index credit_ledger_tenant_idx on karpanel.credit_ledger(tenant_id, created_at desc);

-- ---------------------------------------------------------------- ürünler
create table karpanel.products (
  id             uuid        primary key default gen_random_uuid(),
  tenant_id      uuid        not null references karpanel.tenants(id) on delete cascade,
  name           text        not null check (length(name) between 1 and 200),
  sku            text,
  unit_cost      numeric(10,2) not null default 0,
  packaging_cost numeric(10,2) not null default 0,
  active         boolean     not null default true,
  created_at     timestamptz not null default now(),
  unique (tenant_id, sku)
);
create index products_tenant_idx on karpanel.products(tenant_id);

-- ---------------------------------------------------------------- siparişler
create table karpanel.orders (
  id               uuid        primary key default gen_random_uuid(),
  tenant_id        uuid        not null references karpanel.tenants(id) on delete cascade,
  order_no         text        not null,
  channel          text        not null default 'Shopify'
                               check (channel in ('Shopify', 'WhatsApp', 'Instagram', 'Telefon')),
  customer_name    text,
  phone            text,
  city             text,
  status           text        not null default 'Hazırlanıyor'
                               check (status in ('Hazırlanıyor', 'Kargoda', 'Teslim', 'İade', 'İptal')),
  cod              boolean     not null default true,
  cod_confirmation text        not null default 'Bekliyor'
                               check (cod_confirmation in ('Bekliyor', 'Onaylandı', 'Ulaşılamadı')),
  total            numeric(12,2) not null default 0,
  shipping_cost    numeric(10,2) not null default 0,
  payment_fee      numeric(10,2) not null default 0,
  pay_term_days    integer,
  payout_id        uuid,
  ordered_at       date        not null default current_date,
  delivered_at     date,
  created_at       timestamptz not null default now(),
  unique (tenant_id, order_no)
);
create index orders_tenant_date_idx on karpanel.orders(tenant_id, ordered_at desc);

create table karpanel.order_items (
  id         uuid          primary key default gen_random_uuid(),
  tenant_id  uuid          not null references karpanel.tenants(id) on delete cascade,
  order_id   uuid          not null references karpanel.orders(id) on delete cascade,
  product_id uuid          references karpanel.products(id) on delete set null,
  name       text          not null,
  qty        integer       not null check (qty > 0),
  unit_price numeric(10,2) not null default 0,
  unit_cost  numeric(10,2) not null default 0
);
create index order_items_order_idx on karpanel.order_items(order_id);
create index order_items_tenant_idx on karpanel.order_items(tenant_id);

-- ---------------------------------------------------------------- reklam / stok
create table karpanel.ad_spend (
  id         uuid          primary key default gen_random_uuid(),
  tenant_id  uuid          not null references karpanel.tenants(id) on delete cascade,
  spend_date date          not null,
  source     text          not null default 'Meta',
  amount     numeric(12,2) not null default 0,
  unique (tenant_id, spend_date, source)
);

create table karpanel.stock_moves (
  id         uuid        primary key default gen_random_uuid(),
  tenant_id  uuid        not null references karpanel.tenants(id) on delete cascade,
  product_id uuid        not null references karpanel.products(id) on delete cascade,
  delta      integer     not null check (delta <> 0),
  reason     text,
  created_at timestamptz not null default now()
);
create index stock_moves_tenant_idx on karpanel.stock_moves(tenant_id, product_id);

-- ---------------------------------------------------------------- hakediş (Param Nerede?)
create table karpanel.payouts (
  id              uuid          primary key default gen_random_uuid(),
  tenant_id       uuid          not null references karpanel.tenants(id) on delete cascade,
  source          text          not null,
  expected_date   date,
  received_date   date,
  expected_amount numeric(12,2) not null default 0,
  received_amount numeric(12,2),
  note            text,
  created_at      timestamptz   not null default now()
);
create index payouts_tenant_idx on karpanel.payouts(tenant_id, expected_date);

-- orders.payout_id ancak payouts kurulduktan sonra bağlanabilir.
alter table karpanel.orders
  add constraint orders_payout_fk
  foreign key (payout_id) references karpanel.payouts(id) on delete set null;

-- ---------------------------------------------------------------- Red Kalkanı
create table karpanel.risk_pool (
  id         uuid        primary key default gen_random_uuid(),
  tenant_id  uuid        not null references karpanel.tenants(id) on delete cascade,
  phone_hash text        not null check (length(phone_hash) = 64),
  reason     text        not null default 'İade/red'
               check (reason in ('İade/red', 'Ulaşılamadı', 'Sahte sipariş')),
  created_at timestamptz not null default now(),
  unique (tenant_id, phone_hash)
);
create index risk_pool_hash_idx on karpanel.risk_pool(phone_hash);

-- Ağ sorgusu: hash kaç farklı mağazada işaretli? Ham tabloyu açmadan sayı döner.
create function karpanel.risk_count(p_phone_hash text)
returns integer
language sql
security definer
set search_path = ''
stable
as $$
  select case when karpanel.is_member()
    then (select count(distinct tenant_id)::integer
          from karpanel.risk_pool
          where phone_hash = p_phone_hash)
    else 0 end;
$$;
revoke all on function karpanel.risk_count(text) from public;
grant execute on function karpanel.risk_count(text) to authenticated;

-- ---------------------------------------------------------------- kampanyalar
create table karpanel.campaigns (
  id         uuid        primary key default gen_random_uuid(),
  tenant_id  uuid        not null references karpanel.tenants(id) on delete cascade,
  name       text        not null,
  message    text        not null,
  sent_count integer     not null default 0,
  created_at timestamptz not null default now()
);
create index campaigns_tenant_idx on karpanel.campaigns(tenant_id);

create table karpanel.optouts (
  id         uuid        primary key default gen_random_uuid(),
  tenant_id  uuid        not null references karpanel.tenants(id) on delete cascade,
  phone_hash text        not null check (length(phone_hash) = 64),
  created_at timestamptz not null default now(),
  unique (tenant_id, phone_hash)
);

-- ---------------------------------------------------------------- Pazar Radarı (concierge)
create table karpanel.analysis_requests (
  id           uuid        primary key default gen_random_uuid(),
  tenant_id    uuid        not null references karpanel.tenants(id) on delete cascade,
  url          text        not null,
  kind         text        not null default 'deep' check (kind in ('deep', 'lite')),
  status       text        not null default 'pending'
                           check (status in ('pending', 'processing', 'done', 'rejected')),
  credit_cost  integer     not null default 1,
  report_path  text,
  admin_note   text,
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);
create index analysis_requests_status_idx on karpanel.analysis_requests(status, created_at);
create index analysis_requests_tenant_idx on karpanel.analysis_requests(tenant_id, created_at desc);

-- ================================================================ RLS
-- Politika deseni: tenant kendi satırlarını okur; iş tablolarına yazar;
-- yönetim tabloları (tenants, tenant_users, settings, credit_ledger,
-- analysis_requests'in admin alanları) yalnız service role'den yazılır.
-- risk_pool ve optouts'a tenant yalnız ekleme yapar (defter gibi).

alter table karpanel.tenants           enable row level security;
alter table karpanel.tenant_users      enable row level security;
alter table karpanel.settings          enable row level security;
alter table karpanel.credit_ledger     enable row level security;
alter table karpanel.products          enable row level security;
alter table karpanel.orders            enable row level security;
alter table karpanel.order_items       enable row level security;
alter table karpanel.ad_spend          enable row level security;
alter table karpanel.stock_moves       enable row level security;
alter table karpanel.payouts           enable row level security;
alter table karpanel.risk_pool         enable row level security;
alter table karpanel.campaigns         enable row level security;
alter table karpanel.optouts           enable row level security;
alter table karpanel.analysis_requests enable row level security;

-- Okuma: kendi tenant'ı.
create policy tenants_select on karpanel.tenants
  for select to authenticated using (id in (select karpanel.my_tenant_ids()));
create policy tenant_users_select on karpanel.tenant_users
  for select to authenticated using (tenant_id in (select karpanel.my_tenant_ids()));
create policy settings_select on karpanel.settings
  for select to authenticated using (karpanel.is_member());
create policy credit_ledger_select on karpanel.credit_ledger
  for select to authenticated using (tenant_id in (select karpanel.my_tenant_ids()));

-- İş tabloları: tam CRUD (kendi tenant'ında).
create policy products_all on karpanel.products
  for all to authenticated
  using (tenant_id in (select karpanel.my_tenant_ids()))
  with check (tenant_id in (select karpanel.my_tenant_ids()));
create policy orders_all on karpanel.orders
  for all to authenticated
  using (tenant_id in (select karpanel.my_tenant_ids()))
  with check (tenant_id in (select karpanel.my_tenant_ids()));
create policy order_items_all on karpanel.order_items
  for all to authenticated
  using (tenant_id in (select karpanel.my_tenant_ids()))
  with check (tenant_id in (select karpanel.my_tenant_ids()));
create policy ad_spend_all on karpanel.ad_spend
  for all to authenticated
  using (tenant_id in (select karpanel.my_tenant_ids()))
  with check (tenant_id in (select karpanel.my_tenant_ids()));
create policy stock_moves_all on karpanel.stock_moves
  for all to authenticated
  using (tenant_id in (select karpanel.my_tenant_ids()))
  with check (tenant_id in (select karpanel.my_tenant_ids()));
create policy payouts_all on karpanel.payouts
  for all to authenticated
  using (tenant_id in (select karpanel.my_tenant_ids()))
  with check (tenant_id in (select karpanel.my_tenant_ids()));
create policy campaigns_all on karpanel.campaigns
  for all to authenticated
  using (tenant_id in (select karpanel.my_tenant_ids()))
  with check (tenant_id in (select karpanel.my_tenant_ids()));

-- Defter gibi tablolar: ekleme + kendi kayıtlarını okuma (risk_pool'da okuma
-- yok — ağ yalnız risk_count() ile sorulur).
create policy risk_pool_insert on karpanel.risk_pool
  for insert to authenticated
  with check (tenant_id in (select karpanel.my_tenant_ids()));
create policy optouts_select on karpanel.optouts
  for select to authenticated using (tenant_id in (select karpanel.my_tenant_ids()));
create policy optouts_insert on karpanel.optouts
  for insert to authenticated
  with check (tenant_id in (select karpanel.my_tenant_ids()));

-- Pazar Radarı: müşteri talep açar ve kendi taleplerini izler; durumu/raporu
-- yalnız panel (service role) değiştirir.
create policy analysis_requests_select on karpanel.analysis_requests
  for select to authenticated using (tenant_id in (select karpanel.my_tenant_ids()));
create policy analysis_requests_insert on karpanel.analysis_requests
  for insert to authenticated
  with check (tenant_id in (select karpanel.my_tenant_ids()));

-- Tablo yetkileri (RLS politikaları ancak grant'la birlikte işler).
grant select on all tables in schema karpanel to authenticated;
grant insert, update, delete on karpanel.products, karpanel.orders,
  karpanel.order_items, karpanel.ad_spend, karpanel.stock_moves,
  karpanel.payouts, karpanel.campaigns to authenticated;
grant insert on karpanel.risk_pool, karpanel.optouts, karpanel.analysis_requests to authenticated;
grant all on all tables in schema karpanel to service_role;
