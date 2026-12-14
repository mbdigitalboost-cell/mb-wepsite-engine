-- [taktikalp46/shared] Silahını Seç model kartları — modele özel görsel (nullable).
-- Boşsa storefront, o modeli içeren ilk aktif ürünün birincil görselini kullanır.
-- Panelde "Markalar ve Modeller" ekranındaki model görseli yükleme alanı yazar
-- (store-branding bucket, stores/{storeId}/branding/brand-models/{modelId}.{ext}).
-- RLS değişmez: brand_models'in mevcut select/update policy'leri tüm kolonları kapsar.
alter table public.brand_models add column if not exists image_url text null;

-- Geri alma:
-- alter table public.brand_models drop column if exists image_url;
