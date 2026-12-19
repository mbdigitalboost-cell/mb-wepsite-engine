/* [kibrisfile] Referanslar ve iş fotoğrafları.
   Kural: kurum adı/logosu yalnız müşterinin İZİN VERDİĞİ referanslar için yazılır
   (bilgi formu Bölüm 10). Fotoğraflar public/sites/kibrisfile/isler/ altına konur ve
   GALLERY'ye eklenir; liste boşken galeri bölümü yalnız Instagram bağlantısını gösterir. */

export interface Reference {
  name: string;
  /** Kısa iş tanımı (ör. "Şantiye merdiven boşlukları"). */
  work: string;
}

/** Müşterinin anlattığı referans (2026-12-19). İzin teyidi bilgi formunda soruluyor. */
export const REFERENCES: readonly Reference[] = [
  { name: "Kardeş İnşaat", work: "Şantiye ve merdiven boşluğu güvenlik fileleri" },
];

/** Kurum türü referansları (ad vermeden). */
export const SECTORS: readonly string[] = ["İnşaat firmaları", "Devlet daireleri", "Hastaneler", "Apartman yönetimleri"];

export interface GalleryItem {
  src: string;
  alt: string;
  /** Hizmet slug'ı (services.ts). */
  service: string;
  place?: string;
  width: number;
  height: number;
}

export const GALLERY: readonly GalleryItem[] = [];
