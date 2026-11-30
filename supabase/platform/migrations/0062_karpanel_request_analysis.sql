-- [karpanel] Pazar Radarı müşteri talebi — kural denetimi + kredi düşümü
-- TEK işlemde, SUNUCUDA. credit_ledger müşteriye insert açmaz (defter
-- bütünlüğü); düşüm yalnız bu security-definer fonksiyonla yapılır.
-- Kurallar karpanel.settings('kredi_kurallari')ndan okunur, sabitlenmez:
--   gunluk_derin: günde en çok N derin analiz
--   aylik_lite:   ayda N Lite dahil (kredi düşmez)
--   cache_gun:    aynı site N gün içinde tekrar istenirse bedava
-- Bakiye = sum(delta) (admin paneliyle birebir aynı hesap; son kullanma
-- tarihi muhasebesi ileride FIFO'ya çevrilebilir).

create or replace function karpanel.request_analysis(p_tenant_id uuid, p_url text, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules   jsonb;
  v_host    text;
  v_cost    integer := 0;
  v_balance integer;
  v_count   integer;
  v_cached  boolean := false;
  v_id      uuid;
begin
  if p_tenant_id is null or p_tenant_id not in (select karpanel.my_tenant_ids()) then
    raise exception 'Bu mağaza için yetkin yok.';
  end if;
  if p_kind is null or p_kind not in ('deep', 'lite') then
    raise exception 'Geçersiz analiz türü.';
  end if;
  if p_url is null or length(trim(p_url)) < 8 or length(p_url) > 500 then
    raise exception 'Geçerli bir site adresi gir (https://… ile).';
  end if;
  v_host := lower(regexp_replace(trim(p_url), '^https?://(www\.)?([^/]+).*$', '\2'));
  if v_host is null or v_host = '' or v_host = lower(trim(p_url)) and position('.' in v_host) = 0 then
    raise exception 'Adres anlaşılamadı — https://site.com biçiminde gir.';
  end if;

  select value into v_rules from karpanel.settings where key = 'kredi_kurallari';
  v_rules := coalesce(v_rules, '{"gunluk_derin":3,"aylik_lite":2,"cache_gun":30}'::jsonb);

  if p_kind = 'deep' then
    select count(*) into v_count
      from karpanel.analysis_requests
      where tenant_id = p_tenant_id and kind = 'deep'
        and created_at >= date_trunc('day', now());
    if v_count >= coalesce((v_rules->>'gunluk_derin')::int, 3) then
      raise exception 'Günlük derin analiz limitine ulaştın (günde %).',
        coalesce((v_rules->>'gunluk_derin')::int, 3);
    end if;
    -- Aynı site cache penceresi içinde tamamlanmışsa yeni talep bedava.
    select exists (
      select 1 from karpanel.analysis_requests
      where tenant_id = p_tenant_id and kind = 'deep' and status = 'done'
        and created_at >= now() - make_interval(days => coalesce((v_rules->>'cache_gun')::int, 30))
        and lower(regexp_replace(url, '^https?://(www\.)?([^/]+).*$', '\2')) = v_host
    ) into v_cached;
    v_cost := case when v_cached then 0 else 1 end;
  else
    select count(*) into v_count
      from karpanel.analysis_requests
      where tenant_id = p_tenant_id and kind = 'lite'
        and created_at >= date_trunc('month', now());
    if v_count >= coalesce((v_rules->>'aylik_lite')::int, 2) then
      raise exception 'Bu ayın Lite analiz hakkı doldu (ayda %).',
        coalesce((v_rules->>'aylik_lite')::int, 2);
    end if;
    v_cost := 0;
  end if;

  if v_cost > 0 then
    select coalesce(sum(delta), 0) into v_balance
      from karpanel.credit_ledger where tenant_id = p_tenant_id;
    if v_balance < v_cost then
      raise exception 'Yetersiz kredi (bakiyen: %).', v_balance;
    end if;
  end if;

  insert into karpanel.analysis_requests (tenant_id, url, kind, credit_cost)
    values (p_tenant_id, trim(p_url), p_kind, v_cost)
    returning id into v_id;

  if v_cost > 0 then
    insert into karpanel.credit_ledger (tenant_id, delta, reason, created_by)
      values (p_tenant_id, -v_cost, 'Pazar Radarı: ' || v_host, (select auth.uid()));
  end if;

  return jsonb_build_object('id', v_id, 'cost', v_cost, 'cached', v_cached);
end;
$$;

revoke all on function karpanel.request_analysis(uuid, text, text) from public;
grant execute on function karpanel.request_analysis(uuid, text, text) to authenticated;
