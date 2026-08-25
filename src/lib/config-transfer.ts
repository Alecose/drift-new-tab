/**
 * Drift configuration transfer codec.
 *
 * Format (one copyable line):
 *   DRIFT1.<base64url(deflate-raw(json))>.<base64url(crc32)>
 *
 * The prefix carries the codec version so future formats (DRIFT2…) can be
 * detected and migrated without breaking existing codes. The trailing checksum
 * is an integrity check: a truncated or edited code fails before anything in
 * the current setup is touched.
 *
 * Only layout + appearance data is exported. No secrets, tokens, backend
 * information or unrelated browser data ever enters the payload — the export
 * is built from an explicit allow-list below.
 */
import {
  STATE_VERSION,
  WIDGET_META,
  type DashboardSettings,
  type DashboardState,
  type ShortcutGroup,
  type Widget,
  type WidgetConfig,
  type WidgetType,
} from "./dashboard-types";

export const CODEC_PREFIX = "DRIFT1";

/** Settings keys that are safe and meaningful to transfer. */
const SETTING_KEYS: (keyof DashboardSettings)[] = [
  "backgroundUrl",
  "rotateBackground",
  "tempUnit",
  "overlay",
  "widgetOpacity",
  "fontScale",
  "showClock",
  "showSearch",
  "showShortcuts",
  "searchEngine",
  "align",
  "snapToGrid",
  "gridSize",
  "theme",
];

/** Widget config keys that are safe and meaningful to transfer. */
const CONFIG_KEYS: (keyof WidgetConfig)[] = [
  "symbol",
  "coin",
  "url",
  "title",
  "text",
  "city",
  "latitude",
  "longitude",
  "timezone",
  "hour12",
  "showSeconds",
  "showDate",
  "clockScale",
  "align",
  "unit",
  "reactiveBackground",
  "strokes",
  "drawTool",
  "drawColor",
  "drawWidth",
];

function pick<T extends object, K extends keyof T>(source: T | undefined, keys: K[]): Partial<T> {
  const out: Partial<T> = {};
  if (!source || typeof source !== "object") return out;
  for (const key of keys) {
    const value = (source as T)[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/** Builds the allow-listed, secret-free snapshot that gets encoded. */
export function buildTransferPayload(state: DashboardState): DashboardState {
  return {
    version: STATE_VERSION,
    settings: pick(state.settings, SETTING_KEYS) as DashboardSettings,
    shortcuts: (state.shortcuts ?? []).map((s) => ({
      id: s.id,
      label: s.label,
      url: s.url,
      groupId: s.groupId ?? null,
    })),
    groups: (state.groups ?? []).map((g): ShortcutGroup => ({ id: g.id, name: g.name })),
    widgets: (state.widgets ?? []).map(
      (w): Widget => ({
        id: w.id,
        type: w.type,
        x: w.x,
        y: w.y,
        w: w.w,
        h: w.h,
        z: w.z ?? 1,
        glass: !!w.glass,
        theme: w.theme ?? null,
        config: pick(w.config, CONFIG_KEYS) as WidgetConfig,
      }),
    ),
  };
}

/* ---------------------------------- bytes --------------------------------- */

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const normalized = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** CRC32 — small, dependency-free integrity check, bundled locally. */
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function crcToken(bytes: Uint8Array): string {
  const value = crc32(bytes);
  const out = new Uint8Array([value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]);
  return toBase64Url(out);
}

async function streamThrough(bytes: Uint8Array, stream: ReadableWritablePair): Promise<Uint8Array> {
  const source = new Blob([bytes as BlobPart]).stream() as unknown as ReadableStream<Uint8Array>;
  const out = source.pipeThrough(stream as never) as ReadableStream<Uint8Array>;
  const buffer = await new Response(out as never).arrayBuffer();
  return new Uint8Array(buffer);
}

/** deflate-raw where available (Chrome/modern browsers), identity otherwise. */
async function compress(bytes: Uint8Array): Promise<{ data: Uint8Array; deflated: boolean }> {
  const CS = (globalThis as { CompressionStream?: new (f: string) => ReadableWritablePair })
    .CompressionStream;
  if (!CS) return { data: bytes, deflated: false };
  try {
    return { data: await streamThrough(bytes, new CS("deflate-raw")), deflated: true };
  } catch {
    return { data: bytes, deflated: false };
  }
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  const DS = (globalThis as { DecompressionStream?: new (f: string) => ReadableWritablePair })
    .DecompressionStream;
  if (!DS) return null;
  try {
    return await streamThrough(bytes, new DS("deflate-raw"));
  } catch {
    return null;
  }
}

/* --------------------------------- encoding -------------------------------- */

export async function encodeConfig(state: DashboardState): Promise<string> {
  const json = JSON.stringify(buildTransferPayload(state));
  const raw = new TextEncoder().encode(json);
  const { data, deflated } = await compress(raw);
  // "z" = deflate-raw body, "p" = plain body; keeps codes readable everywhere.
  const body = new Uint8Array(data.length + 1);
  body[0] = deflated ? 0x7a : 0x70;
  body.set(data, 1);
  return `${CODEC_PREFIX}.${toBase64Url(body)}.${crcToken(body)}`;
}

export interface TransferSummary {
  formatVersion: string;
  stateVersion: number;
  widgets: number;
  widgetBreakdown: { type: WidgetType; label: string; count: number }[];
  shortcuts: number;
  groups: number;
  hasCustomBackground: boolean;
  hasCustomTheme: boolean;
}

export type DecodeResult =
  | { ok: true; payload: DashboardState; summary: TransferSummary }
  | { ok: false; error: string };

function summarize(payload: DashboardState): TransferSummary {
  const counts = new Map<WidgetType, number>();
  for (const w of payload.widgets) counts.set(w.type, (counts.get(w.type) ?? 0) + 1);
  return {
    formatVersion: CODEC_PREFIX,
    stateVersion: typeof payload.version === "number" ? payload.version : 1,
    widgets: payload.widgets.length,
    widgetBreakdown: [...counts.entries()].map(([type, count]) => ({
      type,
      label: WIDGET_META[type]?.label ?? type,
      count,
    })),
    shortcuts: payload.shortcuts.length,
    groups: payload.groups.length,
    hasCustomBackground: !!payload.settings?.backgroundUrl,
    hasCustomTheme: !!payload.settings?.theme,
  };
}

/**
 * Validates a pasted code end to end. Returns a plain-language error instead of
 * throwing, so a bad paste can never disturb the live setup.
 */
export async function decodeConfig(input: string): Promise<DecodeResult> {
  const text = input.trim().replace(/\s+/g, "");
  if (!text) return { ok: false, error: "Paste a Drift code first." };

  const parts = text.split(".");
  if (parts.length !== 3) {
    return { ok: false, error: "This doesn’t look like a Drift code (expected DRIFT1.…)." };
  }
  const [prefix, bodyText, checksum] = parts as [string, string, string];
  if (prefix !== CODEC_PREFIX) {
    return prefix.startsWith("DRIFT")
      ? { ok: false, error: `Unsupported code version “${prefix}”. Update Drift and try again.` }
      : { ok: false, error: "This doesn’t look like a Drift code (expected DRIFT1.…)." };
  }
  if (!/^[A-Za-z0-9_-]+$/.test(bodyText) || !/^[A-Za-z0-9_-]+$/.test(checksum)) {
    return { ok: false, error: "The code contains invalid characters — it may be truncated." };
  }

  let body: Uint8Array;
  try {
    body = fromBase64Url(bodyText);
  } catch {
    return { ok: false, error: "The code could not be decoded — it may be incomplete." };
  }
  if (body.length < 2) return { ok: false, error: "The code is too short to be valid." };
  if (crcToken(body) !== checksum) {
    return { ok: false, error: "Integrity check failed — the code is corrupted or was edited." };
  }

  const flag = body[0];
  const data = body.subarray(1);
  let json: string;
  try {
    if (flag === 0x7a) {
      const inflated = await inflate(data);
      if (!inflated) {
        return { ok: false, error: "This browser can’t decompress the code." };
      }
      json = new TextDecoder().decode(inflated);
    } else if (flag === 0x70) {
      json = new TextDecoder().decode(data);
    } else {
      return { ok: false, error: "Unknown code encoding — it may come from a newer Drift." };
    }
  } catch {
    return { ok: false, error: "The code could not be decompressed." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: "The code’s contents are not readable." };
  }
  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "The code’s contents are not a Drift setup." };
  }
  const candidate = parsed as Partial<DashboardState>;
  if (!Array.isArray(candidate.widgets) || !Array.isArray(candidate.shortcuts)) {
    return { ok: false, error: "The code is missing widgets or shortcuts — nothing was changed." };
  }

  // Re-run the allow-list on the way in as well: an imported code can only ever
  // set known fields, never inject extra data.
  const payload = buildTransferPayload({
    version: typeof candidate.version === "number" ? candidate.version : 1,
    settings: (candidate.settings ?? {}) as DashboardSettings,
    shortcuts: candidate.shortcuts,
    groups: Array.isArray(candidate.groups) ? candidate.groups : [],
    widgets: candidate.widgets,
  });
  payload.version = typeof candidate.version === "number" ? candidate.version : 1;

  return { ok: true, payload, summary: summarize(payload) };
}
