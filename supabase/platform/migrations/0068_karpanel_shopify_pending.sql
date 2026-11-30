-- [karpanel] 0067 düzeltmesi: webhook adresi (hook_token) müşteri imzalama
-- anahtarını yapıştırmadan ÖNCE gösterilmek zorunda; o yüzden shopify satırı
-- yalnız hook_token ile 'pending' durumda var olabilir. webhook_secret
-- anahtar kaydedilince dolar, shop_domain ilk doğrulanmış webhook'ta dolar.
alter table karpanel.connections drop constraint connections_shopify_fields;
alter table karpanel.connections
  add constraint connections_shopify_fields
    check (
      provider <> 'shopify'
      or (
        hook_token is not null
        and (shop_domain is null or shop_domain ~ '^[a-z0-9][a-z0-9-]*\.myshopify\.com$')
      )
    );
