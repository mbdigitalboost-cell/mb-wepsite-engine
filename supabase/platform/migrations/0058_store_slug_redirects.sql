-- 0058 — Sağlamlık Adım 2: ürün / kategori adresi (slug) değişince eski linkler kırılmasın.
--
-- Olay (2026-11-28): Canik ürününün adresi panelden değiştirildi, eski adres 404 verdi
-- (Google'da dizinli, paylaşılmış linkler). Yönlendirme mekanizması yoktu.
--
-- Tasarım:
--  * store_slug_redirects: mağaza + tür + eski adres → ürün ya da kategori (id ile).
--    Hedef id ile tutulduğu için zincir kendiliğinden çözülür: A→B→C olunca A da C'ye gider
--    (çözücü her istekte ürünün GÜNCEL adresini okur).
--  * Kaydı bir tetikleyici yazar: adres hangi yoldan değişirse değişsin (panel formu, Excel,
--    SQL) eski adres saklanır. Yeni adres başka bir eski kaydı gölgeliyorsa o kayıt silinir.
--  * Vitrin yalnız resolve_store_slug_redirect() ile okur: hedef aktif değilse ya da mağaza
--    yayında değilse hiçbir şey dönmez (pasif ürüne yönlendirme yok).
--  * Tabloya doğrudan erişim yok (RLS açık, politika yok, anon/authenticated yetkisiz).
--  * Ürün ya da kategori silinirse kayıtları da silinir (bileşik FK, ON DELETE CASCADE).

create table public.store_slug_redirects (
  store_id    uuid        not null references public.stores(id) on delete cascade,
  entity_type text        not null check (entity_type in ('product', 'category')),
  old_slug    text        not null check (length(old_slug) between 1 and 200),
  product_id  uuid,
  category_id uuid,
  created_at  timestamptz not null default now(),
  primary key (store_id, entity_type, old_slug),
  constraint store_slug_redirects_one_target check (
    (entity_type = 'product'  and product_id  is not null and category_id is null) or
    (entity_type = 'category' and category_id is not null and product_id  is null)
  ),
  constraint store_slug_redirects_product_fk
    foreign key (product_id, store_id) references public.products(id, store_id) on delete cascade,
  constraint store_slug_redirects_category_fk
    foreign key (category_id, store_id) references public.categories(id, store_id) on delete cascade
);

create index store_slug_redirects_product_idx  on public.store_slug_redirects (product_id)  where product_id  is not null;
create index store_slug_redirects_category_idx on public.store_slug_redirects (category_id) where category_id is not null;

alter table public.store_slug_redirects enable row level security;
revoke all on public.store_slug_redirects from anon, authenticated;

-- Tetikleyici: eski adresi sakla, yeni adresi gölgeleyen eski kaydı temizle.
create or replace function public.record_slug_redirect()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_type text := case tg_table_name when 'products' then 'product' else 'category' end;
begin
  -- Yeni adres artık bu kayda ait: aynı adresle duran eski bir yönlendirme varsa kaldır.
  delete from public.store_slug_redirects
   where store_id = new.store_id and entity_type = v_type and old_slug = new.slug;

  if tg_op = 'UPDATE' and old.slug is distinct from new.slug then
    insert into public.store_slug_redirects (store_id, entity_type, old_slug, product_id, category_id)
    values (
      new.store_id, v_type, old.slug,
      case when v_type = 'product'  then new.id end,
      case when v_type = 'category' then new.id end
    )
    on conflict (store_id, entity_type, old_slug) do update
      set product_id = excluded.product_id,
          category_id = excluded.category_id,
          created_at = now();
  end if;
  return null;
end;
$$;

revoke all on function public.record_slug_redirect() from public, anon, authenticated;

create trigger products_record_slug_redirect
  after insert or update of slug on public.products
  for each row execute function public.record_slug_redirect();

create trigger categories_record_slug_redirect
  after insert or update of slug on public.categories
  for each row execute function public.record_slug_redirect();

-- Vitrin için tek okuma yolu: eski adres → güncel adres (yalnız aktif hedef, yayındaki mağaza).
create or replace function public.resolve_store_slug_redirect(p_store_id uuid, p_entity_type text, p_slug text)
returns text
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce(p.slug, c.slug)
    from public.store_slug_redirects r
    left join public.products   p on p.id = r.product_id  and p.is_active
    left join public.categories c on c.id = r.category_id and c.is_active
   where r.store_id = p_store_id
     and r.entity_type = p_entity_type
     and r.old_slug = p_slug
     and public.is_store_publicly_visible(p_store_id)
     and coalesce(p.slug, c.slug) is not null
     and coalesce(p.slug, c.slug) <> p_slug
   limit 1;
$$;

revoke all on function public.resolve_store_slug_redirect(uuid, text, text) from public;
grant execute on function public.resolve_store_slug_redirect(uuid, text, text) to anon, authenticated, service_role;
