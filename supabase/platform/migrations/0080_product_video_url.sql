-- [shared] Ürün videosu — YouTube bağlantısı (video siteye yüklenmez).
-- Uygulama katmanı yalnız YouTube kabul eder ve temizlenmiş tam bağlantıyı yazar
-- (lib/commerce/youtube.ts). /shorts/ bağlantısı dikey video sayılır; ayrı kolon yok.
-- RLS değişmez: products'ın mevcut policy'leri tüm kolonları kapsar.
alter table public.products add column if not exists video_url text null;

-- Geri alma:
-- alter table public.products drop column if exists video_url;
