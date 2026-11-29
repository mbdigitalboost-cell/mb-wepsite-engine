/**
 * Saglamlik 3 — CANLI TARAMANIN HTTP DURUM KURALLARI (saf mantık; ağ yok).
 * scripts/check-live-leaks.mjs robots, sitemap, sitemap sayfaları ve bir 404
 * sayfasını indirip buraya verir.
 *
 * Mağaza / kurumsal site:
 *  - robots.txt ve sitemap.xml 200 olmalı, sitemap en az bir sayfa içermeli;
 *  - sitemap'teki her sayfa 200 ve yönlendirmesiz olmalı (sitemap güncel adresi
 *    listelemeli);
 *  - var olmayan bir adres 404 dönmeli (200 dönerse "yumuşak 404").
 * Panel: gerçek sitemap'i yoktur; robots/sitemap/404 girişe yönlenebilir.
 *  Tek kural: kök sayfa sonunda 200 olmalı (girişe yönlenmesi normaldir).
 *
 * İndirilemeyen SAYFA (status 0) script'te zaten "erişim" bulgusudur; burada
 * tekrar sayılmaz. robots/sitemap için status 0 başka bir bulgu üretmediğinden
 * burada sayılır. Başka host'a yönlenme script'te "adres" bulgusudur.
 */

export interface FetchedPage {
  /** Gerçekte indirilen adres (--origin kipinde yeniden yazılmış adres). */
  url: string;
  /** 0: indirilemedi. */
  status: number;
  /** Yönlendirmeler izlendikten sonraki son adres. */
  finalUrl: string;
}

export interface StatusFinding {
  kind: "durum";
  url: string;
  detail: string;
}

export interface StatusInput {
  site: { key: string; kind: "store" | "corporate" | "panel" | "saas"; canonicalOrigin: string };
  robots: FetchedPage;
  sitemap: FetchedPage;
  sitemapPageCount: number;
  /** Sitemap sayfaları (panelde yalnız kök). */
  pages: FetchedPage[];
  /** Var olmayan bir adres. */
  notFound: FetchedPage;
}

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** Yol + sorgu; sondaki "/" farkı yok sayılır. */
function pathAndQuery(url: URL): string {
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  return `${path}${url.search}`;
}

/** Aynı host içinde başka yol/sorguya yönlendi mi? (başka host: false) */
function redirectedWithinHost(page: FetchedPage): boolean {
  const requested = parse(page.url);
  const final = parse(page.finalUrl);
  if (!requested || !final || requested.host !== final.host) return false;
  return pathAndQuery(requested) !== pathAndQuery(final);
}

export function statusFindings(input: StatusInput): StatusFinding[] {
  const { site, robots, sitemap, sitemapPageCount, pages, notFound } = input;
  const findings: StatusFinding[] = [];
  const add = (url: string, detail: string) => findings.push({ kind: "durum", url, detail });

  if (site.kind === "panel" || site.kind === "saas") {
    // saas: sitemap'i yoktur (robots her şeyi kapatır); kök sayfa (giriş
    // ekranı) 200 olmalı. Panelden farkı: markalı 404'ü vardır ve denetlenir.
    for (const page of pages) {
      if (page.status !== 0 && page.status !== 200) add(page.url, `${site.kind} kök sayfası sonunda ${page.status} döndü (200 bekleniyor)`);
    }
    if (site.kind === "saas") {
      if (notFound.status === 200) {
        add(notFound.url, "yumuşak 404: var olmayan sayfa 200 döndü (404 bekleniyor)");
      } else if (notFound.status !== 0 && notFound.status !== 404) {
        add(notFound.url, `var olmayan sayfa ${notFound.status} döndü (404 bekleniyor)`);
      }
    }
    return findings;
  }

  if (robots.status !== 200) add(robots.url, `robots.txt ${robots.status === 0 ? "indirilemedi" : `${robots.status} döndü`} (200 bekleniyor)`);

  if (sitemap.status !== 200) {
    add(sitemap.url, `sitemap.xml ${sitemap.status === 0 ? "indirilemedi" : `${sitemap.status} döndü`} (200 bekleniyor)`);
  } else if (sitemapPageCount === 0) {
    add(sitemap.url, "sitemap.xml 200 ama 0 sayfa içeriyor");
  }

  for (const page of pages) {
    if (page.status === 0) continue;
    if (page.status !== 200) {
      add(page.url, `sitemap sayfası ${page.status} döndü (200 bekleniyor)`);
    } else if (redirectedWithinHost(page)) {
      add(page.url, `sitemap güncel adresi listelemiyor: sayfa şuraya yönleniyor: ${page.finalUrl}`);
    }
  }

  if (notFound.status === 200) {
    add(notFound.url, "yumuşak 404: var olmayan sayfa 200 döndü (404 bekleniyor)");
  } else if (notFound.status !== 0 && notFound.status !== 404) {
    add(notFound.url, `var olmayan sayfa ${notFound.status} döndü (404 bekleniyor)`);
  }

  return findings;
}
