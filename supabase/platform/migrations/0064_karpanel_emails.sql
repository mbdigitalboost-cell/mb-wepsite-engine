-- [karpanel] E-posta altyapısı tabloları.
-- İkisi de YALNIZ service role ile kullanılır: RLS açık, policy ve grant YOK
-- (0060'taki toplu grant eski tabloları kapsar, bunlara erişim vermez).

-- Şifre sıfırlama: Supabase SMTP kullanılmaz; kendi tek kullanımlık
-- token akışımız (Resend ile mail). Ham token SAKLANMAZ, sha256 hex'i durur.
create table karpanel.password_resets (
  id           uuid        primary key default gen_random_uuid(),
  auth_user_id uuid        not null,
  token_hash   text        not null unique check (length(token_hash) = 64),
  expires_at   timestamptz not null,
  used_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index password_resets_user_idx on karpanel.password_resets(auth_user_id, created_at desc);
alter table karpanel.password_resets enable row level security;

-- Gönderilmiş uyarılar: cron aynı uyarıyı iki kez atmasın.
-- kind: demo_uyari | abonelik_uyari | kredi_bitti; period_key: ilgili bitiş
-- tarihi (uzatılırsa yeni tarih = yeni uyarı hakkı) ya da olay anahtarı.
create table karpanel.sent_notices (
  id         uuid        primary key default gen_random_uuid(),
  tenant_id  uuid        not null references karpanel.tenants(id) on delete cascade,
  kind       text        not null check (kind in ('demo_uyari', 'abonelik_uyari', 'kredi_bitti')),
  period_key text        not null,
  created_at timestamptz not null default now(),
  unique (tenant_id, kind, period_key)
);
alter table karpanel.sent_notices enable row level security;
