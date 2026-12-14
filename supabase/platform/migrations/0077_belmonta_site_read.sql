-- [belmonta] Site okuması (anon anahtarı; siteye service role KONMAZ).
--  * Açık ve yayında olan ilanlar anon'a salt-okunur.
--  * Gizli ilanlar yalnız doğru kodla, SECURITY DEFINER işleviyle döner.
--  * Gizli kovadaki fotoğraflar yalnız `x-belmonta-code` başlığı doğru kodsa okunur.
-- Kod düz metin olarak belmonta_settings'te durur (panel gösterir); tabloya anon erişemez,
-- yalnız aşağıdaki işlevler kodu karşılaştırır.

grant select on public.belmonta_listings, public.belmonta_listing_photos to anon;

create policy belmonta_listings_public_read on public.belmonta_listings
  for select to anon using (hidden = false and published = true);

create policy belmonta_photos_public_read on public.belmonta_listing_photos
  for select to anon using (
    exists (select 1 from public.belmonta_listings l
            where l.id = listing_id and l.hidden = false and l.published = true));

create or replace function public.belmonta_gizli_code_ok(p_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(length(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')) >= 6, false)
     and exists (
       select 1 from public.belmonta_settings s
       where s.key = 'gizli_portfoy_kodu'
         and upper(regexp_replace(s.value, '[^A-Za-z0-9]', '', 'g'))
           = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')));
$$;

create or replace function public.belmonta_gizli_listings(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.belmonta_gizli_code_ok(p_code) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(l) || jsonb_build_object('photos', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.is_cover desc, p.position)
      from public.belmonta_listing_photos p where p.listing_id = l.id), '[]'::jsonb))
      order by l.sort_order)
    from public.belmonta_listings l
    where l.hidden = true and l.published = true), '[]'::jsonb);
end $$;

revoke all on function public.belmonta_gizli_code_ok(text), public.belmonta_gizli_listings(text) from public;
grant execute on function public.belmonta_gizli_code_ok(text), public.belmonta_gizli_listings(text) to anon;

create policy belmonta_gizli_storage_read on storage.objects
  for select to anon using (
    bucket_id = 'belmonta-gizli'
    and public.belmonta_gizli_code_ok(coalesce(current_setting('request.headers', true)::json ->> 'x-belmonta-code', '')));
