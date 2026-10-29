import { useCallback, useEffect, useRef, useState } from "react";
import { readRaw, removeRaw, subscribeRaw, writeRaw } from "./storage";
import { encodeConfig } from "./config-transfer";
import { clampNumber, finiteNumber, MIN_H, MIN_W, nextZ } from "./layout-utils";
import { sanitizeOverride, sanitizeTheme } from "./theme";
import { sanitizeWorkspaceSettings } from "./workspace-settings";
import {
  STORAGE_KEY,
  STATE_VERSION,
  defaultState,
  uid,
  WIDGET_META,
  type DashboardSettings,
  type DashboardState,
  type Shortcut,
  type Widget,
  type WidgetType,
} from "./dashboard-types";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Normalizes any previously persisted shape into the current one. */
export function migrateState(parsed: Partial<DashboardState> | null): DashboardState {
  const base = defaultState();
  if (!parsed || typeof parsed !== "object") return base;

  const legacyUnit = parsed.settings?.tempUnit === "fahrenheit" ? "fahrenheit" : "celsius";
  const seen = new Set<string>();
  const rawWidgets = (Array.isArray(parsed.widgets) ? parsed.widgets : base.widgets).filter(
    (w): w is Widget => !!w && typeof w === "object",
  );
  const widgets = rawWidgets.map((w, i) => {
    // v1 data could carry duplicate/absent ids, which made two Notes widgets
    // share (and overwrite) the same text.
    const id = typeof w.id === "string" && w.id && !seen.has(w.id) ? w.id : uid();
    seen.add(id);
    // v2 data had no layer order and could hold off-screen coordinates.
    const z = finiteNumber(w.z, i + 1);
    // 0.88 (not 0.98) keeps a rescued widget grabbable: at 98% only a sliver of
    // it would remain on screen.
    const x = clampNumber(finiteNumber(w.x, 0.1), 0, 0.88);
    const y = clampNumber(finiteNumber(w.y, 0.2), 0, 0.88);

    const width = Math.round(Math.max(finiteNumber(w.w, 200), MIN_W));
    const height = Math.round(Math.max(finiteNumber(w.h, 120), MIN_H));
    // v3 data had no per-widget colour override.
    const theme = sanitizeOverride(w.theme ?? null);
    const config = { ...(w.config ?? {}) };
    // v4 and earlier stored one global temperature unit; each Weather widget now
    // owns its unit, seeded from whatever the user had selected globally.
    if (w.type === "weather" && config.unit !== "celsius" && config.unit !== "fahrenheit") {
      config.unit = legacyUnit;
    }
    return { ...w, id, z, x, y, w: width, h: height, theme, config };
  });
  const rawSettings: Partial<DashboardSettings> = parsed.settings ?? {};

  return {
    version: STATE_VERSION,
    settings: {
      ...base.settings,
      ...rawSettings,
      workspaceLaunching: sanitizeWorkspaceSettings(rawSettings.workspaceLaunching),
      snapToGrid:
        rawSettings.snapToGrid === false
          ? false
          : Boolean(rawSettings.snapToGrid ?? base.settings.snapToGrid),
      gridSize: Math.round(
        clampNumber(finiteNumber(rawSettings.gridSize, base.settings.gridSize), 5, 40),
      ),
      // v3 and earlier had no colour theme; unknown/invalid values fall back.
      theme: sanitizeTheme(rawSettings.theme ?? base.settings.theme),
    },
    shortcuts: Array.isArray(parsed.shortcuts) ? parsed.shortcuts : base.shortcuts,
    groups: Array.isArray(parsed.groups)
      ? parsed.groups.map((g) => ({ ...g, isWorkspace: g.isWorkspace === true }))
      : base.groups,
    widgets,
  };
}

export function useDashboard() {
  const [state, setState] = useState<DashboardState>(() => defaultState());
  const [hydrated, setHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Last payload this tab persisted, so its own echo is ignored. */
  const lastWritten = useRef<string | null>(null);
  /** True while this tab has a local change waiting to be written. */
  const pending = useRef(false);
  const writeQueue = useRef<Promise<boolean>>(Promise.resolve(true));
  const latestPayload = useRef(JSON.stringify({ ...state, version: STATE_VERSION }));
  latestPayload.current = JSON.stringify({ ...state, version: STATE_VERSION });
  const persist = useCallback((payload: string) => {
    const write = writeQueue.current.then(() => writeRaw(STORAGE_KEY, payload));
    writeQueue.current = write;
    return write;
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      let next = defaultState();
      try {
        const raw = await readRaw(STORAGE_KEY);
        if (raw) {
          next = migrateState(JSON.parse(raw) as Partial<DashboardState>);
          lastWritten.current = raw;
        }
      } catch {
        /* corrupt payload: fall back to defaults, never throw */
      }
      if (!alive) return;
      setState(next);
      setHydrated(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Debounced persistence: typing in Notes stays smooth, and every keystroke
  // still lands in storage ~400ms later.
  useEffect(() => {
    if (!hydrated) return;
    setSaveStatus("saving");
    const payload = JSON.stringify({ ...state, version: STATE_VERSION });
    const t = setTimeout(() => {
      void (async () => {
        const ok = await persist(payload);
        lastWritten.current = payload;
        if (payload !== latestPayload.current) return;
        pending.current = false;
        setSaveStatus(ok ? "saved" : "error");
        if (savedTimer.current) clearTimeout(savedTimer.current);
        if (ok) savedTimer.current = setTimeout(() => setSaveStatus("idle"), 1400);
      })();
    }, 400);
    pending.current = true;
    return () => clearTimeout(t);
  }, [state, hydrated, persist]);

  // Several new tabs share one storage area. Without this, an idle tab would
  // later flush its stale snapshot and silently undo edits made in another tab.
  // Idle tabs adopt whatever another page wrote; a tab with unsaved local edits
  // keeps its own (it is about to write anyway).
  useEffect(() => {
    if (!hydrated) return;
    return subscribeRaw(STORAGE_KEY, (value) => {
      if (pending.current) return;
      if (value == null || value === lastWritten.current) return;
      try {
        const next = migrateState(JSON.parse(value) as Partial<DashboardState>);
        lastWritten.current = value;
        setState(next);
      } catch {
        /* ignore malformed external writes */
      }
    });
  }, [hydrated]);

  // Last-chance flush so text typed right before closing the tab is kept.
  useEffect(() => {
    if (!hydrated) return;
    const flush = () => {
      void persist(latestPayload.current);
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
    };
  }, [state, hydrated, persist]);

  const updateSettings = useCallback((patch: Partial<DashboardSettings>) => {
    setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        ...patch,
        workspaceLaunching: sanitizeWorkspaceSettings(
          patch.workspaceLaunching ?? s.settings.workspaceLaunching,
        ),
      },
    }));
  }, []);

  const addWidget = useCallback((type: WidgetType) => {
    const meta = WIDGET_META[type];
    setState((s) => {
      const count = s.widgets.length;
      return {
        ...s,
        widgets: [
          ...s.widgets,
          {
            id: uid(),
            type,
            x: 0.08 + ((count * 0.07) % 0.6),
            y: 0.3 + ((count * 0.06) % 0.4),
            w: meta.w,
            h: meta.h,
            z: nextZ(s.widgets),
            glass: false,
            config:
              type === "rss"
                ? { url: "https://feeds.bbci.co.uk/news/world/rss.xml" }
                : type === "stock"
                  ? { symbol: "TSLA" }
                  : type === "crypto"
                    ? { coin: "ethereum" }
                    : type === "weather"
                      ? { city: "San Francisco", latitude: 37.7749, longitude: -122.4194 }
                      : {},
          },
        ],
      };
    });
  }, []);

  const updateWidget = useCallback((id: string, patch: Partial<Widget>) => {
    setState((s) => ({
      ...s,
      widgets: s.widgets.map((w) => {
        if (w.id !== id) return w;
        const next = { ...w, ...patch };
        if ("x" in patch) next.x = clampNumber(finiteNumber(patch.x, w.x), 0, 0.98);
        if ("y" in patch) next.y = clampNumber(finiteNumber(patch.y, w.y), 0, 0.98);
        if ("w" in patch) next.w = Math.round(Math.max(finiteNumber(patch.w, w.w), MIN_W));
        if ("h" in patch) next.h = Math.round(Math.max(finiteNumber(patch.h, w.h), MIN_H));
        if ("z" in patch) next.z = finiteNumber(patch.z, w.z ?? 1);
        return next;
      }),
    }));
  }, []);

  const removeWidget = useCallback((id: string) => {
    setState((s) => ({ ...s, widgets: s.widgets.filter((w) => w.id !== id) }));
  }, []);

  const addShortcut = useCallback((label: string, url: string, groupId?: string | null) => {
    setState((s) => ({
      ...s,
      shortcuts: [...s.shortcuts, { id: uid(), label, url, groupId: groupId ?? null }],
    }));
  }, []);

  const addGroup = useCallback((name: string, memberIds: string[] = []) => {
    const id = uid();
    setState((s) => ({
      ...s,
      groups: [...s.groups, { id, name, isWorkspace: false }],
      shortcuts: s.shortcuts.map((x) => (memberIds.includes(x.id) ? { ...x, groupId: id } : x)),
    }));
    return id;
  }, []);

  const renameGroup = useCallback((id: string, name: string, isWorkspace: boolean) => {
    setState((s) => ({
      ...s,
      groups: s.groups.map((g) => (g.id === id ? { ...g, name, isWorkspace } : g)),
    }));
  }, []);

  // Await durable storage before a workspace closes this tab; pagehide alone
  // cannot guarantee completion of asynchronous Chrome storage writes.
  const flushStorage = useCallback(
    async () => {
      // A launch may take seconds; flush the newest edits, not the snapshot
      // captured when the workspace was clicked.
      let payload: string;
      let ok: boolean;
      do {
        payload = latestPayload.current;
        ok = await persist(payload);
      } while (ok && payload !== latestPayload.current);
      return ok;
    },
    [persist],
  );

  const removeGroup = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      groups: s.groups.filter((g) => g.id !== id),
      shortcuts: s.shortcuts.map((x) => (x.groupId === id ? { ...x, groupId: null } : x)),
    }));
  }, []);

  const moveShortcut = useCallback((id: string, groupId: string | null) => {
    setState((s) => ({
      ...s,
      shortcuts: s.shortcuts.map((x) => (x.id === id ? { ...x, groupId } : x)),
    }));
  }, []);

  /**
   * Atomically moves one shortcut to `groupId` (null = main row) and inserts it
   * before `beforeId`, or at the end of that group when `beforeId` is null.
   * Every other field (label, url, icon, colour, custom config) is preserved and
   * nothing is ever removed — an unknown id is a no-op, so a cancelled drag
   * cannot duplicate or delete an item.
   */
  const placeShortcut = useCallback(
    (id: string, groupId: string | null, beforeId: string | null = null) => {
      setState((s) => {
        const item = s.shortcuts.find((x) => x.id === id);
        if (!item || id === beforeId) return s;
        const rest = s.shortcuts.filter((x) => x.id !== id);
        let index = beforeId ? rest.findIndex((x) => x.id === beforeId) : -1;
        if (index < 0) {
          let last = -1;
          rest.forEach((x, i) => {
            if ((x.groupId ?? null) === groupId) last = i;
          });
          index = last >= 0 ? last + 1 : rest.length;
        }
        const next = [...rest];
        next.splice(index, 0, { ...item, groupId });
        return { ...s, shortcuts: next };
      });
    },
    [],
  );

  const removeShortcut = useCallback((id: string) => {
    setState((s) => ({ ...s, shortcuts: s.shortcuts.filter((x) => x.id !== id) }));
  }, []);

  const setShortcuts = useCallback((shortcuts: Shortcut[]) => {
    setState((s) => ({ ...s, shortcuts }));
  }, []);

  // Clears only Drift's own storage key — no other site or browser data.
  const reset = useCallback(() => {
    void removeRaw(STORAGE_KEY);
    setState(defaultState());
  }, []);

  /** One compressed, copyable DRIFT1 line with no secrets in it. */
  const exportCode = useCallback(() => encodeConfig(state), [state]);

  /** Applies an already-validated transfer payload through the migrator. */
  const applyImport = useCallback((payload: Partial<DashboardState>) => {
    setState(migrateState(payload));
  }, []);

  return {
    state,
    hydrated,
    saveStatus,
    flushStorage,
    exportCode,
    applyImport,

    updateSettings,
    addWidget,
    updateWidget,
    removeWidget,
    addShortcut,
    removeShortcut,
    setShortcuts,
    addGroup,
    renameGroup,
    removeGroup,
    moveShortcut,
    placeShortcut,
    reset,
  };
}
