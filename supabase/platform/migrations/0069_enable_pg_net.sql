-- [karpanel] pg_net: Pazar Radarı otomasyonunun rapor teslim POST'u
-- veritabanından atılır (MB rapor üreticisinin çalıştığı ortamın dış ağı
-- kapalı; service-role SQL → net.http_post → www.kardayim.com/api/jobs/report).
-- net şeması service_role dışında kimseye açılmaz (varsayılan böyledir).
create extension if not exists pg_net with schema extensions;
