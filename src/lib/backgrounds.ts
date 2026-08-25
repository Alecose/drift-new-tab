import {
  BACKGROUND_CATEGORIES,
  BACKGROUND_LIBRARY,
  type BackgroundCategory,
  type BackgroundPhoto,
} from "@/lib/background-library";

export { BACKGROUND_CATEGORIES, BACKGROUND_LIBRARY };
export type { BackgroundCategory, BackgroundPhoto };

/**
 * Library images live on Lovable's CDN under an absolute app path. Inside the
 * Manifest V3 extension the page origin is `chrome-extension://…`, where that
 * path does not exist, so we resolve it against the published site instead.
 */
const CDN_ORIGIN = "https://drift-new-tab.lovable.app";

export function assetUrl(path: string): string {
  if (!path.startsWith("/")) return path;
  if (typeof location !== "undefined" && location.protocol.startsWith("http")) return path;
  return CDN_ORIGIN + path;
}

export type ResolvedBackground = BackgroundPhoto & { url: string; thumbUrl: string };

export const PHOTOS: ResolvedBackground[] = BACKGROUND_LIBRARY.map((p) => ({
  ...p,
  url: assetUrl(p.path),
  thumbUrl: assetUrl(p.thumbPath),
}));

const BY_URL = new Map(PHOTOS.map((p) => [p.url, p]));
const BY_ID = new Map(PHOTOS.map((p) => [p.id, p]));

export const photosByCategory = (category: BackgroundCategory) =>
  PHOTOS.filter((p) => p.category === category);

export const photoById = (id: string) => BY_ID.get(id) ?? null;
export const photoByUrl = (url: string | null | undefined) =>
  (url ? BY_URL.get(url) : null) ?? null;

/** All full-resolution library URLs (kept for older call sites). */
export const BACKGROUNDS = PHOTOS.map((p) => p.url);

/** Thumbnail for a library URL; falls back to the URL itself for custom images. */
export const thumb = (url: string) => BY_URL.get(url)?.thumbUrl ?? url;

export const randomBackground = () => PHOTOS[Math.floor(Math.random() * PHOTOS.length)]!.url;

export const randomBackgroundIn = (category: BackgroundCategory) => {
  const list = photosByCategory(category);
  return list[Math.floor(Math.random() * list.length)]!.url;
};

/** Preloads one full-resolution image so switching backgrounds doesn't flash. */
export function preloadBackground(url: string) {
  if (typeof Image === "undefined") return;
  const img = new Image();
  img.decoding = "async";
  img.src = url;
}
