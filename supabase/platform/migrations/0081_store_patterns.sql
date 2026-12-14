-- [shared] Özel desen seçici (Taktikalp46 ilk kullanıcı; motor ortak).
-- 1) store_patterns: mağazanın süblimasyon desenleri (ad + görsel). Vitrin
--    aktif satırları okur; yazma panel (mağaza editörü), silme yalnız admin.
--    RLS brands tablosuyla aynı desen (0016).
-- 2) option_values.requires_pattern: bu değer seçilince müşteri desen seçmek zorunda.
-- 3) order_items.pattern_id / pattern_name: siparişteki desen. Ad, sipariş anında
--    veritabanından kopyalanır (sonradan desenin adı değişse de sipariş değişmez).

create table if not exists public.store_patterns (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete cascade,
  name text not null,
  image_url text not null,
  thumb_url text null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_patterns_name_not_blank check (length(btrim(name)) > 0)
);

comment on table public.store_patterns is
  'Mağazanın özel desen (süblimasyon) kataloğu. option_values.requires_pattern olan bir değer seçilince vitrin bu listeden seçtirir; sipariş satırı pattern_id + pattern_name kopyası taşır.';

drop trigger if exists set_store_patterns_updated_at on public.store_patterns;
create trigger set_store_patterns_updated_at
  before update on public.store_patterns
  for each row execute function public.set_updated_at();

create index if not exists store_patterns_store_sort_idx on public.store_patterns (store_id, is_active, sort_order);

alter table public.store_patterns enable row level security;

drop policy if exists store_patterns_select_member_or_admin on public.store_patterns;
create policy store_patterns_select_member_or_admin
  on public.store_patterns for select
  to authenticated
  using ((select public.is_store_member(store_id)));

drop policy if exists store_patterns_select_public_active on public.store_patterns;
create policy store_patterns_select_public_active
  on public.store_patterns for select
  to anon
  using (is_active = true and (select public.is_store_publicly_visible(store_id)));

drop policy if exists store_patterns_insert_editor_tier on public.store_patterns;
create policy store_patterns_insert_editor_tier
  on public.store_patterns for insert
  to authenticated
  with check ((select public.is_store_editor_member(store_id)));

drop policy if exists store_patterns_update_editor_tier on public.store_patterns;
create policy store_patterns_update_editor_tier
  on public.store_patterns for update
  to authenticated
  using ((select public.is_store_editor_member(store_id)))
  with check ((select public.is_store_editor_member(store_id)));

drop policy if exists store_patterns_delete_admin_tier on public.store_patterns;
create policy store_patterns_delete_admin_tier
  on public.store_patterns for delete
  to authenticated
  using ((select public.is_store_admin_member(store_id)));

alter table public.option_values add column if not exists requires_pattern boolean not null default false;

alter table public.order_items add column if not exists pattern_id uuid null references public.store_patterns (id) on delete set null;
alter table public.order_items add column if not exists pattern_name text null;

-- Geri alma:
-- alter table public.order_items drop column if exists pattern_name;
-- alter table public.order_items drop column if exists pattern_id;
-- alter table public.option_values drop column if exists requires_pattern;
-- drop table if exists public.store_patterns;
