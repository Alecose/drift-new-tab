import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import defaultBg from "@/assets/bg-default.jpg";
import { randomBackground } from "@/lib/backgrounds";
import { ClockStrip } from "@/components/dashboard/ClockStrip";
import { ControlDock } from "@/components/dashboard/ControlDock";
import { SearchBar } from "@/components/dashboard/SearchBar";
import { ShortcutRow } from "@/components/dashboard/ShortcutRow";
import { WidgetConfigDialog } from "@/components/dashboard/WidgetConfigDialog";
import { WidgetFrame } from "@/components/dashboard/WidgetFrame";
import { WidgetRenderer } from "@/components/dashboard/WidgetRenderer";
import { useDashboard } from "@/lib/use-dashboard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Aurora — Your Calm Personal Dashboard" },
      {
        name: "description",
        content:
          "A minimal new-tab dashboard: scenic background, favorite shortcuts, web search, and floating widgets for stocks, crypto, news, weather and notes.",
      },
      { property: "og:title", content: "Aurora — Your Calm Personal Dashboard" },
      {
        property: "og:description",
        content:
          "Shortcuts, search and draggable floating widgets over a full-screen scenic background. Fully customizable, saved on your device.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const {
    state,
    hydrated,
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
    exportState,
    importState,
  } = useDashboard();
  const [editing, setEditing] = useState(false);
  const [configId, setConfigId] = useState<string | null>(null);
  const { settings, shortcuts, groups, widgets } = state;

  const [rotatingBg, setRotatingBg] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    if (settings.rotateBackground && !settings.backgroundUrl) setRotatingBg(randomBackground());
    else setRotatingBg(null);
  }, [hydrated, settings.rotateBackground, settings.backgroundUrl]);

  const configWidget = widgets.find((w) => w.id === configId) ?? null;

  return (
    <main
      className="relative min-h-screen w-full overflow-hidden bg-cover bg-center bg-no-repeat"
      style={{
        backgroundImage: `url(${settings.backgroundUrl ?? rotatingBg ?? defaultBg})`,
        fontSize: `${settings.fontScale}rem`,
      }}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundColor: `oklch(0.16 0.02 260 / ${settings.overlay})` }}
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
            onReorder={setShortcuts}
            onAddGroup={addGroup}
            onRenameGroup={renameGroup}
            onRemoveGroup={removeGroup}
            onMoveShortcut={moveShortcut}
          />
        )}

        {settings.showSearch && (
          <div className="flex w-full justify-center">
            <SearchBar engine={settings.searchEngine} />
          </div>
        )}
      </div>

      {hydrated &&
        widgets.map((w) => (
          <WidgetFrame
            key={w.id}
            widget={w}
            editing={editing}
            opacity={settings.widgetOpacity}
            onChange={(patch) => updateWidget(w.id, patch)}
            onRemove={() => removeWidget(w.id)}
            onConfigure={w.type === "notes" ? undefined : () => setConfigId(w.id)}
          >
            <WidgetRenderer
              widget={w}
              tempUnit={settings.tempUnit}
              onChange={(patch) => updateWidget(w.id, patch)}
            />
          </WidgetFrame>
        ))}

      {editing && (
        <p className="fixed bottom-8 left-1/2 z-30 -translate-x-1/2 text-[0.78rem] text-on-media-muted text-shadow-media">
          Drag to move · pull the corner to resize · hover a widget for options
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
        onExport={exportState}
        onImport={importState}
      />

      <WidgetConfigDialog
        widget={configWidget}
        onClose={() => setConfigId(null)}
        onSave={updateWidget}
      />
    </main>
  );
}
