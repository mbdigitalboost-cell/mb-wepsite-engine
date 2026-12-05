-- [karpanel] Pazar Radarı'na PAZAR seçimi
-- Kullanıcı kararı (2026-12-05): "abd pazarı avrupa pazarı vs araştırma da
-- olsun seçsin müşteri". Üç pazar: tr (varsayılan), us, eu.
--
-- Önemli: cache penceresi artık PAZARA GÖRE ayrışır. Aynı sitenin Türkiye
-- analizi, ABD analizini bedava yapmaz — ikisi farklı reklam kütüphanesi,
-- farklı rakip, farklı birim ekonomisidir.

alter table karpanel.analysis_requests
  add column if not exists market text not null default 'tr';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'karpanel.analysis_requests'::regclass
      and conname = 'analysis_requests_market_check'
  ) then
    alter table karpanel.analysis_requests
      add constraint analysis_requests_market_check check (market in ('tr', 'us', 'eu'));
  end if;
end $$;

-- Pazarın ekonomik varsayımları KODA YAZILMAZ: rapor üreticisi (zamanlanmış
-- görev) buradan okur, böylece yeniden yayın gerekmeden güncellenebilir.
-- Rakamlar başlangıç değeridir; admin panelinden düzeltilebilir.
insert into karpanel.settings (key, value)
values (
  'pazar_varsayimlari',
  jsonb_build_object(
    'tr', jsonb_build_object(
      'ad', 'Türkiye', 'ulkeler', jsonb_build_array('TR'), 'para', 'TRY', 'simge', '₺',
      'kdv', 0.20, 'kapida_odeme', true,
      'kapida_komisyon_yuzde', 0.03, 'kapida_komisyon_sabit', 10,
      'kargo_gidis', 70, 'kargo_donus', 70, 'iade_orani', 0.20,
      'not', 'Kapıda ödeme yaygın; teslim edilmeyen sipariş çift kargo yazar.'
    ),
    'us', jsonb_build_object(
      'ad', 'ABD', 'ulkeler', jsonb_build_array('US'), 'para', 'USD', 'simge', '$',
      'kdv', 0.00, 'kapida_odeme', false,
      'odeme_komisyon_yuzde', 0.029, 'odeme_komisyon_sabit', 0.30,
      'kargo_gidis', 7, 'kargo_donus', 7, 'iade_orani', 0.10,
      'not', 'Kapıda ödeme yok, kartla ön ödeme. Satış vergisi eyalete göre değişir ve fiyata eklenir, bu yüzden KDV 0 alınır.'
    ),
    'eu', jsonb_build_object(
      'ad', 'Avrupa', 'ulkeler', jsonb_build_array('DE', 'FR', 'NL', 'IT', 'ES'), 'para', 'EUR', 'simge', '€',
      'kdv', 0.20, 'kapida_odeme', false,
      'odeme_komisyon_yuzde', 0.029, 'odeme_komisyon_sabit', 0.25,
      'kargo_gidis', 6, 'kargo_donus', 6, 'iade_orani', 0.12,
      'not', 'KDV ülkeye göre %19-21 arası; %20 ortalama alınır. İade hakkı yasal olarak güçlüdür.'
    )
  )
)
on conflict (key) do nothing;

-- Kural fonksiyonu: pazar parametresi eklendi.
create or replace function karpanel.request_analysis(
  p_tenant_id uuid, p_url text, p_kind text, p_market text default 'tr'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules   jsonb;
  v_host    text;
  v_market  text;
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
  v_market := coalesce(nullif(trim(p_market), ''), 'tr');
  if v_market not in ('tr', 'us', 'eu') then
    raise exception 'Geçersiz pazar.';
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
    -- Cache: AYNI SİTE + AYNI PAZAR. Pazar farklıysa yeni analizdir, ücretlidir.
    select exists (
      select 1 from karpanel.analysis_requests
      where tenant_id = p_tenant_id and kind = 'deep' and status = 'done'
        and market = v_market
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

  insert into karpanel.analysis_requests (tenant_id, url, kind, market, credit_cost)
    values (p_tenant_id, trim(p_url), p_kind, v_market, v_cost)
    returning id into v_id;

  if v_cost > 0 then
    insert into karpanel.credit_ledger (tenant_id, delta, reason, created_by)
      values (p_tenant_id, -v_cost, 'Pazar Radarı: ' || v_host || ' (' || upper(v_market) || ')', (select auth.uid()));
  end if;

  return jsonb_build_object('id', v_id, 'cost', v_cost, 'cached', v_cached, 'market', v_market);
end;
$$;

revoke all on function karpanel.request_analysis(uuid, text, text, text) from public;
grant execute on function karpanel.request_analysis(uuid, text, text, text) to authenticated;

-- Eski 3 parametreli sürümün silinmesi 0073'e ayrıldı: yıkıcı ifade olduğu
-- için Supabase bağlantısı onay soruyor ve onay akışı takıldı (2026-12-05).
-- Bu dosyadaki hiçbir ifade yıkıcı değildir, onaysız uygulanabilir.
