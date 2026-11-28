/**
 * Admin Yenileme Faz 3 — ÜRÜNLER LİSTESİNİN MODELİ (saf): sekmeler ve adres üretimi.
 *
 * Sekmeler bugünkü URL parametrelerine eşlenir; eski adresler (`active`,
 * `stock`, `q`, `categoryId`, `brandId`, `sort`, `page`) aynen çalışır. Yeni
 * parametre yalnız `issues=1` (eksik bilgili). Tek seferlik banner
 * parametreleri (bulkDeleted, bulkSkipped, taslakTemizlendi) hiçbir bağlantıya
 * taşınmaz.
 *
 * `stock=in` ("Stokta") için sekme yoktur; adresle gelirse filtre uygulanır
 * ve sayfalama/filtre formu onu korur, etkin sekme "Tümü" görünür.
 */
export type ProductsTabKey = "all" | "active" | "inactive" | "low" | "out" | "incomplete";

export const PRODUCTS_TABS: readonly { key: ProductsTabKey; label: string; counted: boolean }[] = [
  { key: "all", label: "Tümü", counted: false },
  { key: "active", label: "Yayında", counted: false },
  { key: "inactive", label: "Taslak / pasif", counted: false },
  { key: "low", label: "Stokta azalan", counted: true },
  { key: "out", label: "Tükendi", counted: true },
  { key: "incomplete", label: "Eksik bilgili", counted: true },
];

type Params = Record<string, string | undefined>;

/** Sekmenin kendi parametreleri. */
const TAB_PARAMS: Record<ProductsTabKey, { active?: string; stock?: string; issues?: string }> = {
  all: {},
  active: { active: "true" },
  inactive: { active: "false" },
  low: { stock: "low" },
  out: { stock: "out" },
  incomplete: { issues: "1" },
};

/** Etkin sekme: önce `issues=1`, sonra `stock` (low/out), sonra `active`. */
export function activeProductsTab(sp: Params): ProductsTabKey {
  if (sp.issues === "1") return "incomplete";
  if (sp.stock === "low") return "low";
  if (sp.stock === "out") return "out";
  if (sp.active === "true") return "active";
  if (sp.active === "false") return "inactive";
  return "all";
}

function build(basePath: string, values: Params): string {
  const params = new URLSearchParams();
  for (const key of ["q", "categoryId", "brandId", "active", "stock", "issues", "sort"] as const) {
    const value = values[key]?.trim();
    if (value) params.set(key, value);
  }
  if (values.page && values.page !== "1") params.set("page", values.page);
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/**
 * Sekme bağlantısı: arama, kategori, marka ve sıralama korunur; sekme
 * parametreleri (active, stock, issues) sekmeninkiyle DEĞİŞİR; sayfa ve
 * banner parametreleri atılır.
 */
export function productsTabHref(basePath: string, sp: Params, tab: ProductsTabKey): string {
  return build(basePath, { q: sp.q, categoryId: sp.categoryId, brandId: sp.brandId, sort: sp.sort, ...TAB_PARAMS[tab] });
}

/** Aynı filtrelerle başka bir sayfa (sayfalama). Banner parametreleri taşınmaz. */
export function productsPageHref(basePath: string, sp: Params, page: number): string {
  return build(basePath, { q: sp.q, categoryId: sp.categoryId, brandId: sp.brandId, active: sp.active, stock: sp.stock, issues: sp.issues, sort: sp.sort, page: String(page) });
}
