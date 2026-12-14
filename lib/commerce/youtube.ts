/**
 * Ürün videosu — yalnız YouTube bağlantısı (video siteye yüklenmez).
 * Saf modül: panel doğrulaması, vitrin ve testler aynı kuralı kullanır.
 *
 * Kabul edilen biçimler (http/https, www. / m. / music. önekleri dahil):
 *   youtube.com/watch?v=<id>   youtu.be/<id>   youtube.com/shorts/<id>
 *   youtube.com/embed/<id>     youtube-nocookie.com/embed/<id>   youtube.com/live/<id>
 * <id> tam 11 karakterdir ([A-Za-z0-9_-]). Başka her şey reddedilir.
 */

export interface YouTubeVideo {
  id: string;
  /** /shorts/ bağlantısı: dikey (9:16) oynatılır. */
  isShort: boolean;
  /** Kayda yazılan temiz bağlantı. */
  url: string;
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"]);

export const INVALID_YOUTUBE_URL_MESSAGE = "Geçerli bir YouTube video bağlantısı girin";

function toUrl(raw: string): URL | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    return new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
}

export function parseYouTubeUrl(raw: string | null | undefined): YouTubeVideo | null {
  if (!raw) return null;
  const url = toUrl(raw);
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) return null;

  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);
  let id: string | null = null;
  let isShort = false;

  if (host === "youtu.be" || host === "www.youtu.be") {
    id = segments[0] ?? null;
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (segments[0] === "watch") id = url.searchParams.get("v");
    else if (segments[0] === "shorts") {
      id = segments[1] ?? null;
      isShort = true;
    } else if (segments[0] === "embed" || segments[0] === "live" || segments[0] === "v") id = segments[1] ?? null;
  }

  if (!id || !VIDEO_ID.test(id)) return null;
  return {
    id,
    isShort,
    url: isShort ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
  };
}

/** Küçük resim (i.ytimg.com) — yalnız <img> ile, oynatıcı yüklenmeden gösterilir. */
export function youtubeThumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/** Gömme adresi: çerezsiz alan adı; yalnız kullanıcı tıklayınca iframe'e verilir. */
export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
}
