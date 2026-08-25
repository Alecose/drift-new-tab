// Drift's colour system.
//
// Everything visual on the dashboard reads a small set of CSS custom
// properties (--on-media*, --glass-*, --accent-media, --media-tint). This module
// turns a plain, serialisable token object into those variables, so the global
// theme and per-widget overrides share exactly one code path.

export interface ThemeTokens {
  /** overlay tint painted over the background photo */
  tint: string;
  /** widget surface colour */
  surface: string;
  /** primary text colour on top of the background/surface */
  text: string;
  /** highlight colour: rings, guides, focus states */
  accent: string;
  /** widget border colour */
  border: string;
  /** 0..0.95 — surface fill strength */
  surfaceOpacity: number;
  /** 0..1 — border strength */
  borderOpacity: number;
  /** 0..40 px backdrop blur */
  blur: number;
}

export type ThemeOverride = Partial<ThemeTokens>;

export const DEFAULT_THEME: ThemeTokens = {
  tint: "#1b1f2a",
  surface: "#ffffff",
  text: "#ffffff",
  accent: "#ffffff",
  border: "#ffffff",
  surfaceOpacity: 0.12,
  borderOpacity: 0.18,
  blur: 18,
};

export interface ThemePreset {
  id: string;
  name: string;
  tokens: ThemeTokens;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: "aurora", name: "Aurora", tokens: DEFAULT_THEME },
  {
    id: "midnight",
    name: "Midnight",
    tokens: {
      tint: "#0b1020",
      surface: "#0e1526",
      text: "#e8ecff",
      accent: "#7aa2ff",
      border: "#7aa2ff",
      surfaceOpacity: 0.42,
      borderOpacity: 0.24,
      blur: 24,
    },
  },
  {
    id: "sand",
    name: "Sand",
    tokens: {
      tint: "#3b2a1c",
      surface: "#f6e7d2",
      text: "#fff7ec",
      accent: "#f2b25c",
      border: "#f6e7d2",
      surfaceOpacity: 0.16,
      borderOpacity: 0.26,
      blur: 16,
    },
  },
  {
    id: "paper",
    name: "Paper",
    tokens: {
      tint: "#f4f4f2",
      surface: "#ffffff",
      text: "#16181d",
      accent: "#16181d",
      border: "#16181d",
      surfaceOpacity: 0.72,
      borderOpacity: 0.12,
      blur: 12,
    },
  },
  {
    id: "neon",
    name: "Neon",
    tokens: {
      tint: "#100a1e",
      surface: "#1a0f33",
      text: "#f2eaff",
      accent: "#c084fc",
      border: "#c084fc",
      surfaceOpacity: 0.34,
      borderOpacity: 0.4,
      blur: 26,
    },
  },
  {
    id: "forest",
    name: "Forest",
    tokens: {
      tint: "#0d1a14",
      surface: "#0f2419",
      text: "#eaf6ee",
      accent: "#6ee7a8",
      border: "#6ee7a8",
      surfaceOpacity: 0.36,
      borderOpacity: 0.22,
      blur: 20,
    },
  },
];

/* ---------------------------------------------------------------- colour math */

const clamp = (v: number, min: number, max: number) =>
  Number.isFinite(v) ? Math.min(Math.max(v, min), max) : min;

/** Accepts `#abc`, `#aabbcc` (with or without `#`). Returns null when invalid. */
export function parseHex(input: string): { r: number; g: number; b: number } | null {
  const raw = (input ?? "").trim().replace(/^#/, "");
  const hex =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

/** Normalises any accepted input to `#rrggbb`, or returns the fallback. */
export function normalizeHex(input: string, fallback = "#ffffff"): string {
  const rgb = parseHex(input);
  if (!rgb) return fallback;
  const to = (n: number) => n.toString(16).padStart(2, "0");
  return `#${to(rgb.r)}${to(rgb.g)}${to(rgb.b)}`;
}

export function rgba(hex: string, alpha: number): string {
  const rgb = parseHex(hex) ?? { r: 255, g: 255, b: 255 };
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp(alpha, 0, 1)})`;
}

function luminance(hex: string): number {
  const rgb = parseHex(hex) ?? { r: 255, g: 255, b: 255 };
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(rgb.r) + 0.7152 * ch(rgb.g) + 0.0722 * ch(rgb.b);
}

/** WCAG contrast ratio between two hex colours (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Blends `fg` over `bg` at `alpha`, returning a hex colour. */
export function blendHex(fg: string, bg: string, alpha: number): string {
  const f = parseHex(fg) ?? { r: 255, g: 255, b: 255 };
  const b = parseHex(bg) ?? { r: 0, g: 0, b: 0 };
  const a = clamp(alpha, 0, 1);
  const mix = (x: number, y: number) => Math.round(x * a + y * (1 - a));
  const to = (n: number) => n.toString(16).padStart(2, "0");
  return `#${to(mix(f.r, b.r))}${to(mix(f.g, b.g))}${to(mix(f.b, b.b))}`;
}

/** `#ffffff` or `#111318`, whichever reads better on `bg`. */
export function readableTextOn(bg: string): string {
  return contrastRatio("#ffffff", bg) >= contrastRatio("#111318", bg) ? "#ffffff" : "#111318";
}

/* ------------------------------------------------------------------- tokens */

/** Clamps every numeric field and normalises every colour field. */
export function sanitizeTheme(input: Partial<ThemeTokens> | null | undefined): ThemeTokens {
  const t = { ...DEFAULT_THEME, ...(input ?? {}) };
  return {
    tint: normalizeHex(t.tint, DEFAULT_THEME.tint),
    surface: normalizeHex(t.surface, DEFAULT_THEME.surface),
    text: normalizeHex(t.text, DEFAULT_THEME.text),
    accent: normalizeHex(t.accent, DEFAULT_THEME.accent),
    border: normalizeHex(t.border, DEFAULT_THEME.border),
    // 0.95 max keeps a hint of the photo visible; blur/border stay in sane ranges
    surfaceOpacity: clamp(t.surfaceOpacity, 0, 0.95),
    borderOpacity: clamp(t.borderOpacity, 0, 1),
    blur: Math.round(clamp(t.blur, 0, 40)),
  };
}

/** Keeps only known keys of an override, sanitising the ones present. */
export function sanitizeOverride(
  input: Partial<ThemeTokens> | null | undefined,
): ThemeOverride | null {
  if (!input || typeof input !== "object") return null;
  const full = sanitizeTheme(input);
  const out: ThemeOverride = {};
  (Object.keys(DEFAULT_THEME) as (keyof ThemeTokens)[]).forEach((k) => {
    if (input[k] !== undefined) (out as Record<string, unknown>)[k] = full[k];
  });
  return Object.keys(out).length ? out : null;
}

export const mergeTheme = (base: ThemeTokens, override?: ThemeOverride | null): ThemeTokens =>
  sanitizeTheme({ ...base, ...(override ?? {}) });

/**
 * The single source of truth for CSS variables. Applied on the dashboard root
 * for the global theme, and again on any widget that overrides it.
 */
export function themeVars(theme: ThemeTokens): React.CSSProperties {
  const t = sanitizeTheme(theme);
  // The effective backdrop behind widget text: surface over the tinted photo.
  const backdrop = blendHex(t.surface, t.tint, Math.max(t.surfaceOpacity, 0.35));
  // Guard against unreadable text: fall back to the best contrast automatically.
  const text = contrastRatio(t.text, backdrop) < 1.9 ? readableTextOn(backdrop) : t.text;
  const shadow =
    luminance(text) > 0.5
      ? `0 1px 12px ${rgba("#0b0d12", 0.55)}`
      : `0 1px 10px ${rgba("#ffffff", 0.35)}`;

  return {
    "--on-media": text,
    "--on-media-muted": rgba(text, 0.74),
    "--on-media-subtle": rgba(text, 0.5),
    "--on-media-shadow": shadow,
    "--glass-bg": rgba(t.surface, t.surfaceOpacity),
    "--glass-border": rgba(t.border, t.borderOpacity),
    "--glass-blur": `${t.blur}px`,
    "--accent-media": t.accent,
    "--media-tint": t.tint,
  } as React.CSSProperties;
}

/** Human readable warnings shown in the colour editor. */
export function themeWarnings(theme: ThemeTokens): string[] {
  const t = sanitizeTheme(theme);
  const out: string[] = [];
  const backdrop = blendHex(t.surface, t.tint, Math.max(t.surfaceOpacity, 0.35));
  if (contrastRatio(t.text, backdrop) < 3)
    out.push("Text may be hard to read on this surface — try “Fix contrast”.");
  if (contrastRatio(t.accent, backdrop) < 1.6)
    out.push("The accent colour almost disappears against the surface.");
  if (t.borderOpacity < 0.04 && t.surfaceOpacity < 0.06)
    out.push("Widget edges are invisible: raise surface or border strength.");
  return out;
}

/** Snaps text (and accent when needed) to a readable value. */
export function fixContrast(theme: ThemeTokens): ThemeTokens {
  const t = sanitizeTheme(theme);
  const backdrop = blendHex(t.surface, t.tint, Math.max(t.surfaceOpacity, 0.35));
  const text = readableTextOn(backdrop);
  const accent = contrastRatio(t.accent, backdrop) < 1.6 ? text : t.accent;
  return { ...t, text, accent };
}
