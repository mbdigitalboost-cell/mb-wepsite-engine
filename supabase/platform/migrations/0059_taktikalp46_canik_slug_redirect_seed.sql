-- 0059 — Taktikalp46: Canik ürününün 2026-11-28'de değişen eski adresi için yönlendirme kaydı.
-- (0058'deki tetikleyici yalnız bundan SONRAKİ değişiklikleri yakalar; bu kayıt geçmiş olayı kapatır.)
-- Eski: canik-uyumlu-kydex-tabanca-kilifi-coyote → ürün 523da727… (güncel adresi neyse oraya).

insert into public.store_slug_redirects (store_id, entity_type, old_slug, product_id)
select p.store_id, 'product', 'canik-uyumlu-kydex-tabanca-kilifi-coyote', p.id
  from public.products p
 where p.id = '523da727-7336-4131-a738-8d5ede6f5006'
   and p.store_id = '4bd25830-36df-406a-9828-8b1efcc83ea1'
   and p.slug <> 'canik-uyumlu-kydex-tabanca-kilifi-coyote'
on conflict (store_id, entity_type, old_slug) do nothing;
