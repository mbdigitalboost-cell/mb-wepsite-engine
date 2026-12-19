import { notFound } from "next/navigation";

/**
 * [kibrisfile] Segmentin catch-all'ı. Eşleşmeyen her yol (ve proxy'nin izinsiz
 * yollar için yaptığı `/sites/kibrisfile/__404` rewrite'ı) bu segmentin
 * not-found.tsx'ine düşer; HTTP durumu gerçekten 404 olur.
 */
export default function UnknownKibrisFilePath(): never {
  notFound();
}
