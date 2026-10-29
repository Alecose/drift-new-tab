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
  "workspaceLaunching",
];

/** Widget config keys that are safe and meaningful to transfer. */
const CONFIG_KEYS: (keyof WidgetConfig)[] = [
  "symbol",
  "coin",
  "url",
  "html",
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
    groups: (state.groups ?? []).map((g): ShortcutGroup => ({
      id: g.id,
      name: g.name,
      isWorkspace: g.isWorkspace === true,
    })),
    widgets: (state.widgets ?? []).map((w): Widget => ({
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
    })),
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
  const out = new Uint8Array([
    value >>> 24,
    (value >>> 16) & 255,
    (value >>> 8) & 255,
    value & 255,
  ]);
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
  { ok: true; payload: DashboardState; summary: TransferSummary } | { ok: false; error: string };

function summarize(payload: DashboardState, formatVersion: string): TransferSummary {
  const counts = new Map<WidgetType, number>();
  for (const w of payload.widgets) counts.set(w.type, (counts.get(w.type) ?? 0) + 1);
  return {
    formatVersion,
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
 * Turns already-parsed JSON into a sanitised payload. Shared by the current
 * codec and every legacy import path, so an old code can never inject fields
 * the allow-list doesn't know about.
 */
function finalize(parsed: unknown, formatVersion: string): DecodeResult {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "The code’s contents are not a Drift setup." };
  }
  const candidate = parsed as Partial<DashboardState>;
  const widgets = Array.isArray(candidate.widgets) ? candidate.widgets : null;
  const shortcuts = Array.isArray(candidate.shortcuts) ? candidate.shortcuts : null;
  const hasSettings = !!candidate.settings && typeof candidate.settings === "object";
  // Legacy exports sometimes carried only part of the setup — accept anything
  // that clearly is a Drift snapshot and fill the rest with empty defaults.
  if (!widgets && !shortcuts && !hasSettings) {
    return { ok: false, error: "The code is missing widgets or shortcuts — nothing was changed." };
  }

  const payload = buildTransferPayload({
    version: typeof candidate.version === "number" ? candidate.version : 1,
    settings: (candidate.settings ?? {}) as DashboardSettings,
    shortcuts: shortcuts ?? [],
    groups: Array.isArray(candidate.groups) ? candidate.groups : [],
    widgets: widgets ?? [],
  });
  payload.version = typeof candidate.version === "number" ? candidate.version : 1;

  return { ok: true, payload, summary: summarize(payload, formatVersion) };
}

function parseJson(json: string): unknown | null {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Reads a DRIFT1 body: 1 flag byte + deflate-raw or plain JSON. */
async function readBody(body: Uint8Array): Promise<{ json: string } | { error: string }> {
  const flag = body[0];
  const data = body.subarray(1);
  try {
    if (flag === 0x7a) {
      const inflated = await inflate(data);
      if (inflated) {
        const text = new TextDecoder().decode(inflated).trim();
        if (text.startsWith("{")) return { json: text };
      }
    } else if (flag === 0x70) {
      const text = new TextDecoder().decode(data).trim();
      if (text.startsWith("{")) return { json: text };
    }
  } catch {
    /* fall through to the legacy readings below */
  }

  // Legacy bodies had no flag byte: try the whole buffer as JSON or deflate.
  try {
    const plain = new TextDecoder().decode(body).trim();
    if (plain.startsWith("{")) return { json: plain };
    const inflated = await inflate(body);
    if (inflated) {
      const text = new TextDecoder().decode(inflated).trim();
      if (text.startsWith("{")) return { json: text };
    }
  } catch {
    /* fall through */
  }
  return { error: "Unknown code encoding — it may come from a newer Drift." };
}

/**
 * Validates a pasted code end to end. Returns a plain-language error instead of
 * throwing, so a bad paste can never disturb the live setup.
 *
 * Accepted on import (export always uses the current DRIFT1 format):
 *  - DRIFT1.<body>.<crc>   current format
 *  - DRIFT1.<body>         legacy, no checksum
 *  - <base64url(json)> or <base64url(deflate-raw(json))>  legacy, no prefix
 *  - raw JSON              earliest "copy your setup" format
 */
export async function decodeConfig(input: string): Promise<DecodeResult> {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: "Paste a Drift code first." };

  // Earliest format: the raw JSON snapshot from the original settings textarea.
  if (trimmed.startsWith("{")) {
    const parsed = parseJson(trimmed);
    if (!parsed) return { ok: false, error: "The code’s contents are not readable." };
    return finalize(parsed, "legacy JSON");
  }

  const text = trimmed.replace(/\s+/g, "");
  const parts = text.split(".");
  const isBase64Url = (value: string) => /^[A-Za-z0-9_-]+$/.test(value);

  if (parts[0]?.toUpperCase().startsWith("DRIFT")) {
    const [prefix, bodyText, checksum] = parts as [string, string?, string?];
    if (prefix.toUpperCase() !== CODEC_PREFIX) {
      return {
        ok: false,
        error: `Unsupported code version “${prefix}”. Update Drift and try again.`,
      };
    }
    if (!bodyText || parts.length > 3) {
      return { ok: false, error: "This doesn’t look like a Drift code (expected DRIFT1.…)." };
    }
    if (!isBase64Url(bodyText) || (checksum !== undefined && !isBase64Url(checksum))) {
      return { ok: false, error: "The code contains invalid characters — it may be truncated." };
    }

    let body: Uint8Array;
    try {
      body = fromBase64Url(bodyText);
    } catch {
      return { ok: false, error: "The code could not be decoded — it may be incomplete." };
    }
    if (body.length < 2) return { ok: false, error: "The code is too short to be valid." };
    // Checksum is only verified when present; legacy codes shipped without one.
    if (checksum !== undefined && crcToken(body) !== checksum) {
      return { ok: false, error: "Integrity check failed — the code is corrupted or was edited." };
    }

    const read = await readBody(body);
    if ("error" in read) return { ok: false, error: read.error };
    const parsed = parseJson(read.json);
    if (!parsed) return { ok: false, error: "The code’s contents are not readable." };
    return finalize(parsed, checksum === undefined ? "legacy DRIFT1" : CODEC_PREFIX);
  }

  // Legacy prefix-less codes: bare base64url of JSON or deflate-raw JSON.
  const bare = text.replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  if (isBase64Url(bare)) {
    let bytes: Uint8Array | null = null;
    try {
      bytes = fromBase64Url(bare);
    } catch {
      bytes = null;
    }
    if (bytes && bytes.length > 1) {
      const read = await readBody(bytes);
      if (!("error" in read)) {
        const parsed = parseJson(read.json);
        if (parsed) return finalize(parsed, "legacy code");
      }
    }
  }

  return { ok: false, error: "This doesn’t look like a Drift code (expected DRIFT1.…)." };
}
