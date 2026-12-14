-- [shared] Vitrin V4 — ürün görseli ↔ seçenek değeri; mağaza ana sayfa SEO alanları.
--
-- 1) product_images.option_value_id: bir görsel bir seçenek DEĞERİNE (ör.
--    "Renk: Siyah") bağlanabilir. variant_id'den farkı: iki gruplu üründe
--    (Model × Renk) aynı renkteki tüm varyantları kapsar. Değer silinirse
--    görsel "genel"e döner (on delete set null). Vitrin galeriyi daraltmaz;
--    yalnız seçilen değere bağlı ilk görsele atlar.
-- 2) store_profiles.seo_title / seo_description: mağaza ana sayfasının
--    başlık ve açıklaması (admin → Ayarlar). Boşsa eski davranış sürer.
--
-- RLS: product_images ve store_profiles politikaları satır bazlı; yeni
-- kolonları da kapsar (yeni politika gerekmez).
--
-- GERİ ALMA:
--   drop index if exists public.product_images_option_value_id_idx;
--   alter table public.product_images drop column if exists option_value_id;
--   alter table public.store_profiles drop column if exists seo_title, drop column if exists seo_description;

alter table public.product_images
  add column if not exists option_value_id uuid null
    references public.option_values(id) on delete set null;

create index if not exists product_images_option_value_id_idx
  on public.product_images (option_value_id)
  where option_value_id is not null;

alter table public.store_profiles
  add column if not exists seo_title text null,
  add column if not exists seo_description text null;
