-- [karpanel] Shopify bağlantısı SADELEŞTİ (kullanıcı kararı, prototipteki akış):
-- Custom app/token ZORUNLU DEĞİL. Müşteri Shopify'da Ayarlar → Bildirimler →
-- Webhook'lar'dan tenant'a özel adresimizi ekler ve o sayfadaki İMZALAMA
-- ANAHTARINI yapıştırır. shop_domain ilk webhook'tan öğrenilir ve kilitlenir.
-- access_token artık isteğe bağlıdır (yalnız eski siparişleri çekmek için).

alter table karpanel.connections
  add column hook_token text unique;
alter table karpanel.connections drop constraint connections_shopify_fields;
alter table karpanel.connections
  add constraint connections_shopify_fields
    check (
      provider <> 'shopify'
      or (
        webhook_secret is not null
        and hook_token is not null
        and (shop_domain is null or shop_domain ~ '^[a-z0-9][a-z0-9-]*\.myshopify\.com$')
      )
    );
