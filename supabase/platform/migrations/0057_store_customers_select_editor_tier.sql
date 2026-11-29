-- 0057 — Sağlamlık Adım 1: panel mağaza üyelerini görebilsin.
--
-- Sorun: store_customers'ta yalnız store_customers_select_self (auth.uid() = user_id)
-- vardı. Panel bu tabloyu kullanıcı oturumlu istemciyle okuduğu için mağaza yöneticisi
-- yalnız KENDİ vitrin hesabını görüyordu (Müşteriler, Pazarlama alıcı seçicisi,
-- indirim sahiplik kontrolü, mesaj kitlesi).
--
-- Çözüm: orders / customer_discounts ile aynı desen — mağaza editörü+ (ve platform
-- yöneticisi, is_store_editor_member içinde) o mağazanın üyelerini OKUR.
-- Yazma yetkisi verilmez; self politikaları aynen kalır. Vitrin kendi istemcisiyle
-- (sb-storefront-auth) okuduğu için etkilenmez.

create policy store_customers_select_editor_tier
  on public.store_customers
  for select
  to authenticated
  using ((select public.is_store_editor_member(store_customers.store_id)));
