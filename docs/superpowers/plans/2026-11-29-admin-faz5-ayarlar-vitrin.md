# [panel] Admin Yenileme Faz 5 — Ayarlar Merkezi ve Mağaza Vitrini Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ayarlar'ı tek bir merkez sayfaya çevirmek. Her satır bir ayarı ve şu anki durumunu gösterir. Bugün tek sayfaya yığılmış kartlar kendi alt sayfalarına taşınır. "Mağaza vitrini" sayfaları Türkçeleştirilir ve "Yön A" görünümüne alınır. Sitede gerçekten kullanılmayan vitrin ayarları dürüstçe işaretlenir. Faz 4'ten kalan üç küçük kusur kapatılır.

**Architecture:**
- Ayarlar merkezi bir sunucu sayfasıdır. Satır listesi ve durum metinleri saf bir modelden (`buildSettingsHub`) üretilir, girdileri sayfada paralel okunan hafif sorgulardır.
- Taşınan kartların bileşenleri ve sunucu işlemleri aynı kalır. Değişen yalnız şunlar: hangi sayfada çizildikleri, işlemlerin `revalidatePath`/`redirect` adresleri ve kartlara doğru adresin prop olarak verilmesi.
- Menüde Ayarlar'ın alt öğeleri kalkar, merkez sayfa onların yerini alır.
- "Eski menüdeki her ekran erişilebilir" testi, merkezdeki satırları da sayarak korunur.

**Tech Stack:** Next.js 16.3 (RSC, server actions), Tailwind 4, Supabase (RLS, kullanıcı oturumlu), `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-28-admin-panel-yenileme-design.md` (v2) §5 (Ayarlar merkez tablosu) ve §8 A8–A9. Önceki faz canlıda: `fdeda93`. İlgili not: `claude/SAGLAMLIK_FAZI_BACKLOG.md` §3 (çalışmayan ayarlar).

## Global Constraints

- Dal: `main`'den `panel-admin-faz5`. Her commit `[panel]` ile başlar. Push'tan önce `npm run check:isolation`, `npm test`, `npm run lint`, `npm run build` çalıştırılır.
- Sunucu işlemlerinin doğrulama, yetki ve yazma davranışı değişmez. Bu kapsama girenler: `updateStoreSettingsAction`, `setStoreMaintenanceModeAction`, `updateReturnSettingsAction`, `updateEmailSettingsAction`, `sendTestEmailAction`, `updateStorefrontTextsAction`, profil/satıcı/ödeme/kargo/yasal/vitrin işlemleri. Yalnız dönüş adresleri (`revalidatePath`, `redirect`) yeni sayfalara güncellenir.
- Bakım modu işleminin şifre ile yeniden doğrulaması (`password` alanı) aynen kalır.
- `resendOrderEmailAction` sipariş detayından çağrılır ve kendi `returnPath`'ini kullanır. Dokunulmaz.
- Migration yok. Mağaza vitrini (`app/store/**`) bu fazda değişmez. Çalışmayan ayarlar yalnız panelde işaretlenir; bağlama ya da kaldırma kararı Sağlamlık fazında verilir.
- URL'ler: mevcut sayfa adresleri (`/profile`, `/seller`, `/payment`, `/shipping`, `/legal`, `/homepage`, `/navigation`, `/branding`) değişmez. Yeni alt sayfalar: `settings/general`, `settings/maintenance`, `settings/returns`, `settings/email`, `storefront-texts`.
- Eski bağlantılara dikkat: `B/settings?eposta=…#eposta`, `?iade=…`, `?vitrin=…#vitrin-metinleri` gibi bir adresle gelen kullanıcı, merkez sayfada ilgili alt sayfaya giden bir linkle karşılanır. Kart kaybolmaz.
- Uydurma durum metni yok. Bilinmeyen durumda "—" yazılır.
- Yayın kullanıcının **"panele yayınla"** onayıyla yapılır. Raporda Petra (`70abaab`) ve mağaza SHA'sı ile `check:live` sonucu yer alır.

## Review Focus

1. **Kaydettikten sonra yanlış sayfaya düşmek.** Her taşınan kartın işlemi başarı ve hata durumunda **kendi alt sayfasına** dönmeli. Örnek: e-posta kaydı `settings/email?eposta=kaydedildi`'ye döner, merkez sayfaya dönmez. Task 2'de tek tek listelenir ve kod incelemesiyle doğrulanır.
2. **Menüden kaybolan ekran.** Ayarlar alt öğeleri menüden kalkınca profil, işletme, ödeme, kargo ve yasal sayfalara yalnız merkezden ulaşılır. Task 1 testi: eski 18 hedefin her biri menüde **ya da** merkez satırlarında bulunmalı.
3. **Merkez satırının yetkisi.** "Kullanıcılar" ve "Mağaza adı ve adresi" satırları yalnız platform yöneticisine görünür. Bir mağaza kullanıcısı bu satırları görmemeli; doğrudan adrese gitse bile işlemler `requireAdmin` ile korunur. Task 1 testi + Task 2 incelemesi.
4. **Durum sorgularından biri hata verirse.** Örneğin ödeme ayarı okunamazsa merkez çökmemeli, o satır "—" göstermeli. Task 2.
5. **Gizli anahtar sızıntısı.** Ödeme ve kargo satırlarında durum özeti üretilirken API anahtarı, token ya da tam IBAN merkeze **gelmemeli**. Yalnız var/yok bilgisi, mod ve son 4 hane kullanılır. Task 2 incelemesi; Cowork canlıda HTML'de arar.

---

## File Structure

| Dosya | Sorumluluk |
|---|---|
| `components/dashboard/settings/settings-hub.ts` (yeni, saf) | Satırlar, gruplar, durum metinleri |
| `components/dashboard/shell/nav-model.ts` (değişir) | Ayarlar alt öğeleri kalkar; "Mağaza vitrini" alt öğeleri yenilenir |
| `.../stores/[storeId]/settings/page.tsx` (değişir) | Merkez liste; altta (yalnız admin) "Mağaza adı ve adresi" ve "Tehlikeli bölge" |
| `.../settings/general/page.tsx`, `maintenance/page.tsx`, `returns/page.tsx`, `email/page.tsx` (yeni) | Taşınan kartlar, birer sayfa |
| `.../stores/[storeId]/storefront-texts/page.tsx` (yeni) | Vitrin metinleri kartı |
| `.../settings/*-actions.ts`, `settings/actions.ts`, `storefront-texts` işlemi (değişir) | Yalnız `revalidatePath`/`redirect` adresleri |
| `profile`, `homepage`, `navigation`, `branding`, `seller`, `payment`, `shipping`, `legal` sayfaları (değişir) | Başlıklar Türkçe + `AdminPageHeader` + "← Ayarlar" ya da "← Mağaza vitrini" geri linki; vitrin sayfalarında kullanım notu |
| Faz 4 kalanları | ana sayfa kargo satırı linki, `edit-store-form.tsx` kayıt geri bildirimi, varyant/ek ürün kartı geliştirici metni |
| `tests/admin-settings-hub.test.ts` (yeni), `tests/admin-nav.test.ts` (değişir) | Testler |

---

### Task 1: Ayarlar merkezi modeli ve menü

**Files:**
- Create: `components/dashboard/settings/settings-hub.ts`
- Modify: `components/dashboard/shell/nav-model.ts`, `tests/admin-nav.test.ts`
- Test: `tests/admin-settings-hub.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface SettingsHubInput {
    isAdmin: boolean;
    profile: { hasLogo: boolean; phone: string | null } | null;
    seller: { legalName: string | null; taxNumber: string | null } | null;
    payment: { iyzicoActive: boolean; iyzicoMode: "sandbox" | "live" | null; transferLast4: string | null } | null;
    shipping: { basitKargoConnected: boolean; fee: number | null; freeThreshold: number | null } | null;
    general: { currency: string; locale: string; taxMode: string } | null;
    returns: { enabled: boolean; windowDays: number | null } | null;
    email: { fromEmail: string | null } | null;
    legal: { total: number; unreviewed: number } | null;
    maintenance: { enabled: boolean } | null;
  }
  export interface HubRow { key: string; group: "Mağaza" | "Satış" | "Yasal ve sistem"; label: string; description: string; href: string; status: string; tone: "ok" | "warn" | "off" | "unknown" }
  export function buildSettingsHub(input: SettingsHubInput, base: string): HubRow[];
  ```

Satırlar (sıra, etiket ve hedef birebir; `null` girdi → `status: "—"`, `tone: "unknown"`):

| key | grup | label | description | href | status |
|---|---|---|---|---|---|
| `profile` | Mağaza | Mağaza bilgileri | Görünen ad, logo, iletişim, sosyal medya | `B/profile` | logo varsa "Logo yüklü", yoksa "Logo yok" (warn) |
| `seller` | Mağaza | İşletme / satıcı bilgileri | Unvan, vergi no, adres — yasal metinlerde kullanılır | `B/seller` | unvan ve vergi no doluysa "Tamam" (ok), değilse "Eksik" (warn) |
| `users` (yalnız admin) | Mağaza | Kullanıcılar ve yetkiler | Panele kim girebilir | `/dashboard/users` | "—" |
| `payment` | Satış | Ödeme | Kart (iyzico) ve havale | `B/payment` | parçalar " · " ile: "iyzico açık (canlı)" / "iyzico açık (test)" / "iyzico kapalı"; "Havale ••••{last4}" ya da "Havale kapalı" |
| `shipping` | Satış | Kargo | Firma bağlantısı, ücret, ücretsiz kargo sınırı | `B/shipping` | "Basit Kargo bağlı" / "Basit Kargo bağlı değil" (warn) + varsa " · ₺{fee} · ₺{eşik} üstü ücretsiz" (tr-TR, kuruşsuz) |
| `general` | Satış | Para birimi, dil ve KDV | Fiyatların gösterimi | `B/settings/general` | "{currency} · {locale} · {taxMode etiketi}" |
| `returns` | Satış | İade ayarları | Müşterinin sitede iade/iptal talebi açması | `B/settings/returns` | "Açık · {n} gün" (ok) ya da "Kapalı" (off) |
| `email` | Satış | E-posta bildirimleri | Müşteriye ve size giden e-postalar | `B/settings/email` | gönderen adresi ya da "Ayarlanmadı" (warn) |
| `legal` | Yasal ve sistem | Yasal metinler | KVKK, mesafeli satış, iade, çerez… | `B/legal` | "{total} metin" + unreviewed > 0 ise " · {u} hukukçu kontrolü bekliyor" (warn) |
| `maintenance` | Yasal ve sistem | Bakım modu | Mağazayı geçici olarak ziyaretçiye kapat | `B/settings/maintenance` | "Açık" (warn) ya da "Kapalı" (off) |

`taxMode` etiketi bugünkü seçim kutusundaki Türkçe metinden alınır; bilinmeyen değer olduğu gibi yazılır.

Menü değişiklikleri:
- `settings`: `subs: []` olur. `matchPrefixes` şunlardır: `B/settings`, `B/profile`, `B/seller`, `B/payment`, `B/shipping`, `B/legal`.
- `storefront`: alt öğeler sırasıyla şunlardır:
  - "Ana sayfa düzeni" → `B/homepage`
  - "Menü" → `B/navigation`
  - "Vitrin metinleri" → `B/storefront-texts`
  - "Logo ve iletişim" → `B/profile`
- `storefront.matchPrefixes` şunlardır: `B/homepage`, `B/navigation`, `B/storefront-texts`, `B/branding`.
- "Logo ve renkler" (`B/branding`) menüden kalkar. Sayfa yerinde kalır, ama mağaza tasarımı bugün bu renkleri kullanmıyor. Gerekçe için Task 3'e bakın.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/admin-settings-hub.test.ts
const B = "/b";
const full: SettingsHubInput = {
  isAdmin: false,
  profile: { hasLogo: false, phone: null },
  seller: { legalName: "X", taxNumber: "1" },
  payment: { iyzicoActive: false, iyzicoMode: "sandbox", transferLast4: "4788" },
  shipping: { basitKargoConnected: true, fee: 250, freeThreshold: 2000 },
  general: { currency: "TRY", locale: "tr-TR", taxMode: "included" },
  returns: { enabled: false, windowDays: 14 },
  email: { fromEmail: "siparis@t46store.com" },
  legal: { total: 6, unreviewed: 6 },
  maintenance: { enabled: false },
};
test("bugünkü Taktikalp durumu", () => {
  const r = Object.fromEntries(buildSettingsHub(full, B).map((x) => [x.key, x.status]));
  assert.equal(r.payment, "iyzico kapalı · Havale ••••4788");
  assert.equal(r.shipping, "Basit Kargo bağlı · ₺250 · ₺2.000 üstü ücretsiz");
  assert.equal(r.returns, "Kapalı");
  assert.equal(r.legal, "6 metin · 6 hukukçu kontrolü bekliyor");
  assert.equal(r.email, "siparis@t46store.com");
  assert.equal(r.users, undefined); // admin değil
});
test("admin satırı ve okunamayan ayar", () => {
  const rows = buildSettingsHub({ ...full, isAdmin: true, payment: null }, B);
  assert.ok(rows.some((x) => x.key === "users" && x.href === "/dashboard/users"));
  const p = rows.find((x) => x.key === "payment")!;
  assert.equal(p.status, "—"); assert.equal(p.tone, "unknown");
});
test("hiçbir satırda gizli değer yok", () => {
  for (const row of buildSettingsHub(full, B)) assert.ok(!/TR\d{2}/.test(row.status));
});

// tests/admin-nav.test.ts — mevcut "eski menüdeki her ekran" testi şöyle değişir:
// hrefs = menü href'leri ∪ buildSettingsHub(full, B).map(r => r.href); 18 eski hedefin hepsi içinde olmalı.
// Yeni: Ayarlar'ın alt öğesi yok; Mağaza vitrini alt öğeleri tam liste ve sırayla.
```

- [ ] **Step 2:** `npm test` → yeni testler FAIL.
- [ ] **Step 3:** `settings-hub.ts`'i yaz, menüyü güncelle.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit — `[panel] Admin Faz 5: ayarlar merkezi modeli, menü sadeleşti`.

---

### Task 2: Ayarlar merkezi sayfası ve alt sayfalar

**Files:**
- Modify: `settings/page.tsx`, `settings/actions.ts`, `settings/email-settings-actions.ts`, `settings/return-settings-actions.ts`, `settings/storefront-texts-actions.ts` ve kart bileşenleri (yalnız dönüş adresi prop'u gerekiyorsa)
- Create: `settings/general/page.tsx`, `settings/maintenance/page.tsx`, `settings/returns/page.tsx`, `settings/email/page.tsx`, `stores/[storeId]/storefront-texts/page.tsx`

**Interfaces:**
- Consumes: Task 1; Faz 2 bileşenleri; mevcut kartlar (`StoreSettingsForm`, `MaintenanceForm`, `ReturnSettingsCard`, `EmailSettingsCard`, `StorefrontTextsCard`, `EditStoreForm`).

**Merkez sayfa** (`B/settings`):
- `AdminPageHeader` "Ayarlar".
- Gruplar sırayla, her biri `AdminCard` içinde satır listesi. Her satır `<a>` linkidir: solda başlık + açıklama, sağda durum (ton rengiyle) ve "›".
- Durum verileri tek `Promise.all` ile okunur. Her okuma kendi `try`/hatasıyla `null`'a düşer.
- Sorgularda yalnız gereken alanlar seçilir: logo var mı, unvan/vergi no, iyzico aktif ve modu, havale son 4 hane, Basit Kargo bağlı mı, kargo ücreti/eşik, genel ayarlar, iade açık ve gün, gönderen e-posta, yasal metin sayıları, bakım modu.
- Token, API anahtarı ve tam IBAN **sorguya bile alınmaz**. Son 4 hane mevcut maskeli okuma yardımcısıyla alınır; Faz 40'ta kart böyle yapıyor.
- Altta, yalnız `isAdmin`, Faz 4'teki iki kart aynen kalır: "Mağaza adı ve adresi" ve "Tehlikeli bölge".
- **Eski bağlantılar:** `searchParams` içinde `eposta`, `iade`, `vitrin` ya da bakım/genel sonuç parametresi varsa, sayfa en üste `NoticeBox tone="info"` koyar: "Bu ayar artık kendi sayfasında: {Ad} →". Link ilgili alt sayfaya aynı parametreyle gider.

**Alt sayfalar:** her biri `requireStoreAccess` + `AdminPageHeader` (geri linki "← Ayarlar") + tek kart:

| Sayfa | Kart | İşlem dönüşü |
|---|---|---|
| `settings/general` | `StoreSettingsForm` (para birimi, dil, KDV) | `revalidatePath` bu sayfa + merkez |
| `settings/maintenance` | `MaintenanceForm` | aynı |
| `settings/returns` | `ReturnSettingsCard` | `redirect` → `settings/returns?iade=…` |
| `settings/email` | `EmailSettingsCard` (son 20 gönderim dahil) | `redirect` → `settings/email?eposta=…#eposta` (test e-postası dahil) |
| `B/storefront-texts` | `StorefrontTextsCard` | `redirect` → `storefront-texts?vitrin=…#vitrin-metinleri` |

Her işlemde merkez sayfa (`B/settings`) da `revalidatePath` listesine eklenir, çünkü durum metni değişir.

- [ ] **Step 1:** Sayfaları ve dönüş adreslerini yaz. Raporda her işlemin eski ve yeni `redirect`/`revalidatePath` değerini tablo olarak ver.
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation` → temiz.
- [ ] **Step 3:** Commit — `[panel] Admin Faz 5: ayarlar merkezi ve alt sayfalar`.

---

### Task 3: Mağaza vitrini sayfaları + Faz 4 kalanları

**Files:**
- Modify: `profile/page.tsx`, `seller/page.tsx`, `payment/page.tsx`, `shipping/page.tsx`, `legal/page.tsx`, `homepage/page.tsx`, `navigation/page.tsx`, `branding/page.tsx` (yalnız başlık/geri linki/not ve renk sınıfları; formlar ve işlemler aynı)
- Modify: `stores/[storeId]/page.tsx` (kargo satırı linki), `components/dashboard/home/today-tasks.ts` + testi, `edit-store-form.tsx`, `[productId]/variants-tab.tsx` ve `[productId]/addons-tab.tsx` (yalnız açıklama metni)

**Başlıklar ve geri linkleri:**

| Sayfa | Başlık | Geri linki |
|---|---|---|
| profile | "Mağaza bilgileri" | "← Ayarlar" |
| seller | "İşletme bilgileri" | "← Ayarlar" |
| payment | "Ödeme" | "← Ayarlar" |
| shipping | "Kargo" | "← Ayarlar" |
| legal | "Yasal metinler" | "← Ayarlar" |
| homepage | "Ana sayfa düzeni" | "← Mağaza vitrini" |
| navigation | "Menü" | "← Mağaza vitrini" |
| branding | "Renkler (kullanılmıyor)" | "← Mağaza vitrini" |

"← Mağaza vitrini" linki `B/homepage`'e gider.

**Vitrin kullanım notları** (`NoticeBox tone="info"`):
- Notlar koddan **doğrulanarak** yazılır. Uygulayıcı önce `app/store/**` ve `components/commerce/public/**` içinde ilgili okuma fonksiyonlarının nerede çağrıldığını grep ile bulur, rapora tablo olarak koyar, sonra notu yazar.
- Cowork'ün ön bulgusu:
  - `getPublicStoreHomepageSections` ve `getPublicStoreNavigation` ana sayfada okunuyor.
  - `store_branding` vitrinde hiç okunmuyor.
- Beklenen notlar:
  - **homepage:** "Bu bölümler mağaza ana sayfasında, sabit tasarım bölümlerinin arasında gösterilir." Kesin yer grep sonucuna göre yazılır.
  - **navigation:** "Ana Menü ana sayfada şerit olarak görünür." Footer ve Kategori menüsü okunmuyorsa: "Footer ve Kategori menüleri şu an mağaza tasarımında kullanılmıyor; mağazanın üst menüsü kategorilerden otomatik oluşur."
  - **branding:** okunmuyorsa "Bu renk ayarları şu an mağaza tasarımında kullanılmıyor. Logo ve iletişim bilgileri 'Mağaza bilgileri' sayfasındadır." Form yerinde kalır (veri silinmez).
- Grep sonucu ön bulgudan farklıysa not grep'e göre yazılır ve farklılık raporlanır.

**Faz 4 kalanları:**
- `today-tasks.ts`: `shipping` satırının `href`'i `B/orders` olur ve testi güncellenir. Sayım tanımı değişmez.
- `edit-store-form.tsx`: başarıda formun altında "✓ Kaydedildi." gösterilir. Mevcut `useActionState` durumu kullanılır, işlem değişmez.
- `variants-tab.tsx` ve `addons-tab.tsx`: "store_editor+ ekleyip düzenleyebilir; kalıcı silme store_admin+'e ayrılmış." cümlesi kaldırılır. Başka değişiklik yapılmaz.

- [ ] **Step 1:** Değişiklikleri yap; grep tablosunu hazırla.
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build`, `npm run check:isolation` → temiz.
- [ ] **Step 3:** Commit — `[panel] Admin Faz 5: vitrin ve ayar sayfaları Türkçe başlık, kullanım notları; Faz 4 kalanları`.

---

### Task 4: Push, rapor, yayın

- [ ] **Step 1:** Rapor:
  - `git diff --stat main..HEAD`, sahiplik, `check:isolation`.
  - Task 2'nin dönüş adresi tablosu.
  - Task 3'ün grep tablosu (hangi vitrin ayarı nerede okunuyor).
- [ ] **Step 2:** `panel-admin-faz5` push edilir, önizleme bağlantısı rapora eklenir. Main'e alınmaz.
- [ ] **Step 3:** Kullanıcının **"panele yayınla"** onayıyla main'e ileri sarılır. Yayın raporu: panel + mağaza SHA, Petra `70abaab`, `check:live`, son 1 saat runtime.
- [ ] **Step 4:** Cowork canlıda yalnız okuyarak doğrular; hiçbir kaydet düğmesine basılmaz:
  - Merkez satırları ve durumları Task 1'deki "bugünkü Taktikalp durumu" testiyle aynı mı.
  - Merkez HTML'inde `TR` ile başlayan IBAN, token ya da API anahtarı yok mu.
  - Her alt sayfa 200 dönüyor mu.
  - Eski `?eposta=kaydedildi` adresi bilgi kutusuyla karşılanıyor mu.
  - Menüde Ayarlar'ın alt öğesi yok mu; Mağaza vitrini dört alt öğeli mi.
