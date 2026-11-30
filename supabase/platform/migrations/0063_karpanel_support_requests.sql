-- [karpanel] Destek/istek talepleri — müşteri panelden yazar, MB paneli
-- cevaplar. Müşteri kendi taleplerini açar ve okur; durum/cevap yalnız
-- panelden (service role) yazılır.

create table karpanel.support_requests (
  id          uuid        primary key default gen_random_uuid(),
  tenant_id   uuid        not null references karpanel.tenants(id) on delete cascade,
  created_by  uuid,
  subject     text        not null check (length(subject) between 2 and 160),
  message     text        not null check (length(message) between 2 and 2000),
  status      text        not null default 'open'
                          check (status in ('open', 'answered', 'closed')),
  admin_reply text,
  created_at  timestamptz not null default now(),
  replied_at  timestamptz
);
create index support_requests_tenant_idx on karpanel.support_requests(tenant_id, created_at desc);
create index support_requests_status_idx on karpanel.support_requests(status, created_at);

alter table karpanel.support_requests enable row level security;

create policy support_requests_select on karpanel.support_requests
  for select to authenticated using (tenant_id in (select karpanel.my_tenant_ids()));
create policy support_requests_insert on karpanel.support_requests
  for insert to authenticated
  with check (tenant_id in (select karpanel.my_tenant_ids()));

grant select, insert on karpanel.support_requests to authenticated;
