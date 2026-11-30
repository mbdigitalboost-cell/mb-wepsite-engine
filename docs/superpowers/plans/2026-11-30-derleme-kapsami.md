# [shared] Derleme kapsamı — her site yalnız KENDİNİ etkileyen değişiklikte derlensin (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `main`'e yapılan bir push, bugün `main`'den yayınlanan **her** projeyi (panel, taktikalp46, karpanel) baştan derliyor. Değişiklik yalnız bir sitenin dosyalarına dokunuyorsa diğer projeler derlemeyi atlasın.

**Neden (Cowork ölçümü, 2026-11-30, Vercel MCP):** Son ~10 saatte `main`'e 14 push yapıldı. Her push şunları başlattı:
- 3 tam production derlemesi: karpanel, panel, taktikalp46;
- Petra'da 1 iptal kaydı.

Toplam 42 derleme ve 14 iptal. Karpanel üzerinde çalışılırken Taktikalp ve panel her seferinde boşuna derlendi. Hobby planında aynı anda tek derleme yapıldığı için işler sıraya giriyor (`QUEUED`); derleme dakikası, depolama ve kayıt sayısı da hızla doluyor.

**Neden basit "klasör değişti mi" kontrolü yetmez:** Repo tek, ortak motor (`lib/**`, `components/**` vb.) bütün siteleri etkiliyor. Yalnız `app/store/**`'a bakan bir kontrol, ortak dosyadaki bir düzeltmeyi mağazaya hiç götürmez ve canlı **sessizce eski** kalır. Doğru kaynak zaten var: `lib/sites/ownership.ts` her dosyanın sahibini (site ya da `shared`) biliyor.

**Architecture:** `lib/sites/build-scope.ts` içindeki `shouldBuild` bugün yalnız dal adına bakıyor; dal kuralları aynen kalır. Üstüne ikinci bir süzgeç eklenir: dal "derle" dediğinde, değişen dosyalara bakılır.
- **Değişen dosyalar:** `git diff --name-only $VERCEL_GIT_PREVIOUS_SHA $VERCEL_GIT_COMMIT_SHA`. Vercel `VERCEL_GIT_PREVIOUS_SHA`'yı yalnız Ignored Build Step tanımlıyken, bu proje ve dal için son **başarılı** yayının SHA'sı olarak verir. Atlanan push'lar da bir sonraki karşılaştırmaya dahil olur.
- **Saf karar** (test edilir): değişen dosyaların her biri için `ownerOf(path)` sorulur.
  - Dosya `shared` ya da bu sitenin dosyası ise ve "derlemeyi etkilemeyen" listesinde değilse → **derle**.
  - Bütün dosyalar başka sitelerin dosyası ya da "derlemeyi etkilemeyen" dosyalarsa → **atla**.
- **Derlemeyi etkilemeyen dosyalar** (kısa ve açık bir liste, testli): `docs/**`, kökteki ve `docs/` altındaki `*.md`, `tests/**`, `.github/**`, `.githooks/**`, `supabase/**`. Migration dosyaları uygulama derlemesine girmiyor.
- **Her belirsizlikte DERLE:**
  - `VERCEL_GIT_PREVIOUS_SHA` boş;
  - `git diff` hata veriyor (sığ klon, SHA yok; önce `git fetch --deepen` bir kez denenir);
  - dosya listesi boş;
  - SITE_KEY bilinmiyor.

  Yanlış "atla" canlıyı sessizce eski bırakır, yanlış "derle" yalnız birkaç dakikaya mal olur.

**Tech Stack:** Node 24 (betik bugün olduğu gibi `npm install`'dan önce, yalnız Node modülleri + saf TS ile çalışır), `node --test`.

## Global Constraints

- Dal: `main`'den **`shared-derleme-kapsami`**. Commit etiketi `[shared]`.
- **Vercel ayarlarına dokunulmaz.** Ignored Build Step komutu aynı kalır, çünkü betik zaten bağlı. Petra projesinin kendi betiği (`vercel-ignore-build-petra.sh`) değişmez.
- Petra dosyalarına dokunulmaz. Petra `petra-production`'dan derlemeye devam eder.
- Önizleme dalları (`<site>-*`, `faz-*`, `shared-*`) için bugünkü kural aynen kalır. Değişen dosya süzgeci **yalnız production dalında** (`main`) uygulanır; önizleme her zaman denenebilsin. İsterseniz sonra `shared-*`'a da genişletilir.
- Betik her kararında tek satır yazar: dal, önceki ve yeni SHA, kaç dosya, karar ve gerekçe. Vercel derleme günlüğünde neden atlandığı okunabilsin.

## Review Focus

1. **Sessiz eski canlı riski.** Ortak bir dosya (ör. `lib/commerce/**`, `components/ui/**`, `app/layout.tsx`) değişince bütün `main` projeleri derlenmeli. Testte en az 5 gerçek ortak dosya yolu.
2. **Belirsizlikte derle.** Boş önceki SHA, `git diff` hatası, boş liste, bilinmeyen site: hepsi "derle" (test).
3. **Karpanel'e özel değişiklik.** Yalnız `app/sites/karpanel/**` (ya da registry'nin karpanel'e verdiği yollar) değişince panel ve taktikalp46 atlar, karpanel derler (test).
4. **Panel değişikliği.** Yalnız `app/dashboard/**` değişince yalnız panel derler. Ownership haritası panel dosyalarını gerçekten `panel`'e veriyor mu, kontrol et. Vermiyorsa (`shared` görünüyorsa) bu adımda haritayı **değiştirme**, raporda yaz; panel dosyası `shared` sayılırsa her şey derlenir, bu güvenli taraftır.

---

### Task 1: Saf karar + test

**Files:** Modify `lib/sites/build-scope.ts`; Test `tests/build-scope.test.ts` (varsa genişlet).

```ts
export const NON_BUILD_PATTERNS: readonly string[]; // docs/**, *.md (kök + docs), tests/**, .github/**, .githooks/**, supabase/**
export function changedFilesAffectSite(input: {
  siteKey: string;
  files: readonly string[] | null;   // null = bilinmiyor
}): BuildDecision;                   // { build, reason }
```

- [ ] **Step 1:** Testler (önce):
  - karpanel-only → panel ATLA, taktikalp46 ATLA, karpanel DERLE;
  - store-only (`app/store/**`) → panel ATLA, taktikalp46 DERLE, karpanel ATLA;
  - ortak dosya → hepsi DERLE;
  - yalnız `docs/x.md` + `tests/y.test.ts` → hepsi ATLA;
  - `null` / `[]` → DERLE;
  - karışık (karpanel + ortak) → hepsi DERLE.
- [ ] **Step 2:** Uygula (`ownerOf` mevcut fonksiyonla, kopya mantık yok). Testler geçsin.

### Task 2: Betiğe bağlama

**Files:** Modify `scripts/vercel-should-build.mjs`.

- [ ] **Step 1:** `shouldBuild` "derle" dedi ve `ref === site.deployBranch === "main"` ise değişen dosyaları al:
  - `VERCEL_GIT_PREVIOUS_SHA` boşsa → `null`.
  - `git diff --name-only PREV HEAD` (`child_process.execFileSync`, kabuk yok). Hata verirse `git fetch --deepen=50` bir kez dene, sonra tekrar; yine olmazsa `null`.
  - `changedFilesAffectSite` kararını uygula.
- [ ] **Step 2:** Günlük satırı (Global Constraints). Çıkış sözleşmesi aynı: 0 atla, 1 derle.
- [ ] **Step 3:** Yerelde üç senaryoyu ortam değişkenleriyle elle çalıştır (`SITE_KEY`, `VERCEL_GIT_COMMIT_REF=main`, `VERCEL_GIT_PREVIOUS_SHA=<gerçek eski commit>`). Çıktıları rapora koy.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run build`, `npm run check:isolation`. Commit: `[shared] Derleme kapsami: main'de yalniz etkilenen site derlenir (ownership haritasina gore)`.

### Task 3: Push, yayın, gerçek kanıt

- [ ] **Step 1:** Push → rapor (`git diff --stat`, Task 2 Step 3 çıktıları).
- [ ] **Step 2:** Kullanıcı onayı. Bu değişiklik ortak dosya olduğu için `main`'e alınınca üç proje de derlenir; beklenen budur.
- [ ] **Step 3:** **Gerçek kanıt:** Sonraki ilk yalnız-karpanel push'unda (ya da yalnız `docs/` değişen bir push'ta) Vercel'de panel ve taktikalp46 kaydı "Ignored Build Step ile atlandı" görünmeli. Derleme günlüğünde betiğin gerekçe satırı olmalı. Cowork Vercel MCP ile doğrular.
- [ ] **Step 4:** `check-live` iş akışı atlanan projelerde çalışmaz. Atlanan proje için `deployment_status` gelmez; beklenen davranış.
