/**
 * Özel desen seçici (migration 0081) — TEK kural kaynağı (saf modül: sunucu,
 * istemci ve testler aynı fonksiyonları kullanır).
 *
 * - Bir seçenek değeri `requires_pattern` ise o değer seçildiğinde müşteri
 *   mağazanın AKTİF desenlerinden birini seçmek zorundadır.
 * - Sunucu istemcinin gönderdiği desen ADINA güvenmez: yalnız kimliği alır,
 *   aynı mağazanın aktif listesinde arar ve adı oradan kopyalar.
 * - Seçilen değer desen istemiyorsa istemciden gelen desen yok sayılır
 *   (eski sepet ya da kurcalanmış istek siparişe gereksiz desen yazmasın).
 */

export interface StorePattern {
  id: string;
  name: string;
  imageUrl: string;
  thumbUrl: string | null;
}

export const PATTERN_REQUIRED_MESSAGE = "Desen seçin";
export const PATTERN_PRINT_NOTE = "Desen kılıfın yüzeyine süblimasyon baskı ile uygulanır.";

interface OptionValueLike {
  id: string;
  requiresPattern?: boolean;
}

interface OptionGroupLike {
  values: OptionValueLike[];
}

/** Seçili değerlerden (grup → değer kimliği) en az biri desen istiyor mu? */
export function selectionRequiresPattern(optionGroups: OptionGroupLike[], selectedValueIds: Iterable<string>): boolean {
  const selected = new Set(selectedValueIds);
  if (selected.size === 0) return false;
  return optionGroups.some((group) => group.values.some((value) => value.requiresPattern === true && selected.has(value.id)));
}

export type LinePatternResult =
  | { ok: true; pattern: { id: string; name: string } | null }
  | { ok: false; error: string };

/**
 * Bir sepet satırının desenini sunucuda çözer.
 * `storePatterns`: YALNIZ bu mağazanın AKTİF desenleri (çağıran store_id ile süzer).
 */
export function resolveLinePattern(input: {
  productName: string;
  requiresPattern: boolean;
  patternId: string | null | undefined;
  storePatterns: ReadonlyArray<{ id: string; name: string }>;
}): LinePatternResult {
  if (!input.requiresPattern) return { ok: true, pattern: null };
  if (!input.patternId) return { ok: false, error: `${input.productName}: lütfen bir desen seçin.` };
  const pattern = input.storePatterns.find((p) => p.id === input.patternId);
  if (!pattern) return { ok: false, error: `${input.productName}: seçtiğiniz desen artık mevcut değil, lütfen yeniden seçin.` };
  return { ok: true, pattern: { id: pattern.id, name: pattern.name } };
}

/** "Desen: Kamuflaj" — sepet, e-posta, sözleşme ve sipariş ekranlarında aynı biçim. */
export function patternLabel(patternName: string | null | undefined): string | null {
  const name = patternName?.trim();
  return name ? `Desen: ${name}` : null;
}
