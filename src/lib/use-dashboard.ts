import { useCallback, useEffect, useState } from "react";
import {
  STORAGE_KEY,
  defaultState,
  uid,
  WIDGET_META,
  type DashboardSettings,
  type DashboardState,
  type Shortcut,
  type Widget,
  type WidgetType,
} from "./dashboard-types";

function load(): DashboardState {
  if (typeof window === "undefined") return defaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<DashboardState>;
    const base = defaultState();
    return {
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      shortcuts: parsed.shortcuts ?? base.shortcuts,
      groups: parsed.groups ?? base.groups,
      widgets: parsed.widgets ?? base.widgets,
    };
  } catch {
    return defaultState();
  }
}

export function useDashboard() {
  const [state, setState] = useState<DashboardState>(() => defaultState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(load());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or unavailable */
    }
  }, [state, hydrated]);

  const updateSettings = useCallback((patch: Partial<DashboardSettings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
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
      widgets: s.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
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
      groups: [...s.groups, { id, name }],
      shortcuts: s.shortcuts.map((x) => (memberIds.includes(x.id) ? { ...x, groupId: id } : x)),
    }));
    return id;
  }, []);

  const renameGroup = useCallback((id: string, name: string) => {
    setState((s) => ({ ...s, groups: s.groups.map((g) => (g.id === id ? { ...g, name } : g)) }));
  }, []);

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

  const removeShortcut = useCallback((id: string) => {
    setState((s) => ({ ...s, shortcuts: s.shortcuts.filter((x) => x.id !== id) }));
  }, []);

  const setShortcuts = useCallback((shortcuts: Shortcut[]) => {
    setState((s) => ({ ...s, shortcuts }));
  }, []);

  const reset = useCallback(() => setState(defaultState()), []);

  const exportState = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importState = useCallback((raw: string) => {
    try {
      const parsed = JSON.parse(raw) as Partial<DashboardState>;
      if (!parsed || typeof parsed !== "object") return false;
      const base = defaultState();
      setState({
        settings: { ...base.settings, ...(parsed.settings ?? {}) },
        shortcuts: Array.isArray(parsed.shortcuts) ? parsed.shortcuts : base.shortcuts,
        groups: Array.isArray(parsed.groups) ? parsed.groups : [],
        widgets: Array.isArray(parsed.widgets) ? parsed.widgets : base.widgets,
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    state,
    hydrated,
    exportState,
    importState,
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
    reset,
  };
}
