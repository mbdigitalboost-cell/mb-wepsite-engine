import { loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { getShopifyStatus } from "@/lib/sites/karpanel/shopify";
import { getMetaStatus } from "@/lib/sites/karpanel/meta-ads";
import { getKargoStatus } from "@/lib/sites/karpanel/kargo";
import { ShopifyConnectForm, ShopifyResyncForm } from "./connect-forms";
import { CopyField, KargoEnableForm, MetaConnectForm } from "./meta-kargo-forms";

/**
 * [karpanel] Bağlantılar — Shopify (Faz 6).
 * Mağaza bağlanınca: eski siparişler içeri alınır + webhook kurulur, yeni
 * siparişler kendiliğinden düşer. Anahtarlar kaydedildikten sonra bir daha
 * GÖSTERİLMEZ (veritabanında müşteriye kapalı tabloda durur).
 */

export default async function KarpanelConnectionsPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;
  const [status, meta, kargo] = await Promise.all([
    getShopifyStatus(tenantId),
    getMetaStatus(tenantId),
    getKargoStatus(tenantId),
  ]);

  return (
    <div>
      <h1>Bağlantılar</h1>
      <p className="kp-lead">
        Shopify mağazanı bir kez bağla: eski siparişlerin içeri alınır, yenileri kendiliğinden düşer. Elle sipariş girme devri biter —
        sen sadece Teslim/İade durumlarını işaretlersin.
      </p>

      <div className="kp-kpis">
        <div className="kp-kpi"><div className="l">Shopify (siparişler)</div><div className={`v ${status.connected ? "kp-pos" : ""}`}>{status.connected ? "Bağlı" : "Bağlı değil"}</div></div>
        <div className="kp-kpi"><div className="l">Meta (reklam harcaması)</div><div className={`v ${meta.connected ? "kp-pos" : ""}`}>{meta.connected ? "Bağlı" : "Bağlı değil"}</div></div>
        <div className="kp-kpi"><div className="l">Basit Kargo (teslim/iade)</div><div className={`v ${kargo.connected ? "kp-pos" : ""}`}>{kargo.connected ? "Bağlı" : "Bağlı değil"}</div></div>
      </div>

      {status.connected ? (
        <div className="kp-panelbox">
          <h2>Senkron</h2>
          <p style={{ color: "#5d6476", margin: "0 0 12px", fontSize: 14 }}>
            Yeni siparişler webhook ile anında düşer; istersen geçmişi tekrar tarat (en yeni ~1000 sipariş, olanlar atlanır).
          </p>
          <ShopifyResyncForm />
        </div>
      ) : null}

      <div className="kp-panelbox">
        <h2>{status.connected ? "Bağlantıyı güncelle" : "Shopify mağazanı bağla"}</h2>
        <div className="kp-note" style={{ marginBottom: 14 }}>
          <b>Anahtarlar nereden alınır?</b> Shopify yöneticisinde: <i>Settings → Apps and sales channels → Develop apps →
          Create an app</i> → Configuration&apos;da <b>read_orders</b> iznini ver (webhook için <b>write_orders</b> gerekmez ama
          bazı mağazalarda istenir) → Install app → <b>Admin API access token</b> (shpat_…) ve <b>API secret key</b> değerlerini
          buraya yapıştır. Değerler kaydedilince bir daha gösterilmez.
          {status.connected ? " Mağaza değişikliği ayda en çok 1 kezdir; aynı mağazada anahtar tazeleme serbesttir." : ""}
          {status.changeUsedThisMonth ? " Bu ayın mağaza değiştirme hakkı kullanıldı." : ""}
        </div>
        <ShopifyConnectForm shopDomain={status.shopDomain} />
      </div>

      <div className="kp-panelbox">
        <h2>Meta — reklam harcaması otomatik düşsün</h2>
        <p style={{ color: "#5d6476", margin: "0 0 12px", fontSize: 14 }}>
          {meta.connected ? (
            <>Bağlı hesap: <b>{meta.accountName || `act_${meta.adAccountId}`}</b>. Son günlerin harcaması her sabah otomatik çekilir
            (Reklam ekranındakiyle aynı yere, &quot;Meta&quot; kaynağıyla). Belirteç ~{meta.expiresHint ?? "60 gün"} civarı dolacak — bitmeden mail atarız.</>
          ) : (
            <>Meta Business ayarlarından 60 günlük bir erişim belirteci al (Business Settings → System/Kullanıcı belirteci, <b>ads_read</b> izni yeter)
            ve reklam hesabı kimliğinle birlikte kaydet. Harcaman her sabah otomatik işlenir — elle girme biter. Hesabında hiçbir şey değiştirmeyiz, yalnız okuruz.</>
          )}
        </p>
        <MetaConnectForm adAccountId={meta.adAccountId ? `act_${meta.adAccountId}` : null} />
      </div>

      <div className="kp-panelbox">
        <h2>Basit Kargo — Teslim/İade kendiliğinden işlensin</h2>
        <p style={{ color: "#5d6476", margin: "0 0 12px", fontSize: 14 }}>
          Kargolarını Basit Kargo&apos;dan basıyorsan buradaki adresi Basit Kargo panelinde <b>Ayarlar → Webhook</b>&apos;a yapıştır.
          Kargo teslim olduğunda sipariş otomatik <b>Teslim</b> (kapıda onayıyla birlikte), iade dönerse otomatik <b>İade</b> olur — kârın kendiliğinden kesinleşir.
          Eşleşme kargo barkodu ya da sipariş numarasıyla yapılır (Basit Kargo&apos;da sipariş no&apos;yu Shopify&apos;dakiyle aynı gir).
        </p>
        {kargo.webhookUrl ? (
          <>
            <CopyField value={kargo.webhookUrl} />
            <p className="kp-sub" style={{ marginTop: 8 }}>
              Bu adres sana özeldir, kimseyle paylaşma. Son olay: {kargo.lastEventAt ? kargo.lastEventAt.slice(0, 16).replace("T", " ") : "henüz yok"}.
            </p>
          </>
        ) : (
          <KargoEnableForm />
        )}
      </div>

      <div className="kp-panelbox">
        <h2>Bilinmesi gerekenler</h2>
        <ul style={{ margin: 0, paddingLeft: 18, color: "#3c3f46", fontSize: 14, lineHeight: 1.8 }}>
          <li>Ürün eşleşmesi SKU (yoksa ürün adı) ile yapılır — <a href="/panel/urunler" style={{ fontWeight: 600 }}>Ürünler</a>&apos;de SKU&apos;ların Shopify&apos;dakiyle aynı olsun ki maliyetler otomatik bağlansın. Eşleşmeyen kalem 0 maliyetle düşer.</li>
          <li>İptal ve iade Shopify&apos;dan otomatik işlenir; <b>Teslim</b>&apos;i sen işaretlersin (kapıda ödemede teslimi Shopify bilemez). Elle verdiğin Teslim&apos;i webhook geri almaz.</li>
          <li>Kargo ücreti Shopify&apos;daki kargo satırından gelir; komisyon/KÖ ücreti 0 düşer, gerekirse siparişten düzeltirsin.</li>
        </ul>
      </div>
    </div>
  );
}
