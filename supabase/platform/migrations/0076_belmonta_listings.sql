-- [belmonta] Belmont Gayrimenkul ilanları — panelden yönetim (Faz 2).
--
-- Tablolar `public` şemasında, `belmonta_` önekiyle: karpanel şeması gibi
-- "exposed schemas" el adımı gerektirmez. RLS AÇIK ve hiçbir politika YOK:
-- anon/authenticated hiçbir satıra erişemez; erişim yalnız sunucudaki
-- service-role istemcisinden olur (panel: requireAdmin; site: yalnız
-- hidden=false okur, gizli ilanlar yalnız doğru kodla).
-- FİYAT ALANI YOKTUR (kullanıcı kuralı).

create sequence if not exists public.belmonta_portfolio_seq start 50;

create table public.belmonta_listings (
  id            uuid        primary key default gen_random_uuid(),
  portfolio_no  text        not null unique,
  slug          text        not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title         text        not null check (length(title) between 2 and 160),
  district      text        not null,
  status        text        not null default 'satilik' check (status in ('satilik', 'kiralik')),
  tag           text        not null default 'Villa',
  specs         text[]      not null default '{}',
  description   text[]      not null default '{}',
  features      text[]      not null default '{}',
  ilan_no       text,
  sahibinden_url text,
  note          text,
  en            jsonb,
  hidden        boolean     not null default false,
  published     boolean     not null default true,
  sort_order    integer     not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index belmonta_listings_public_idx on public.belmonta_listings(hidden, published, sort_order);

-- Fotoğraf kaydı: `legacy` = repodaki dosya (path = site içi yol/ad), `storage` = Supabase Storage nesnesi.
create table public.belmonta_listing_photos (
  id          uuid    primary key default gen_random_uuid(),
  listing_id  uuid    not null references public.belmonta_listings(id) on delete cascade,
  is_cover    boolean not null default false,
  position    integer not null default 0,
  source      text    not null check (source in ('legacy', 'storage')),
  path        text    not null,
  created_at  timestamptz not null default now()
);
create index belmonta_photos_listing_idx on public.belmonta_listing_photos(listing_id, is_cover desc, position);
create unique index belmonta_one_cover_idx on public.belmonta_listing_photos(listing_id) where is_cover;

create table public.belmonta_settings (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);

alter table public.belmonta_listings       enable row level security;
alter table public.belmonta_listing_photos enable row level security;
alter table public.belmonta_settings       enable row level security;

revoke all on public.belmonta_listings, public.belmonta_listing_photos, public.belmonta_settings from anon, authenticated;
revoke all on sequence public.belmonta_portfolio_seq from anon, authenticated;

-- Açık ilan fotoğrafları herkese açık kovada; gizli ilan fotoğrafları özel kovada.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('belmonta-public', 'belmonta-public', true,  8388608, array['image/jpeg','image/png','image/webp']),
  ('belmonta-gizli',  'belmonta-gizli',  false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
