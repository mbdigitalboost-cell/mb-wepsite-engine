# SİTE İZOLASYON KURALLARI — MB Digital Boost (kalıcı, her işte geçerli)

> Bu dosya repo kökündedir ve `CLAUDE.md` üzerinden her Claude Code oturumuna otomatik yüklenir. Aynı metin Cowork projesinde `claude/AJANS_SITE_IZOLASYON_KURALLARI.md` olarak durur.
> Kullanıcı (2026-11-27): "bu iş kalıcı olmalı artık, bir kere karıştı, yarın başka siteler ekleyeceğiz."
> **Bu kurallardan biri bir görevle çelişiyorsa görev durur ve kullanıcıya sorulur.** Kural sessizce esnetilmez.

MB Digital Boost bir ajanstır. Tek repo ve tek platform Supabase'i kullanılır. Ama **her site ayrı bir müşteridir**: kodu, içeriği, verisi, SEO'su, e-postası ve yayını birbirine hiçbir şekilde karışmaz.

---

## 1. Site tablosu (yeni site eklenince BURAYA da yazılır)

| Site anahtarı | Müşteri | Canlı adres | Git dalı (production) | Vercel projesi | Veri |
|---|---|---|---|---|---|
| `panel` | MB Digital Boost (admin) | mb-digital-boost-web-panel.vercel.app | `main` | `mb-digital-boost-web-panel` | Platform Supabase `wnedgbbyqpvylfiwkwen` |
| `taktikalp46` | Taktikalp46 (mağaza) | www.t46store.com | `main` | `taktikalp46-store` | Platform Supabase, `store_id 4bd25830-…` |
| `petra` | Petra Mühendislik (kurumsal) | www.petramuhendislik.com | **`petra-production`** (ayrı, dondurulmuş dal) | `petra-muhendislik` | Petra'nın KENDİ Supabase'i `wahbjfhvizalenyxjywb` |
| `karpanel` | Kârdayım (MB ürünü, saas; eski adı KârPanel) | www.kardayim.com (Cloudflare DNS; yedek karpanel-app.vercel.app) | `main` | `karpanel` | Platform Supabase'de ayrı `karpanel` şeması (Faz 2a'da kuruldu) |
| `belmonta` | Belmont Gayrimenkul (kurumsal, appHome "sites") | www.belmontluxuryrealestate.com (Cloudflare DNS) | `main` | `belmonta-site` | v1 statik (lib/sites/belmonta); Faz 2'de platform DB + panel ilan yönetimi |
| `kibrisfile` | Kıbrıs File / ANB Güvenlik Sistemleri (KKTC güvenlik filesi; kurumsal, appHome "sites") | www.kibrisfile.com (geçici; alan adı müşteriye sorulacak) | `main` | `kibrisfile-site` (henüz açılmadı) | Hizmet içeriği statik (lib/sites/kibrisfile); m² fiyatları platform DB `kibrisfile_prices` (panelden), DB boşsa koddaki varsayılanlar |

**Gelecek siteler** (ör. Belmonta) §6'daki kontrol listesiyle eklenir.

## 2. Altın kurallar

1. **Her iş tek bir siteye aittir.**
   - Her devir metninin, dalın ve commit'in başında site anahtarı yazar: `[petra]`, `[taktikalp46]`, `[panel]`, `[belmonta]`.
   - Birden fazla siteyi etkileyen ortak motor değişikliği `[shared]` etiketi alır. Ayrı commit olur, tüm sitelerin testleri çalıştırılır ve raporda hangi sitelerin etkilendiği tek tek yazılır.
2. **Bir commit iki sitenin dosyasına dokunamaz.** Ortak (`shared`) dosya + tek bir sitenin dosyası olabilir; iki farklı sitenin dosyası olamaz. Sahiplik haritası: `lib/sites/ownership.ts`.
3. **Petra özel kuralları:**
   - Petra işi yalnızca `petra-production`'dan açılan bir `petra-*` dalında yapılır.
   - `main` asla Petra dalına merge/rebase/cherry-pick edilmez; Petra dalı da asla `main`'e merge edilmez.
   - Petra'nın Supabase'ine kod dışında yazılmaz, migration yapılmaz.
   - `main`'deki Petra kopyası (`app/(public)/**` ve sahiplik haritasında `petra` olan dosyalar) canlıyı etkilemez. Orada Petra değişikliği yapılmaz, çünkü kafa karıştırır (push koruması da reddeder).
4. **İçerik kopyalanmaz.** Bir sitenin metni, görseli, logosu, telefonu, adresi, renkleri ya da yasal metni başka bir siteye kopyalanmaz. Yeni site sıfırdan ya da markasız bir şablondan başlar.
5. **Site-özel dosyalar site klasöründe durur.** Yeni siteler için:
   - `app/sites/<key>/**` (sayfalar)
   - `lib/sites/<key>/**` (veri ve yardımcılar)
   - `public/sites/<key>/**` (görseller)

   Bir sitenin klasörü başka bir sitenin klasöründen import yapamaz (lint ile zorlanır). Ortak motor (`lib/commerce`, `components/commerce`, `app/store` gibi) hiçbir sitenin adını, domainini, telefonunu sabit kodlamaz. Siteye özel her şey registry'den ya da veritabanından gelir.
6. **Veri izolasyonu:**
   - Platform veritabanında her sorgu `store_id` / `customer_id` ile süzülür.
   - URL'den gelen id'nin o müşteriye ait olduğu sunucuda kontrol edilir (Faz 29 kuralı).
   - Service-role sorguları da mağaza filtresi taşır.
7. **Env ve ayarlar site başınadır.**
   - Her Vercel projesinde `SITE_KEY` + `NEXT_PUBLIC_SITE_URL` tanımlıdır; değer registry'yle aynı olmazsa build durur.
   - Bir projenin env'i başka bir projeye körlemesine kopyalanmaz. Faz 28'de panelde Petra'nın adresi unutulmuştu ve webhook adresleri Petra domainini gösteriyordu.
8. **Dış servisler site başınadır:**
   - Domain ve DNS kaydı.
   - Google Search Console mülkü.
   - Takip kodları (GA4, Meta, Ads).
   - E-posta gönderen adresi ve adı.
   - Supabase Auth Redirect URL.
   - Ödeme/kargo/fatura anahtarları: mağaza başına, veritabanında, admin'den girilir.
9. **Yayın kuralları:**
   - Bir sitenin production'ına yayın, kullanıcı **o siteyi adıyla anarak** onay verdikten sonra yapılır ("Petra'ya yayınla", "Taktikalp'e yayınla").
   - Her yayın raporunda **diğer sitelerin production SHA'sının değişmediği** yazılır.
10. **Yayından sonra sızıntı kontrolü zorunludur:**
    - `npm run check:live -- <siteKey>` çalıştırılır.
    - Sitenin sitemap'indeki bütün sayfalarda başka sitelerin adı, domaini, telefonu, e-postası geçmemeli.
    - canonical / og:url / og:image yalnız kendi domainini göstermeli.
    - HTTP durumları da denetlenir. Mağaza, kurumsal ve saas sitelerinde: robots ve sitemap 200 olmalı, sitemap boş olmamalı, sitemap'teki sayfalar 200 dönmeli ve yönlendirmesiz olmalı (sitemap güncel adresi listeler), olmayan bir sayfa gerçek 404 vermeli (yumuşak 404 hata sayılır). Panelde yalnız kök sayfa açılıyor mu diye bakılır (olmayan bir panel yolu girişe yönlendirir).
    - **saas araması (2026-12-05):** Kârdayım tanıtım sayfasıyla birlikte aramaya açıldı; o tarihten önce saas de panel gibi tamamen kapalıydı. Bir saas sitesinde aramaya AÇIK yollar sitenin kendi `app/sites/<key>/sitemap.ts` dosyasındadır (2026-12-11'den beri; önce registry'deki `staticSitemapPaths`'teydi, §2.11). Ortak `app/sitemap.ts` hiçbir site adı bilmez. Uygulamanın kendisi `robots.txt`'te disallow; giriş ve şifre sayfaları ise bilerek disallow EDİLMEZ, sayfanın kendi `noindex` etiketi konur — disallow edilen bir sayfada tarayıcı o etiketi okuyamaz ve adres yine aramada görünebilir.
    - **Panel ve mağaza production yayınlarından sonra bu kontrol otomatik çalışır** (`.github/workflows/check-live.yml`: Vercel başarılı bir `Production – <proje>` dağıtımı bildirince; canlının yeni sürümü sunması için 45 sn bekler, en çok 3 deneme yapar, üçü de başarısızsa iş akışı kırmızı olur). Kırmızıda iş akışı GitHub'da bir issue açar ve repo sahibine (ve yayınlanan commit'in yazarına) atar; aynı başlıkta açık issue varsa yenisini açmaz, yorum ekler. Production olduğu halde site kaydında (`vercelProject`) bulunmayan bir proje de kırmızıdır. Kırmızı sonuç elle incelenir.
    - **Petra'da otomatik çalışmaz** (`petra-production` dalında iş akışı dosyası yok; oraya eklenmez). Her Petra yayınından sonra `main`'den elle çalıştırılır: `npm run check:live -- petra`.
11. **Ortak dosyalar site içeriği taşımaz.**
    - Bir siteye özel her şey o sitenin klasöründe durur: ilan, ürün ve bölge listeleri, sitemap adresleri, metinler, görsel listeleri, ayarlar (`app/sites/<key>/**`, `lib/sites/<key>/**`, `public/sites/<key>/**`).
    - Ortak dosyalara (`lib/sites/registry.ts`, `ownership.ts`, `route-policy.ts`, `build-scope.ts` ve sahiplik haritasında ortak olan her dosya) yalnız şu iki durumda dokunulur:
      - (a) yeni site eklerken,
      - (b) tüm siteleri ilgilendiren bir kural ya da motor değişikliğinde.
    - Bu değişiklik her zaman ayrı bir `[shared]` commit'tir ve yayını main'den yayınlanan bütün projeleri birden derletir.
    - Neden: ortak dosya değişince main'den yayınlanan her site yeniden derlenir, Vercel depolaması dolar. (Kullanıcı kuralı, 2026-12-11: "Her seferinde ben söyleyemem; kural dosyasına yazalım, çalışan her oturum okuyup kendisi uygulasın.")
    - Bir sitede çalışırken ortak bir dosyayı değiştirmen gerekiyorsa dur, kullanıcıya sor ve `[shared]` değişikliği ayrı öner.
    - Push kancası bunu zorlar: tek bir sitenin etiketiyle (`[belmonta]`, `[panel]` …) başlayan commit ortak dosyaya dokunursa push durur. Derlemeyi etkilemeyen dosyalar (`docs/**`, kökteki `*.md`, `tests/**`, `.github/**`, `.githooks/**`, `supabase/**`) bundan muaftır. Petra'nın ayrı dalında Petra'nın kendi kuralı (§2.3) geçerlidir.

## 3. Otomatik korumalar (kodda — kaldırılmaz, zayıflatılmaz)

| Koruma | Ne yapar | Nerede |
|---|---|---|
| `scripts/check-site-env.mjs` (prebuild) | SITE_KEY yoksa ya da adres yanlışsa build'i durdurur | Faz 28 |
| `lib/sites/route-policy.ts` + testler | Bir sitenin domaininde başka sitenin yolu 404 olur | Faz 28 |
| `scripts/check-isolation.mjs` (prebuild + test) | Site-özel dosyada başka sitenin adı/domaini/telefonu ya da başka site klasöründen import varsa build ve test kırılır. Ortak motorda yeni sabit marka adı da yasak | Faz 38 |
| `.githooks/pre-push` | Push ettirmez: iki sitenin dosyasına dokunan commit; `main` soyunda Petra'ya ait dosya; tek bir sitenin etiketiyle (`[belmonta]` …) başlayıp ortak dosyaya dokunan commit (derlemeyi etkilemeyen docs/tests hariç, §2.11); `petra-*` / `petra-production` dalında başka sitenin (panel dahil) dosyası, Petra tabanında olmayan yeni ortak dosya ya da `main` soyundan gelen commit. Petra dalında serbest olanlar: Petra dosyaları, `CLAUDE.md` + `SITE_IZOLASYON.md`, Petra tabanında zaten var olan ortak dosyalar. Kurulum her bilgisayarda bir kez: `npm run setup:hooks` | Faz 38 |
| `scripts/check-live-leaks.mjs` | Canlı sitede sızıntı taraması + HTTP durum denetimi (robots/sitemap 200, sayfalar 200, yumuşak 404 yok) | Faz 38 + Sağlamlık 3 |
| `.github/workflows/check-live.yml` | Panel ve mağaza production yayınından sonra `check:live`'ı otomatik çalıştırır (Vercel `deployment_status` → site `lib/sites/deployment-site.ts` ile bulunur). Petra'da çalışmaz, elle yapılır | Sağlamlık 3 |
| Vercel Ignored Build Step | Her proje yalnız kendi dalını build eder (Petra: `petra-production`; diğerleri: `main`). `main`'de ayrıca değişen dosyalar bu siteyi etkilemiyorsa (sahiplik haritası + registry `sharedBuildInputs`) projeyi atlar. Atlama kararında önceki başarılı yayının commit'i 20 saatten eskiyse yine derler (günlük güvenlik derlemesi). | Faz 11 + Faz 38 |
| `.github/workflows/nightly-refresh.yml` | Her gece 03:17 (İstanbul) `main`'den yayınlanan sitelerin Vercel Deploy Hook'unu çağırır (secret `VERCEL_DEPLOY_HOOK_<SİTE>`; yoksa o site atlanır). Production zaten `main`'in son commit'indeyse çağırmaz | Derleme kapsamı güvenlik ağı |
| `tests/build-scope-imports.test.ts` | Derleme kapsamı taraması: başka sahibin kullandığı site dosyaları registry `sharedBuildInputs`'ta olmalı. İki adlandırılmış istisna: `app/api/jobs/daily/route.ts`'in dinamik `import()`'ları izlenmez (cron, saas dışında no-op); `lib/sites/route-policy.ts`'teki `/sites/${key}` şablonu taranmaz — rota yolu, dosya adresi değil (kullanıcı onayı, 2026-12-10). Aynı dosyadaki düz adresler ve diğer dosyalar taranır | Derleme kapsamı |

Bir koruma yanlış alarm veriyorsa koruma gevşetilmez. Ya kod düzeltilir ya da `scripts/isolation-baseline.json`'a **gerekçesiyle** ve kullanıcı onayıyla istisna yazılır.

## 4. Claude Code (VS Code) için çalışma kuralları

- İşe başlamadan dalı ve site anahtarını raporla. Petra işiyse başlangıç SHA'sını raporla.
- Görev hangi siteye ait belli değilse sor. Tahmin etme.
- Bir siteye ait görevde başka bir sitenin dosyasını açman gerekiyorsa sadece oku, değiştirme. Gerekirse `[shared]` değişikliği ayrı öner.
- Push'tan önce raporla:
  - `git diff --stat <taban>..HEAD`
  - sahiplik özeti (hangi dosya hangi siteye ait)
  - `npm run check:isolation` sonucu
  - Bir site görevinde değişen dosyalar arasında ortak dosya varsa bunu raporda açıkça yaz (§2.11).
- Migration, production yazma, env değişikliği ve yayın açık onay olmadan yapılmaz.

## 5. Cowork için çalışma kuralları

- Devir metninin ilk satırı site anahtarıdır.
- Doğrulama: ilgili sitenin canlı kontrolü + diğer sitelerin production SHA'sı + `check:live`.
- Petra'nın Supabase'i sorgulanmaz. Petra production ayarlarına dokunulmaz.
- Bir sitenin kararı (renk, metin, fiyat, politika) başka siteye taşınmaz. Her müşteri için ayrıca sorulur.

## 6. Yeni site ekleme kontrol listesi (Belmonta ve sonrakiler)

1. **Tür kararı:** mağaza (`store`) mı, kurumsal (`corporate`) mu? Kurumsalsa sayfalar `app/sites/<key>/` altına yazılır, kök `app/(public)` kullanılmaz (Petra'yla çakışır).
2. **Registry kaydı** (`lib/sites/registry.ts`): `key`, `kind`, `displayName`, `canonicalOrigin`, `deployBranch`, `vercelProject` (Vercel proje adı; yayın sonrası otomatik denetim bunu kullanır), `leakTokens` (ad, domain, telefon, e-posta), `sharedBuildInputs` (bu siteye ait olup ortak kod ya da başka bir sitenin içe aldığı/yüklediği dosyalar; yoksa `[]`; bunlar değişince main'den yayınlanan her proje derlenir, `tests/build-scope-imports.test.ts` doğrular). Diğer sitelerin `leakTokens`'ı bu sitede otomatik yasaklanır. Panel ana sayfasındaki "Canlı siteler" listesi ve sayacı da bu kayıttan okur (kullanıcı kuralı, 2026-11-30): kayda giren site orada KENDİLİĞİNDEN görünür, elle bir yere eklenmez.
3. **Sahiplik haritası** (`lib/sites/ownership.ts`): yeni sitenin klasörleri eklenir.
4. **Ayrı Vercel projesi:** `SITE_KEY`, `NEXT_PUBLIC_SITE_URL`, Ignored Build Step (`scripts/vercel-should-build.mjs`), kendi domaini.
5. **Veri:**
   - Platform DB'de kendi `customers` / `stores` kaydı.
   - Ayrı Supabase gerekiyorsa kullanıcı karar verir.
   - Hiçbir kayıt başka müşteriden kopyalanmaz.
6. **Dış servisler:** Search Console mülkü, takip kodları, e-posta gönderen, Supabase Redirect URL, Cloudflare/DNS.
7. **Testler:** `route-policy` matrisine satır eklenir, `check:isolation` yeşil olmalı. İlk yayından sonra `check:live` çalıştırılır.
8. **Tabloyu güncelle:** bu dosyanın §1 tablosu ve `docs/YENI_SITE_EKLEME.md`.
