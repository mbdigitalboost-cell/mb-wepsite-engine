import "server-only";

import { gizliCodeOk } from "./db";
import { isUnlocked, normalizeCode, tokenIfCodeValid } from "./gizli-portfoy";

/* [belmonta] Gizli portföy erişimi: kod ya Vercel env'inde (eski yol) ya da panelden yönetilen
   veritabanı ayarında (yeni yol) durur. Panelden kod yenilenince eski çerezler kendiliğinden geçersiz olur:
   veritabanı çerezi her istekte güncel kodla yeniden doğrulanır. */

const DB_PREFIX = "d.";

/** Girilen kod doğruysa çerez değerini, değilse null döndürür. Önce env, sonra veritabanı. */
export async function cookieValueForCode(input: string): Promise<string | null> {
  const envToken = tokenIfCodeValid(input);
  if (envToken) return envToken;
  const code = normalizeCode(input);
  if (code.length >= 6 && (await gizliCodeOk(code))) return DB_PREFIX + code;
  return null;
}

export interface GizliAccess {
  ok: boolean;
  /** Yalnız veritabanı yoluyla girildiyse dolu: ilanları/fotoğrafları okumak için kullanılır. */
  dbCode?: string;
}

export async function gizliAccess(cookieValue: string | undefined): Promise<GizliAccess> {
  if (!cookieValue) return { ok: false };
  if (cookieValue.startsWith(DB_PREFIX)) {
    const code = cookieValue.slice(DB_PREFIX.length);
    return (await gizliCodeOk(code)) ? { ok: true, dbCode: code } : { ok: false };
  }
  return { ok: isUnlocked(cookieValue) };
}
