# [shared] Sağlamlık Adım 3 — Yayından sonra otomatik "kırmızı" kapı (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Her yayından sonra sitenin canlı adresleri otomatik denetlensin. Kırık bir şey varsa (404 veren bir ürün linki gibi) sonuç **kırmızı** olsun ve haber gelsin; birinin tabloyu gözle okuması gerekmesin.

**Neden (Cowork bulgusu, 2026-11-29):** `scripts/check-live-leaks.mjs` sitemap'teki her sayfayı zaten indiriyor, ama yalnız **başka sitenin izini** arıyor. HTTP durumu bulgu sayılmıyor:
- Sitemap'te 404 veren bir sayfa varsa tablo `404` yazıyor ama çıkış kodu 0 ("temiz").
- Robots ya da sitemap açılmazsa bulgu yok.
- Sitemap boşsa bulgu yok.
- Var olmayan sayfa 200 dönerse (yumuşak 404) bulgu yok.

Canik olayını bu tarama, biri tabloyu okuduğu için yakaladı. Ayrıca tarama elle çalıştırılıyor; unutulursa hiçbir şey olmaz.

**Architecture:**
1. **Durum kuralları** saf bir modülde tutulur (`lib/sites/live-status.ts`, `node --test`). `check-live-leaks.mjs` bu modülün bulgularını mevcut sızıntı bulgularına ekler. Çıkış kodu kuralı aynı kalır: bulgu varsa 1.
2. **Otomatik çalıştırma:** GitHub Actions iş akışı. Vercel'in GitHub'a gönderdiği **production `deployment_status` = success** olayında çalışır. Yayınlanan sitenin anahtarını bulur ve `npm run check:live -- <site>` çalıştırır. Bulgu varsa iş akışı **kırmızı (failed)** olur.

**Tech Stack:** Node (mevcut `.mjs` + `.ts` import düzeni), `node --test`, GitHub Actions.

## Global Constraints

- Dal: `main`'den **`shared-saglamlik-3-kapi`**.
- Commit'ler sahipliğe göre ayrılır. `lib/sites/**`, `scripts/**` ve `.github/**` için `lib/sites/ownership.ts` ne diyorsa o etiket kullanılır; büyük olasılıkla `[shared]`. Bir commit iki sitenin dosyasına dokunmaz.
- Görünür site davranışı değişmez. Migration yok.
- Tarama yalnız GET yapar, hiçbir şeye yazmaz. Bu kural aynen kalır.
- Gizli anahtar gerekmez: canlı siteler herkese açık. İş akışında token, Vercel anahtarı ya da Supabase anahtarı kullanılmaz.
- Petra: `petra-production` dalında bu iş akışı dosyası yok. Petra'nın kendi yayınında iş akışı çalışmayabilir (GitHub dosyayı yayınlanan commit'ten okur). Petra için kural aynen kalır: her Petra yayınından sonra `main`'den `npm run check:live -- petra` elle çalıştırılır. Petra dalına dosya eklenmez.
- Yayın: görünür değişiklik yok. Kullanıcı onayı "panele yayınla" ya da "Taktikalp'e yayınla" olur; dosyalar ortak olduğu için VS Code hangisinin gerektiğini raporda yazar.

## Review Focus

1. **Yanlış kırmızı olmamalı.** Panelin sitemap'i yok, kök sayfası `/login`'e gider. Panelde durum kuralları yalnız "kök sayfa açılıyor (2xx/3xx → 200)" kontrolüyle sınırlı kalır. Bugünkü üç sitenin canlısında yeni kurallar **bulgu üretmemeli**. Task 1 Step 4 bunu kanıtlar.
2. **Gerçek kırmızı olmalı.** Testte sahte sonuçlarla şu durumların her biri bulgu üretir:
   - sitemap'te 404;
   - sitemap'te yönlendiren adres;
   - boş sitemap;
   - robots 500;
   - yumuşak 404.
3. **İş akışı doğru siteyi denetlemeli.** Panel yayını panel taramasını, mağaza yayını mağaza taramasını tetikler. Önizleme (`Preview`) yayınları taranmaz. Eşleme tek yerde tutulur ve test edilir.
4. **Haber gelmeli.** Başarısız iş akışının bildirimi kime gidiyor? VS Code GitHub ayarından ve gerçek bir olaydan doğrular, raporda yazar. Bildirim kullanıcıya ulaşmıyorsa raporda söyler; gizli anahtarla e-posta adımı EKLEMEZ, kararı kullanıcıya bırakır.

---

### Task 1: Durum kuralları (saf modül + tarayıcıya bağlama)

**Files:**
- Create: `lib/sites/live-status.ts`, `tests/live-status.test.ts`
- Modify: `scripts/check-live-leaks.mjs`

**Interfaces:**
```ts
export interface FetchedPage { url: string; status: number; finalUrl: string }
export interface StatusFinding { kind: "durum"; url: string; detail: string }
export function statusFindings(input: {
  site: { key: string; kind: "store" | "corporate" | "panel"; canonicalOrigin: string };
  robots: FetchedPage;        // panelde de indirilir
  sitemap: FetchedPage;
  sitemapPageCount: number;
  pages: FetchedPage[];       // sitemap sayfaları (panelde yalnız kök)
  notFound: FetchedPage;      // NOT_FOUND_PATH
}): StatusFinding[];
```

**Kurallar:**
- **store / corporate:**
  - robots 200 değilse bulgu.
  - sitemap 200 değilse bulgu.
  - sitemap 200 ama 0 sayfa varsa bulgu.
  - Her sitemap sayfası **200 ve yönlendirmesiz** olmalı (`finalUrl` yol + sorgu olarak istenen adrese eşit, sondaki `/` farkı yok sayılır). 404/500 ayrı ayrı bulgu. Yönlendirme için "sitemap güncel adresi listelemiyor" bulgusu.
  - NOT_FOUND sayfası **404** dönmeli; 200 dönerse "yumuşak 404" bulgusu.
- **panel:**
  - kök sayfa sonunda 200 olmalı (giriş sayfasına yönlenmesi normal).
  - NOT_FOUND için kural yok (giriş sayfasına yönlenir).
  - sitemap ve robots için durum kuralı yok.
- `status === 0` (indirilemedi) bugün zaten "erişim" bulgusu; tekrar sayılmaz.

- [ ] **Step 1:** Testleri yaz: yukarıdaki her kural için bir kırmızı vaka, her site türü için bir temiz vaka. Ayrıca bugünkü üç sitenin gerçek şekline benzeyen bir temiz vaka.
- [ ] **Step 2:** `npm test` → FAIL; modülü yaz → PASS.
- [ ] **Step 3:** `check-live-leaks.mjs`: robots, sitemap, sayfalar ve 404 sonuçlarını `statusFindings`'e ver, bulguları ekle. Tabloya "durum" sütununu bugünkü gibi yaz. Çıkış kodu kuralı aynı kalır.
- [ ] **Step 4:** Canlıya karşı üçünü çalıştır: `npm run check:live -- panel`, `-- taktikalp46`, `-- petra`. Üçü de temiz olmalı. Sonra bir kırmızı kanıt: `--origin` ile var olmayan bir alan adı ya da sahte sitemap. Kırmızı çıktıyı rapora koy.
- [ ] **Step 5:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation`.
- [ ] **Step 6:** Commit — `[shared] Saglamlik 3: check:live HTTP durumunu da denetler (sitemap 200, yumusak 404, bos sitemap)`.

### Task 2: Yayından sonra otomatik çalıştırma (GitHub Actions)

**Files:**
- Create: `.github/workflows/check-live.yml`, `lib/sites/deployment-site.ts` (saf eşleme) + test
- Modify: `SITE_IZOLASYON.md` (§2.10 ve §3: kapı artık otomatik; Petra elle)

- [ ] **Step 1: Ön kontrol (raporla).**
  - Vercel bu repoda GitHub'a `deployment_status` gönderiyor mu? `gh api repos/<org>/<repo>/deployments --jq '.[0:5]'` ile son kayıtlara bak.
  - Production yayınında `deployment.environment` değeri nasıl görünüyor? (ör. `Production – taktikalp46-store`)
  - Gönderilmiyorsa dur ve raporla. Vercel ayarına dokunma.
- [ ] **Step 2: Saf eşleme + test.**
  ```ts
  /** Vercel ortam adından site anahtarı; Preview ya da bilinmeyen proje → null. */
  export function siteKeyForDeploymentEnvironment(environment: string): string | null
  ```
  Eşleme `lib/sites/registry.ts`'teki kayıtlardan üretilir; registry'de Vercel proje adı yoksa eklenir. Ayrı bir el listesi tutulmaz.
- [ ] **Step 3: İş akışı.**
  - Tetik: `on: deployment_status`.
  - Koşul: `github.event.deployment_status.state == 'success'` ve production.
  - Adımlar:
    1. `actions/checkout` (olayın commit'i);
    2. `actions/setup-node` (projenin Node sürümü);
    3. `npm ci`;
    4. site anahtarını eşlemeden al; null ise başarıyla çık;
    5. canlının yeni sürümü sunduğundan emin olmak için kısa bekleme ya da tekrar deneme (en çok ~2 dakika);
    6. `npm run check:live -- <site>`.
  - İzinler: `contents: read`.
  - Gizli anahtar yok.
- [ ] **Step 4:** Commit — `[shared] Saglamlik 3: yayin sonrasi check:live GitHub Actions ile otomatik`. `SITE_IZOLASYON.md` güncellemesi aynı commit'te ya da ayrı `[shared]` commit'te.

### Task 3: Push, yayın, gerçek olayla kanıt

- [ ] **Step 1:** Push. Rapor:
  - Task 1 Step 4 çıktıları (üç temiz + bir kırmızı);
  - `deployment_status` ön kontrol sonucu;
  - `git diff --stat`;
  - sahiplik.
- [ ] **Step 2:** Kullanıcı onayıyla `main`'e ileri sarma. Production yayını iş akışını tetikler. VS Code iş akışının panel ve mağaza için çalışıp **yeşil** bittiğini gösterir (`gh run list --workflow check-live.yml`).
- [ ] **Step 3:** Bildirim yolunu doğrula (Review Focus 4) ve yaz: başarısız iş akışında kime, hangi kanaldan haber gidiyor?
- [ ] **Step 4:** Cowork: Vercel ve GitHub çalıştırmalarını okur. Canlıda bir şey değişmediğini (üç sitenin SHA'sı) doğrular.

## Kapsam dışı

- Önizleme için test ortamı ve test yönetici hesabı → **Sağlamlık Adım 4**. Gerçek Taktikalp verisine dokunmayan ayrı bir test mağazası olarak planlanacak.
- Vercel'in kendi uyarıları (runtime hata e-postası) → isteğe bağlı, kullanıcı Vercel panelinden açar.
