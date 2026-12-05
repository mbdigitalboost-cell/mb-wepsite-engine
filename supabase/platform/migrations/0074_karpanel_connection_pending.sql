-- [karpanel] connections.status'a 'pending' eklendi.
--
-- Hata (2026-12-05, kullanıcı "mağaza bağlamaya çalışıyorum olmuyor" dedi):
-- lib/sites/karpanel/shopify.ts yeni bir Shopify bağlantısını status
-- 'pending' ile ekliyordu, ama kısıt yalnız 'active' ve 'disabled' kabul
-- ediyordu. Ekleme her seferinde kısıtı ihlal edip başarısız oluyor, kod da
-- hatayı yutup veritabanında karşılığı olmayan bir hook_token ile sahte bir
-- webhook adresi gösteriyordu. Sonuç: Shopify'a yapıştırılan adresin
-- karşılığı yok, imzalama anahtarı da "webhook adresin oluşmamış" diye
-- reddediliyordu. Hiçbir mağaza bugüne kadar bağlanamamış.
--
-- 'pending' doğru durumdur: kayıt vardır, adres üretilmiştir, ama ilk
-- webhook gelene kadar bağlantı canlı değildir (applyShopifyWebhook ilk
-- bildirimde 'active'e çeker).

alter table karpanel.connections drop constraint if exists connections_status_check;
alter table karpanel.connections
  add constraint connections_status_check
  check (status in ('pending', 'active', 'disabled'));
