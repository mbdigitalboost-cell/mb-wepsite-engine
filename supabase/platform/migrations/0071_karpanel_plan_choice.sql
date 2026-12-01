-- [karpanel] Üye olurken plan tercihi (kullanıcı isteği 2026-12-01:
-- "üye olurken abonelik seçsin"). Müşterinin NİYETİ kaydedilir; aboneliği
-- başlatan hâlâ MB'dir (panelden onay + ödeme). Ödeme sistemi kurulana
-- kadar bu alan "bu müşteri ne istedi" bilgisidir, bir ödeme taahhüdü değil.
--   demo    : önce denemek istiyor (varsayılan)
--   monthly : hemen aylık aboneliğe geçmek istiyor
alter table karpanel.tenants
  add column plan_choice text not null default 'demo'
    check (plan_choice in ('demo', 'monthly'));

comment on column karpanel.tenants.plan_choice is
  'Üye olurken seçilen plan niyeti: demo | monthly. Aboneliği MB başlatır.';
