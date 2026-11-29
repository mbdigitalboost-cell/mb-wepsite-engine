/**
 * Müşteriler ve Pazarlama sayfalarının ortak banner metinleri
 * (`?success=` / `?error=` anahtarları -> Türkçe metin). Düz sabitler.
 */

export const SUCCESS_MESSAGES: Record<string, string> = {
  "discount-created": "İndirim tanımlandı.",
  "discount-deactivated": "İndirim devre dışı bırakıldı.",
  "email-sent": "E-posta gönderildi.",
  "whatsapp-sent": "WhatsApp mesajı gönderildi.",
};

export const ERROR_MESSAGES: Record<string, string> = {
  form: "Form eksik veya geçersiz.",
  "guest-auto": "Misafir bir abone için sadece \"kod\" tipi indirim tanımlanabilir (otomatik indirim, sadece kayıtlı hesaplar için).",
  "code-taken": "Bu kod bu mağazada zaten kullanılıyor, farklı bir kod deneyin.",
  "create-failed": "İndirim oluşturulamadı.",
  "deactivate-failed": "İndirim devre dışı bırakılamadı.",
  "email-not-sent": "E-posta gönderilemedi (sağlayıcı yapılandırılmamış olabilir).",
  recipient: "Alıcı bu mağazanın abonesi ya da sipariş vereni değil; mesaj gönderilmedi.",
  "no-consent": "Bu kişinin ticari ileti izni yok; kampanya mesajı gönderilmedi. Yalnız sipariş/hizmet bilgisi gönderecekseniz \"ticari ileti değildir\" kutusunu işaretleyin.",
  "whatsapp-not-sent": "WhatsApp mesajı gönderilemedi (sağlayıcı yapılandırılmamış olabilir).",
};
