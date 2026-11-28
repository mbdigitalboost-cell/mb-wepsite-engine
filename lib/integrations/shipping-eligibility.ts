/**
 * Kargo sağlayıcısına (Basit Kargo) gönderilebilirlik — saf kural.
 *
 * TEST SİPARİŞİ KARGO SAĞLAYICISINA GÖNDERİLMEZ. `orders.is_test = true`
 * olan sipariş için sağlayıcıda kayıt açılmaz ve barkod üretilmez; aksi
 * hâlde bir test siparişini onaylamak gerçek bir kargo kaydı (ve ücret)
 * doğururdu. Kural bütün gönderim yollarında aynıdır:
 *  - onaylanınca otomatik gönderim,
 *  - elle "Basit Kargo'ya Gönder" / "Tekrar Gönder",
 *  - "Kargoya Hazırla" (oluşturma + barkod ya da yalnız barkod).
 *
 * Atlanan test siparişi sessizce yutulmaz: çağıran onu "atlandı" sayısına
 * katar ve sipariş detayında gönderilmeme nedeni yazılır. Gerçek
 * siparişlerin davranışı değişmez.
 *
 * `is_test` değeri bilinmeyen (undefined/null) satır test SAYILMAZ: kolon
 * `not null default false`'tur; bu yalnız eksik seçilmiş bir sorguda olur
 * ve o durumda gerçek siparişin kargosunu durdurmak daha zararlıdır.
 */
export const TEST_ORDER_SHIPPING_NOTE = "Test siparişi — Basit Kargo'ya gönderilmez.";

export function isTestOrder(order: { is_test?: boolean | null }): boolean {
  return order.is_test === true;
}

/** Sipariş listesini gönderilecekler ve atlanan test siparişleri olarak ayırır (sıra korunur). */
export function splitShippableOrders<T extends { is_test?: boolean | null }>(orders: readonly T[]): { shippable: T[]; skippedTest: T[] } {
  const shippable: T[] = [];
  const skippedTest: T[] = [];
  for (const order of orders) (isTestOrder(order) ? skippedTest : shippable).push(order);
  return { shippable, skippedTest };
}
