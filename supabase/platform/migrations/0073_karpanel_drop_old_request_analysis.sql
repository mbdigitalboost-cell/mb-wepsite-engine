-- [karpanel] Pazar Radarı — eski 3 parametreli request_analysis'i kaldır.
--
-- 0072 pazar parametreli 4 parametreli sürümü ekledi. Uygulama artık pazarı
-- HER ZAMAN yolluyor, yani 3 parametreli sürüm çağrılmıyor. İki imzanın yan
-- yana durması "hangisi çalıştı" karmaşası yaratır, o yüzden kaldırılır.
--
-- Ayrı dosya olmasının sebebi: drop yıkıcı bir ifadedir, Supabase bağlantısı
-- onay sorar. 0072 onaysız uygulanabilsin diye ayrıldı (2026-12-05).
-- Bu dosya 0072 canlıda doğrulandıktan SONRA uygulanır.

drop function if exists karpanel.request_analysis(uuid, text, text);
