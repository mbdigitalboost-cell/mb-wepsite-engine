-- 0061 — [karpanel] Üye olma akışı (kullanıcı isteği, 2026-11-30):
-- girişteki "Üye ol" formu hesabı ANINDA açar ama mağaza "pending" (onay
-- bekliyor) durumunda kilitli başlar; admin panelden onaylayınca demo/aktif
-- olur. Telefon, admin onaydan sonra WhatsApp'tan ulaşabilsin diye alınır.

alter table karpanel.tenants drop constraint tenants_status_check;
alter table karpanel.tenants
  add constraint tenants_status_check
  check (status in ('pending', 'demo', 'active', 'frozen', 'closed'));

alter table karpanel.tenants add column phone text;
