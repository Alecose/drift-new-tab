export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function hostOf(url: string): string {
  try {
    return new URL(normalizeUrl(url)).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function faviconFor(url: string, size = 128): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostOf(url))}&sz=${size}`;
}

export function labelFor(url: string): string {
  const host = hostOf(url);
  const core = host.split(".")[0] ?? host;
  return core.charAt(0).toUpperCase() + core.slice(1);
}

/** Force an https:// URL. Returns "" when the input can't be a valid https website URL. */
export function normalizeHttpsUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    parsed.protocol = "https:";
    if (!parsed.hostname.includes(".") || /\s/.test(parsed.hostname)) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function isValidHttpsUrl(input: string): boolean {
  return normalizeHttpsUrl(input) !== "";
}

/**
 * True when the pasted text is an HTML/embed snippet rather than a URL.
 * Used by the Website widget so users can paste embed codes (YouTube, maps,
 * etc.). Quick Website shortcuts never accept HTML.
 */
export function looksLikeHtml(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  return /<[a-z!/][^>]*>/i.test(trimmed);
}
