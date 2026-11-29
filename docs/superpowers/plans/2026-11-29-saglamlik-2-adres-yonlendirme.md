# [shared] Sağlamlık Adım 2 — Adres değişince eski linkler kırılmasın (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bir ürünün ya da kategorinin adresi (slug) değişince eski adrese gelen ziyaretçi ve Google, 308 ile yeni adrese gitsin. Canik'in 2026-11-28'den beri 404 veren eski adresi (`/urun/canik-uyumlu-kydex-tabanca-kilifi-coyote`) de düzelsin. Panelde yayındaki ürün ve kategorinin adres alanı kilitli gelsin, değiştirirken ne olacağı yazsın. Site haritası adres değişikliğini kısa sürede göstersin.

**Architecture:**
- **Veri (Cowork yazdı, yerel Postgres 16'da 10 senaryo test edildi):**
  - `0058_store_slug_redirects.sql`:
    - `store_slug_redirects` tablosu: mağaza + tür + eski adres → ürün ya da kategori id'si. Bileşik FK var, ürün silinince kayıt da silinir.
    - Kaydı `products` / `categories` üzerindeki tetikleyici yazar. Adres hangi yoldan değişirse değişsin eski adres saklanır.
    - Okuma tek yoldan yapılır: `resolve_store_slug_redirect(store_id, entity_type, slug)` eski adresin **güncel** adresini döndürür. Zincir de çözülür (A→B→C olunca A da C'ye gider). Hedef pasifse ya da mağaza yayında değilse `null` döner.
    - Tabloya doğrudan erişim yok. Fonksiyonu anon ve authenticated çağırabilir.
  - `0059_taktikalp46_canik_slug_redirect_seed.sql`: Canik'in eski adresi için tek kayıt. İki kez çalışsa da zararsız.
- **Vitrin:** Ürün ve kategori sayfası slug ile kayıt bulamayınca, `notFound()`'dan önce çözücüyü çağırır. Sonuç varsa `permanentRedirect()` (308) ile mağazanın temiz adresine gönderir (`storeHref`, Faz 29). Sonuç yoksa bugünkü 404 davranışı aynen kalır.
- **Panel:** Adres alanı kilitlenir. Tetikleyici her durumda kaydı tuttuğu için bu yalnız arayüzdür, güvenlik değil.
- **Site haritası:** Panel ayrı bir Vercel projesi. Paneldeki `revalidatePath` mağaza projesinin önbelleğini tazeleyemez. Canik olayında sitemap'in eski adresi bir süre göstermesinin muhtemel sebebi bu. Mağazanın `sitemap.ts` önbellek ayarı bulunur ve kısaltılır.

**Tech Stack:** Supabase Postgres (tetikleyici, SECURITY DEFINER çözücü), Next.js 16.3 (`permanentRedirect`), `node --test`.

## Global Constraints

- Dal: `main`'den **`shared-saglamlik-2-adres`** (önizleme kuralına uygun önek).
- Commit'ler site sahipliğine göre ayrılır (`lib/sites/ownership.ts`): migration dosyaları `[shared]`, vitrin `[taktikalp46]` ya da `[shared]`, panel `[panel]`. Bir commit iki sitenin dosyasına dokunmaz.
- **Migration dosyalarını Cowork yazdı.** Repoda `supabase/platform/migrations/0058_store_slug_redirects.sql` ve `0059_taktikalp46_canik_slug_redirect_seed.sql` duruyor. VS Code içeriği değiştirmez, yalnız commit'ler. Bir sorun görürse raporda yazar.
- **Uygulama sırası:** Cowork 0058 + 0059'u **koddan önce** uygular. Yalnız tablo, tetikleyici ve fonksiyon ekliyorlar, bugünkü kodu etkilemiyorlar. Böylece önizlemede yönlendirme gerçek veriyle denenebilir. VS Code migration uygulamaz.
- **Yönlendirme yalnız aynı mağaza içinde yapılır.** Hedef her zaman `storeHref(store, "/urun/" + yeniSlug)` biçimindedir. Dış adrese ya da başka mağazaya yönlendirme olmaz; fonksiyon zaten yalnız o mağazanın kaydını döndürür.
- Petra Supabase'ine ve Petra dosyalarına dokunulmaz.
- Yayın: vitrin dosyası değiştiği için kullanıcının **"Taktikalp'e yayınla"** onayıyla. Rapor: üç sitenin SHA'sı, `check:live`.

## Review Focus

1. **Döngü ve gölgeleme.** Yönlendirme yalnız sayfa slug ile kayıt BULAMAYINCA denenir. Mevcut bir ürünün adresi asla yönlendirilmez. Çözücü `güncel ≠ istenen` koşulunu ve tetikleyicinin "yeni adresi gölgeleyen eski kaydı sil" adımını taşıyor; Cowork testi T3 ve T8. Kodda da yönlendirme hedefinin istenen adresle aynı olmadığı kontrol edilir.
2. **Pasif ürün.** Çözücü pasif ürün için `null` döner, sayfa 404 kalır. Pasif ürüne yönlendirme olmamalı.
3. **`generateMetadata` ve sayfa.** İkisi de slug ile okuyor. Yönlendirme sayfa gövdesinde yapılmalı, metadata 404 dalı ise yönlendirmeyi engellememeli. Next.js 16'da `permanentRedirect` server component içinde çalışır. Context7 ile doğrula, raporda yaz.
4. **Eski `/store/taktikalp46/urun/<eski>` adresi.** Faz 29'un 308'i önce temiz adrese, sonra bu adım yeni adrese gönderir: iki atlama, kabul edilebilir. Tek atlamaya indirmek zorunlu değil.
5. **Site haritası.** Adres değişince sitemap en geç birkaç dakika içinde yeni adresi göstermeli. Çözüm raporda ölçülmüş olarak yazılır: önbellek ayarının eski ve yeni değeri.

---

### Task 1: Migration dosyaları

- [ ] **Step 1:** İki dosyayı oku, değiştirmeden commit'le: `[shared] Saglamlik 2: migration 0058 adres yonlendirme + 0059 Canik eski adres (Cowork uygular)`.
- [ ] **Step 2:** `lib/supabase/types.ts` (ya da projede elle tutulan tip dosyası) içine `resolve_store_slug_redirect` RPC tipini ekle. Tablo tipi gerekmez, çünkü vitrin tabloyu doğrudan okumuyor.

### Task 2: Vitrinde 308 yönlendirme

**Files:** ürün sayfası (`app/store/[storeSlug]/urun/[productSlug]/page.tsx`), kategori sayfası (`app/store/[storeSlug]/kategori/[categorySlug]/page.tsx`), yeni saf yardımcı (ör. `lib/commerce/public/slug-redirect.ts`) + test.

- [ ] **Step 1: Saf karar fonksiyonu + test (önce test):**
  ```ts
  // null → 404 kalır; string → bu adrese 308
  export function slugRedirectTarget(requested: string, resolved: string | null): string | null
  // resolved null, boş ya da requested ile aynıysa null
  ```
- [ ] **Step 2:** Sunucu yardımcısı: `resolveSlugRedirect(storeId, "product" | "category", slug)`. RPC'yi vitrinin mevcut public istemcisiyle çağırır. Hata olursa `null` döner (sayfa 404'e düşer, çökmez) ve `console.error` yazar, kişisel veri yazmaz.
- [ ] **Step 3:** Ürün ve kategori sayfasında kayıt yoksa: `const target = slugRedirectTarget(slug, await resolveSlugRedirect(...))`. `target` varsa `permanentRedirect(storeHref(..., "/urun/" + target))` (kategoride `/kategori/`). Yoksa `notFound()`. Sorgu parametreleri (ör. `?renk=`) korunur.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run build`, `npm run check:isolation`.
- [ ] **Step 5:** Commit — `[taktikalp46] Saglamlik 2: eski urun/kategori adresi 308 ile guncel adrese` (sahiplik haritası `[shared]` diyorsa o etiket).

### Task 3: Panelde kilitli adres alanı

**Files:** tek sayfa ürün formu (adres alanının olduğu bileşen) ve kategori düzenleme formu.

- [ ] **Step 1:** Ürün ya da kategori **aktifse** adres alanı salt okunur gelir; yanında "Adresi değiştir" düğmesi durur. Basınca alan açılır ve altında uyarı (NoticeBox, warning) çıkar:
  > "Eski adres otomatik olarak yeni adrese yönlendirilir. Google'daki kaydın güncellenmesi birkaç gün sürebilir. Paylaştığınız linkler çalışmaya devam eder."
- [ ] **Step 2:** Taslak ya da pasif kayıtta alan serbesttir, uyarı yoktur.
- [ ] **Step 3:** Form gönderme yolu, alan adları ve sunucu doğrulaması değişmez.
- [ ] **Step 4:** Kirli durum göstergesi (Admin Faz 3) kilit açıp kapatınca yanlış "değişiklik var" demez.
- [ ] **Step 5:** Commit — `[panel] Saglamlik 2: yayindaki urun/kategoride adres alani kilitli + yonlendirme uyarisi`.

### Task 4: Site haritası tazeliği

- [ ] **Step 1:** Mağaza projesinin `sitemap.ts` dosyasını ve ürün listesini okuyan yardımcının önbellek ayarlarını bul: `revalidate`, `dynamic`, `unstable_cache`, fetch cache. Raporda yaz.
- [ ] **Step 2:** Adres değişikliğinin en geç ~5 dakikada görünmesini sağlayan en küçük değişikliği yap (ör. `export const revalidate = 300`). Panelden mağaza projesine çapraz önbellek tazeleme bu adımın kapsamı dışında.
- [ ] **Step 3:** Commit — sahipliğe göre etiketle.

### Task 5: Push, önizleme, yayın, canlı kontrol

- [ ] **Step 1:** Push → önizleme (panel + mağaza derlenmeli). Rapor:
  - `git diff --stat`;
  - sahiplik;
  - `permanentRedirect` doğrulaması (Context7);
  - sitemap önbellek ayarının eski ve yeni değeri.
- [ ] **Step 2:** Önizlemede ve Cowork'ün migration'ları uygulamasından sonra VS Code şunları dener (yalnız GET):
  - eski Canik adresi → 308, `Location` güncel ürün adresi;
  - güncel adres → 200;
  - var olmayan adres → 404;
  - pasif test ürünü ("bilal özdoğan") adresi → 404.
- [ ] **Step 3:** "Taktikalp'e yayınla" onayıyla `main`'e ileri sarma. Cowork canlıda:
  - Canik eski adres 308 → 200.
  - `check:live` sitemap'teki her adres 200 dönüyor.
  - Search Console'da eski adres için "Canlı URL'yi test et" ve yeni adres için yeniden dizine ekleme isteği. Kullanıcı onayıyla, Search Console kullanıcının hesabında.

## Bu adımın kapsamı dışında (sonraki adımlar)

- `check:live`'ın sitemap'teki her adresi "kırmızı" kapı olarak denetlemesi → **Adım 3**.
- Panelde "eski adresler" listesi ve elle yönlendirme ekleme/silme → istenirse sonra.
- Petra sitesi (kendi dalı ve kendi CMS'i) → ayrı karar.
