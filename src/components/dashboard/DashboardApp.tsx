import { useCallback, useEffect, useMemo, useState } from "react";
import defaultBg from "@/assets/bg-default.jpg";
import { randomBackground } from "@/lib/backgrounds";
import { ClockStrip } from "@/components/dashboard/ClockStrip";
import { ControlDock } from "@/components/dashboard/ControlDock";
import { SearchBar } from "@/components/dashboard/SearchBar";
import { ShortcutRow } from "@/components/dashboard/ShortcutRow";
import { WidgetConfigDialog } from "@/components/dashboard/WidgetConfigDialog";
import { WidgetFrame } from "@/components/dashboard/WidgetFrame";
import { WidgetRenderer } from "@/components/dashboard/WidgetRenderer";
import type { WeatherReading } from "@/components/dashboard/widgets/WeatherWidget";
import { moodBackground, weatherMood } from "@/lib/weather-backgrounds";
import { AlignmentGuides } from "@/components/dashboard/AlignmentGuides";
import { nextZ, toRect } from "@/lib/layout-utils";
import { useDashboard } from "@/lib/use-dashboard";
import { mergeTheme, rgba, sanitizeTheme, themeVars } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useWorkspaceLauncher } from "@/components/dashboard/WorkspaceLauncher";

export function DashboardApp() {
  const {
    state,
    hydrated,
    saveStatus,
    updateSettings,
    addWidget,
    updateWidget,
    removeWidget,
    addShortcut,
    removeShortcut,
    addGroup,
    renameGroup,
    removeGroup,
    placeShortcut,
    reset,
    exportCode,
    applyImport,
    flushStorage,
  } = useDashboard();
  const [editing, setEditing] = useState(false);
  const [configId, setConfigId] = useState<string | null>(null);
  const { settings, shortcuts, groups, widgets } = state;
  const workspace = useWorkspaceLauncher(settings.workspaceLaunching, flushStorage);

  const [rotatingBg, setRotatingBg] = useState<string | null>(null);
  /**
   * Live weather readings from widgets with "Weather-reactive background" on.
   * Kept in memory only — the user's saved background is never overwritten, so
   * switching the toggle off restores it immediately.
   */
  const [weatherReadings, setWeatherReadings] = useState<Record<string, WeatherReading>>({});

  const onWeatherReading = useCallback((id: string, reading: WeatherReading | null) => {
    setWeatherReadings((prev) => {
      if (!reading) {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      }
      const cur = prev[id];
      if (cur && cur.code === reading.code && cur.isDay === reading.isDay) return prev;
      return { ...prev, [id]: reading };
    });
  }, []);
  const [viewport, setViewport] = useState({ vw: 1280, vh: 800 });

  useEffect(() => {
    const read = () => setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  /** Narrow windows fall back to a readable stacked column instead of free layout. */
  const stacked = viewport.vw < 720;

  const rects = useMemo(
    () => widgets.map((w) => ({ id: w.id, rect: toRect(w, viewport.vw, viewport.vh) })),
    [widgets, viewport.vw, viewport.vh],
  );

  const bringToFront = useCallback(
    (id: string) => {
      const top = nextZ(widgets);
      const current = widgets.find((w) => w.id === id);
      if (current && (current.z ?? 0) === top - 1) return;
      updateWidget(id, { z: top });
    },
    [widgets, updateWidget],
  );

  const orderedWidgets = useMemo(
    () => [...widgets].sort((a, b) => (a.z ?? 0) - (b.z ?? 0)),
    [widgets],
  );

  useEffect(() => {
    if (!hydrated) return;
    if (settings.rotateBackground && !settings.backgroundUrl) setRotatingBg(randomBackground());
    else setRotatingBg(null);
  }, [hydrated, settings.rotateBackground, settings.backgroundUrl]);

  const configWidget = widgets.find((w) => w.id === configId) ?? null;
  const theme = useMemo(() => sanitizeTheme(settings.theme), [settings.theme]);

  /** The user's own background choice; always the value we fall back to. */
  const userBackground = settings.backgroundUrl ?? rotatingBg ?? defaultBg;
  const liveReading = Object.values(weatherReadings)[0];
  const reactiveBackground = liveReading
    ? moodBackground(weatherMood(liveReading.code, liveReading.isDay))
    : null;
  const background = reactiveBackground ?? userBackground;

  return (
    <main
      className={cn(
        "relative min-h-screen w-full bg-cover bg-center bg-no-repeat",
        stacked ? "overflow-x-hidden" : "overflow-hidden",
      )}
      style={{
        backgroundImage: `url(${background})`,
        fontSize: `${settings.fontScale}rem`,
        ...themeVars(theme),
      }}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundColor: rgba(theme.tint, settings.overlay) }}
      />

      {settings.showClock && (
        <div className="absolute right-8 top-7 z-20 text-right">
          <ClockStrip />
        </div>
      )}

      <div
        className={cn(
          "pointer-events-none relative z-10 mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center gap-10 px-6 [&>*]:pointer-events-auto",
          settings.align === "top" ? "pt-[11vh]" : "justify-center py-24",
        )}
      >
        <h1 className="sr-only">Personal browser dashboard</h1>
        {hydrated && settings.showShortcuts && (
          <ShortcutRow
            shortcuts={shortcuts}
            groups={groups}
            onAdd={addShortcut}
            onRemove={removeShortcut}
            onAddGroup={addGroup}
            onRenameGroup={renameGroup}
            onLaunchWorkspace={workspace.launch}
            onRemoveGroup={removeGroup}
            onPlaceShortcut={placeShortcut}
          />
        )}

        {settings.showSearch && (
          <div className="flex w-full justify-center">
            <SearchBar engine={settings.searchEngine} />
          </div>
        )}
      </div>

      {hydrated && stacked && (
        <div className="relative z-20 mx-auto flex w-full max-w-md flex-col gap-4 px-5 pb-28 pt-6">
          {orderedWidgets.map((w) => (
            <div
              key={w.id}
              style={{
                opacity: settings.widgetOpacity,
                height: Math.min(w.h, 320),
                ...(w.theme ? themeVars(mergeTheme(theme, w.theme)) : {}),
              }}
              className={cn(
                "relative w-full overflow-hidden rounded-2xl text-on-media",
                w.glass ? "glass-surface p-3" : "p-1",
              )}
            >
              <WidgetRenderer
                widget={w}
                tempUnit={settings.tempUnit}
                saveStatus={saveStatus}
                onWeatherReading={onWeatherReading}
                onChange={(patch) => updateWidget(w.id, patch)}
              />
            </div>
          ))}
        </div>
      )}

      {hydrated &&
        !stacked &&
        orderedWidgets.map((w) => (
          <WidgetFrame
            key={w.id}
            widget={w}
            editing={editing}
            opacity={settings.widgetOpacity}
            snapEnabled={settings.snapToGrid}
            gridSize={settings.gridSize}
            vw={viewport.vw}
            vh={viewport.vh}
            siblings={rects.filter((r) => r.id !== w.id).map((r) => r.rect)}

            onChange={(patch) => updateWidget(w.id, patch)}
            onRemove={() => removeWidget(w.id)}
            onBringToFront={() => bringToFront(w.id)}
            themeStyle={w.theme ? themeVars(mergeTheme(theme, w.theme)) : undefined}
            onConfigure={() => setConfigId(w.id)}
          >
            <WidgetRenderer
              widget={w}
              editing={editing}
              tempUnit={settings.tempUnit}
              saveStatus={saveStatus}
              onWeatherReading={onWeatherReading}
              onChange={(patch) => updateWidget(w.id, patch)}
            />
          </WidgetFrame>
        ))}

      {editing && !stacked && <AlignmentGuides />}

      {editing && !stacked && (
        <p className="fixed bottom-8 left-1/2 z-30 -translate-x-1/2 text-[0.78rem] text-on-media-muted text-shadow-media">
          Use the move handle to drag · resize from handles
          {settings.snapToGrid ? " · hold Shift to snap" : ""} · hover a widget for options
        </p>
      )}

      <ControlDock
        settings={settings}
        editing={editing}
        onToggleEditing={() => setEditing((v) => !v)}
        onAddWidget={(type) => {
          addWidget(type);
          setEditing(true);
        }}
        onUpdateSettings={updateSettings}
        onReset={reset}
        onExport={exportCode}
        onImport={applyImport}
      />

      <WidgetConfigDialog
        widget={configWidget}
        globalTheme={theme}
        onClose={() => setConfigId(null)}
        onSave={updateWidget}
        takenKeys={widgets
          .filter((w) => w.id !== configId && (w.type === "stock" || w.type === "crypto"))
          .map((w) =>
            w.type === "crypto"
              ? `crypto:${(w.config.coin ?? "").toLowerCase()}`
              : `stock:${(w.config.symbol ?? "").toLowerCase()}`,
          )}
      />
      {workspace.ui}
    </main>
  );
}
