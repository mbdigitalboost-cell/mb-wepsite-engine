-- [kibrisfile] Kıbrıs File — m² fiyatları ve teklif talepleri (panelden yönetim).
--
-- Tablolar `public` şemasında, `kibrisfile_` önekiyle. RLS AÇIK.
--  * kibrisfile_prices / kibrisfile_settings: anon SALT-OKUNUR (site hesaplayıcısı
--    anon anahtarıyla okur; siteye service role konmaz). Yazma yalnız service role (panel).
--  * kibrisfile_quote_requests: anon yalnız EKLEYEBİLİR (teklif formu), okuyamaz;
--    okuma/güncelleme yalnız service role (panel).
-- Fiyatlar USD / m². Bu migration fiyat TOHUMLAMAZ: tablo boşken site koddaki
-- örnek fiyatları "örnek" uyarısıyla gösterir; gerçek fiyatlar panelden girilir.

create table public.kibrisfile_prices (
  slug          text          primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  price_per_m2  numeric(10,2) not null check (price_per_m2 >= 0 and price_per_m2 <= 100000),
  minimum_total numeric(10,2) not null default 0 check (minimum_total >= 0 and minimum_total <= 1000000),
  active        boolean       not null default true,
  updated_at    timestamptz   not null default now()
);

create table public.kibrisfile_settings (
  key        text primary key,
  value      text not null check (length(value) <= 500),
  updated_at timestamptz not null default now()
);

create table public.kibrisfile_quote_requests (
  id          uuid        primary key default gen_random_uuid(),
  name        text        not null check (length(name) between 2 and 120),
  phone       text        not null check (length(phone) between 6 and 40),
  region      text        check (region is null or length(region) <= 60),
  service     text        check (service is null or length(service) <= 80),
  area_m2     numeric(10,2) check (area_m2 is null or (area_m2 > 0 and area_m2 <= 100000)),
  estimate    text        check (estimate is null or length(estimate) <= 60),
  message     text        check (message is null or length(message) <= 2000),
  status      text        not null default 'yeni' check (status in ('yeni', 'arandi', 'kapandi')),
  created_at  timestamptz not null default now()
);
create index kibrisfile_quote_requests_created_idx on public.kibrisfile_quote_requests(created_at desc);

alter table public.kibrisfile_prices         enable row level security;
alter table public.kibrisfile_settings       enable row level security;
alter table public.kibrisfile_quote_requests enable row level security;

revoke all on public.kibrisfile_prices, public.kibrisfile_settings, public.kibrisfile_quote_requests from anon, authenticated;

grant select on public.kibrisfile_prices, public.kibrisfile_settings to anon;
create policy kibrisfile_prices_public_read   on public.kibrisfile_prices   for select to anon using (true);
create policy kibrisfile_settings_public_read on public.kibrisfile_settings for select to anon using (true);

-- Teklif formu: anon yalnız "yeni" durumunda satır ekler; id/created_at/status sütunlarını seçemez.
grant insert (name, phone, region, service, area_m2, estimate, message) on public.kibrisfile_quote_requests to anon;
create policy kibrisfile_quote_requests_public_insert on public.kibrisfile_quote_requests
  for insert to anon with check (status = 'yeni');
