# [shared] Sağlamlık Adım 1 — Panel mağaza üyelerini görebilsin (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Panel, mağazaya üye olan müşterilerin hepsini görsün. Bugün yönetici yalnız KENDİ vitrin hesabını görüyor. Bu yüzden şunlar eksik ya da çalışmıyor:
- Müşteriler sayfası ve Pazarlama alıcı seçicisi üyelerin hepsini listelemiyor.
- Üyelere indirim tanımlanamıyor.
- Mesaj kitlesi üyeleri kapsamıyor.

**Kök neden (Cowork, 2026-11-29):** `store_customers` tablosunda yalnız `store_customers_select_self` (`auth.uid() = user_id`) SELECT politikası var. Panel bu tabloyu kullanıcı oturumlu istemciyle okuyor. Taktikalp'te 3 üye var; panelde yalnız yöneticinin kendi hesabı (`7ad725d7…`) görünüyor. `orders` ve `customer_discounts` tablolarında zaten `…_select_editor_tier` deseni var; `store_customers` bu desende unutulmuş.

**Architecture:** Migration `0057` eklenir: `store_customers` için mağaza editörü+ okuma politikası (`is_store_editor_member(store_id)`; platform yöneticisi bu yardımcının içinde). Yazma yetkisi verilmez, self politikaları kalır.
- **Tek gerçek risk:** Panel yöneticisi aynı zamanda vitrinde üye olabilir (Taktikalp'te durum bu). Vitrinde `store_customers`'ı yalnız RLS'e güvenerek okuyan bir sorgu (`.eq("store_id")` + `maybeSingle()`, `user_id` filtresi yok) migration'dan sonra o kişi için birden çok satır görür. Sonuç: hata ya da başkasının profilini okuma.
- **Bu yüzden sıra şu:** önce kod (her okumaya açık `user_id` filtresi) canlıya çıkar, sonra migration uygulanır.

**Tech Stack:** Supabase Postgres RLS, Next.js 16.3, `node --test`.

## Global Constraints

- Dal: `main`'den `saglamlik-1-uye-gorunurlugu`.
- Commit'ler site sahipliğine göre ayrılır (SITE_IZOLASYON kural 2):
  - vitrin/ortak dosya değişiklikleri `[shared]` ya da `[taktikalp46]`;
  - migration dosyası `[shared]`;
  - panel temizliği `[panel]`.
  - Bir commit iki sitenin dosyasına dokunmaz.
- **Migration'ı Cowork uygular** (Chrome SQL Editor, platform projesi `wnedgbbyqpvylfiwkwen`, SHA kontrolüyle), kod canlıya çıktıktan SONRA. VS Code migration uygulamaz.
- **Migration dosyası:** Cowork yazdı ve yerel Postgres 16'da test etti. Repoya `supabase/platform/migrations/0057_store_customers_select_editor_tier.sql` olarak konuldu. VS Code içeriğini değiştirmez, yalnız commit'ler. Değişiklik gerekiyorsa raporda söyler.
- Petra Supabase'ine ve Petra dosyalarına dokunulmaz.
- Yayın: kullanıcının **"Taktikalp'e yayınla"** onayıyla (vitrin dosyası değişirse); yalnız panel değişirse "panele yayınla".

## Review Focus

1. **Vitrinde RLS'e yaslanan okuma kalmamalı.** `from("store_customers")` geçen her yer (vitrin, hesap sayfaları, checkout ön doldurma, `lib/**`) listelenir. Her okumada şu iki filtreden biri açıkça yazılı olmalı:
   - `.eq("user_id", <oturumdaki kullanıcı>)`, ya da
   - panel tarafında `.eq("store_id", storeId)`.

   `maybeSingle()`/`single()` kullanan her sorgu `user_id` + `store_id` ile tek satıra kilitlenmeli. Task 1.
2. **Yazma yolları değişmemeli.** Migration yalnız SELECT ekler. INSERT/UPDATE politikaları self olarak kalır; panel üyenin profilini düzenleyemez (zaten istenmiyor).
3. **Mağazalar arası sızıntı olmamalı.** B mağazasının editörü A'nın üyelerini görmemeli. Cowork yerel testi: A admin 3/0, A editor 3/0, B admin 0/1, platform admin 3/1, `customer_viewer` 0/0, vitrin üyesi yalnız kendi satırı, anon erişemiyor.
4. **Sayılar değişecek, bu beklenen.** Migration sonrası Müşteriler'de 3 "Üye" görünür. Bir üyenin hesaplı siparişleri (4 test siparişi) artık onun satırında sayılır. Test gizleme açıkken sipariş sayısı 0 kalır (siparişlerin hepsi test).

---

### Task 1: `store_customers` okumalarının envanteri ve açık filtreler

**Files:** `rg 'from\("store_customers"\)'` ile bulunan her dosya (beklenen yerler: `app/store/**/hesap/**`, checkout ön doldurma, `lib/commerce/**`, `lib/auth/tenant-scope.ts`, `app/dashboard/**/subscribers/**`).

- [ ] **Step 1:** Envanter tablosu çıkar: dosya:satır, istemci (storefront / panel kullanıcı / service-role), filtreler, `single`/`maybeSingle`.
- [ ] **Step 2:** Vitrin tarafında `user_id` filtresi olmayan her okumaya `.eq("user_id", user.id)` ekle. Panel tarafında `store_id` filtresi olmayan her okumaya `.eq("store_id", storeId)` ekle. Davranış bugün aynı kalır, çünkü RLS zaten bunu yapıyor.
- [ ] **Step 3:** Saf yardımcı varsa (ör. sorgu kurucusu) birim testi ekle. Yoksa envanter tablosu yeterli.
- [ ] **Step 4:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation`.
- [ ] **Step 5:** Commit(ler) — sahipliğe göre ayrı:
  - `[shared] Saglamlik 1: store_customers okumalarina acik user_id/store_id filtresi`
  - gerekirse `[taktikalp46] …`

### Task 2: Migration dosyası + panel temizliği

- [ ] **Step 1:** `supabase/platform/migrations/0057_store_customers_select_editor_tier.sql` dosyasını oku (Cowork yazdı), değiştirmeden commit'le: `[shared] Saglamlik 1: migration 0057 store_customers editor okuma politikasi (Cowork uygulayacak)`.
- [ ] **Step 2:** `[panel]` ayrı commit: `components/dashboard/marketing/discounts-view.ts` içindeki kullanılmayan `recipientToFormFields` ve testleri kaldırılır (Admin Faz 6 notu). `recipientFieldsForRow` ve testleri kalır.
- [ ] **Step 3:** Kontroller temiz → `saglamlik-1-uye-gorunurlugu` push, rapor:
  - envanter tablosu;
  - `git diff --stat main..HEAD`;
  - önizleme ve hangi projelerin derlendiği.

### Task 3: Yayın ve migration (sıra önemli)

- [ ] **Step 1:** Kullanıcı onayıyla `main`'e ileri sarma. Rapor: panel + mağaza SHA, Petra `70abaab`, `check:live`.
- [ ] **Step 2:** Cowork migration `0057`'yi uygular: dosya SHA'sı = editördeki metin, tek işlem. Doğrulama: politika listesi, `has_table_privilege` değişmedi.
- [ ] **Step 3:** Cowork canlıda yalnız okur:
  - Müşteriler → "Kayıtlı üyeler 3".
  - Pazarlama alıcı seçicisinde 3 "Üye".
  - Test göster açıkken 4 siparişli üyenin satırı "4".
  - Panel ve mağazada runtime hatası yok.
- [ ] **Step 4:** Kullanıcı vitrinde kendi hesabıyla `/hesap` ve `/hesap/adreslerim` sayfalarını açar. Bu, yöneticinin vitrin hesabının bozulmadığını gösterir; şifreyi Claude girmez.

## Geri dönüş

Migration sorun çıkarırsa: `drop policy store_customers_select_editor_tier on public.store_customers;` (Cowork, SQL Editor). Task 1'in açık filtreleri migration olmadan da zararsız, geri alınmaz.
