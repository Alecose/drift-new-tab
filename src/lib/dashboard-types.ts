import type { DrawStroke } from "./draw-utils";
import { DEFAULT_WORKSPACE_SETTINGS, type WorkspaceSettings } from "./workspace-settings";
import { DEFAULT_THEME, type ThemeOverride, type ThemeTokens } from "./theme";

export type WidgetType =
  | "stock"
  | "crypto"
  | "embed"
  | "rss"
  | "clock"
  | "weather"
  | "notes"
  | "draw";

export interface WidgetConfig {
  symbol?: string;
  coin?: string;
  url?: string;
  /** embed widget only: pasted HTML / embed code, rendered in a sandboxed frame */
  html?: string;
  title?: string;
  text?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
  /** clock: 12-hour clock with AM/PM instead of 24-hour */
  hour12?: boolean;
  showSeconds?: boolean;
  /** clock: show the weekday/date line */
  showDate?: boolean;
  /** clock: relative text size multiplier, 0.6..2.2 */
  clockScale?: number;
  /** clock/text alignment inside the widget */
  align?: "left" | "center" | "right";
  /** weather: this widget's own temperature unit */
  unit?: "celsius" | "fahrenheit";
  /** weather: let current conditions tint the page background */
  reactiveBackground?: boolean;
  /** draw: vector strokes in widget-local px */
  strokes?: DrawStroke[];
  drawTool?: "pen" | "eraser";
  drawColor?: string;
  drawWidth?: number;
}

export interface Widget {
  id: string;
  type: WidgetType;
  x: number;
  y: number;
  w: number;
  h: number;
  /** stacking order; higher renders above */
  z?: number;
  glass: boolean;
  /** per-widget colour overrides; null/absent means "follow the global theme" */
  theme?: ThemeOverride | null;
  config: WidgetConfig;
}

export interface Shortcut {
  id: string;
  label: string;
  url: string;
  groupId?: string | null;
}

export interface ShortcutGroup {
  id: string;
  name: string;
  isWorkspace: boolean;
}

export interface DashboardSettings {
  workspaceLaunching: WorkspaceSettings;
  backgroundUrl: string | null;
  rotateBackground: boolean; // pick a new nature photo on every visit
  /** legacy global unit; kept only to seed per-widget units on migration */
  tempUnit: "celsius" | "fahrenheit";
  overlay: number; // 0..1
  widgetOpacity: number; // 0.3..1
  fontScale: number; // 0.85..1.4
  showClock: boolean;
  showSearch: boolean;
  showShortcuts: boolean;
  searchEngine: "google" | "duckduckgo" | "bing";
  align: "top" | "center";
  snapToGrid: boolean;
  gridSize: number; // px
  /** global colour theme; widgets may override individual tokens */
  theme: ThemeTokens;
}

export interface DashboardState {
  /** persisted format version; see STATE_VERSION */
  version?: number;
  settings: DashboardSettings;
  shortcuts: Shortcut[];
  groups: ShortcutGroup[];
  widgets: Widget[];
}

export const WIDGET_META: Record<
  WidgetType,
  { label: string; description: string; w: number; h: number }
> = {
  stock: { label: "Stock ticker", description: "Live price and daily change", w: 190, h: 96 },
  crypto: { label: "Crypto ticker", description: "Coin price and 24h change", w: 190, h: 96 },
  embed: { label: "Website", description: "Embed a page or keep a shortcut", w: 420, h: 300 },
  rss: { label: "News feed", description: "Headlines from any RSS feed", w: 340, h: 240 },
  clock: { label: "Clock", description: "Time and date", w: 260, h: 130 },
  weather: { label: "Weather", description: "Current conditions", w: 230, h: 130 },
  notes: { label: "Notes", description: "A quick scratchpad", w: 280, h: 190 },
  draw: { label: "Draw", description: "Sketch freely with pen and eraser", w: 360, h: 260 },
};

export const uid = () => {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

export const defaultState = (): DashboardState => ({
  settings: {
    workspaceLaunching: { ...DEFAULT_WORKSPACE_SETTINGS },
    backgroundUrl: null,
    rotateBackground: true,
    tempUnit: "celsius",
    overlay: 0.18,
    widgetOpacity: 1,
    fontScale: 1,
    showClock: true,
    showSearch: true,
    showShortcuts: true,
    searchEngine: "google",
    align: "top",
    snapToGrid: true,
    gridSize: 16,
    theme: { ...DEFAULT_THEME },
  },
  shortcuts: [
    { id: uid(), label: "YouTube", url: "https://youtube.com" },
    { id: uid(), label: "Gmail", url: "https://mail.google.com" },
    { id: uid(), label: "GitHub", url: "https://github.com" },
    { id: uid(), label: "Reddit", url: "https://reddit.com" },
    { id: uid(), label: "X", url: "https://x.com" },
    { id: uid(), label: "Wikipedia", url: "https://wikipedia.org" },
  ],
  groups: [],
  widgets: [
    {
      id: uid(),
      type: "stock",
      x: 0.24,
      y: 0.56,
      w: 190,
      h: 96,
      z: 1,
      glass: false,
      config: { symbol: "AAPL" },
    },
    {
      id: uid(),
      type: "stock",
      x: 0.42,
      y: 0.56,
      w: 190,
      h: 96,
      z: 2,
      glass: false,
      config: { symbol: "NVDA" },
    },
    {
      id: uid(),
      type: "crypto",
      x: 0.6,
      y: 0.56,
      w: 190,
      h: 96,
      z: 3,
      glass: false,
      config: { coin: "bitcoin" },
    },
    {
      id: uid(),
      type: "weather",
      x: 0.05,
      y: 0.14,
      w: 230,
      h: 130,
      z: 4,
      glass: false,
      config: {
        city: "San Francisco",
        latitude: 37.7749,
        longitude: -122.4194,
        unit: "celsius",
      },
    },
  ],
});

export const STORAGE_KEY = "aurora-dashboard-v1";
/** Bumped when the persisted shape changes; see migrateState in use-dashboard. */
export const STATE_VERSION = 7;
