-- [karpanel] DÜZELTME: bazı tablolarda GRANT eksikti — "permission denied for
-- table connections" (Bağlantılar ekranı) ve Talepler ekranı patlıyordu.
-- Sebep: RLS policy yazmak yetmiyor; Postgres ayrıca GRANT ister. Service
-- role RLS'i ATLAR ama GRANT'i atlamaz.
--
-- Erişim niyeti değişmiyor:
--   connections / conn_changes / password_resets / sent_notices →
--     müşteriye KAPALI (anon/authenticated'a grant yok, policy yok),
--     yalnız sunucu tarafı service-role ile yazar/okur.
--   support_requests → müşteri kendi talebini yazar/okur (mevcut
--     authenticated policy'leri süzer: yalnız kendi tenant'ı), MB panel
--     service-role ile cevaplar.
grant select, insert, update, delete on karpanel.connections   to service_role;
grant select, insert, update, delete on karpanel.conn_changes  to service_role;
grant select, insert, update, delete on karpanel.password_resets to service_role;
grant select, insert, update, delete on karpanel.sent_notices  to service_role;
grant select, insert, update, delete on karpanel.support_requests to service_role;

-- Müşteri tarafı: policy'ler zaten tenant'a göre süzüyor (insert + select).
grant select, insert on karpanel.support_requests to authenticated;
