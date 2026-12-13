-- =============================================================================
-- 0075 — Vitrin V2: Havale/EFT ödeme indirimi
-- Platform projesi: wnedgbbyqpvylfiwkwen.
--
-- Kullanıcı kararı (2026-12-13): Havale/EFT seçilirse ürün tutarına (müşteri
-- indirimi sonrası, kargo hariç) mağaza ayarındaki yüzde kadar indirim.
-- Hesap tek yerde: lib/commerce/shipping-fee.ts (computeShippingCharges /
-- orderGrandTotal). Geçmiş siparişler DEĞİŞMEZ (varsayılan 0 / NULL).
-- RLS: mevcut tablo politikaları yeni kolonları da kapsar.
-- =============================================================================

alter table public.store_shipping_fee_settings
  add column if not exists bank_transfer_discount_percent numeric(5, 2) not null default 0
    check (bank_transfer_discount_percent >= 0 and bank_transfer_discount_percent <= 50);

alter table public.orders
  add column if not exists payment_discount_amount numeric(12, 2) not null default 0
    check (payment_discount_amount >= 0),
  add column if not exists payment_discount_percent numeric(5, 2)
    check (payment_discount_percent is null or (payment_discount_percent >= 0 and payment_discount_percent <= 50));

comment on column public.store_shipping_fee_settings.bank_transfer_discount_percent is
  'Vitrin V2 — Havale/EFT ödeme indirimi yüzdesi (0 = kapalı). Yalnız ürün tutarına (müşteri indirimi sonrası, kargo hariç) uygulanır.';
comment on column public.orders.payment_discount_amount is
  'Vitrin V2 — sipariş anında uygulanan Havale/EFT indirimi (TL). Toplam = ürünler − indirim − ödeme indirimi + kargo + kapıda ödeme.';
comment on column public.orders.payment_discount_percent is
  'Vitrin V2 — sipariş anındaki Havale/EFT indirim yüzdesi (anlık görüntü); indirim yoksa NULL.';

-- Kontrol
select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name in ('payment_discount_amount', 'payment_discount_percent')) as orders_new_cols,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'store_shipping_fee_settings' and column_name = 'bank_transfer_discount_percent') as settings_new_col;
-- Beklenen: orders_new_cols = 2, settings_new_col = 1.
