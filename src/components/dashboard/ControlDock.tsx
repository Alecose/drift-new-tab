import { isValidElement, useMemo, useState } from "react";
import {
  BarChart3,
  Bitcoin,
  Check,
  Clock,
  Cloud,
  Database,
  Globe,
  Image,
  LayoutGrid,
  Newspaper,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  StickyNote,
  Brush,
  TriangleAlert,
  Wand2,
} from "lucide-react";
import type { DashboardSettings, DashboardState, WidgetType } from "@/lib/dashboard-types";
import { WIDGET_META } from "@/lib/dashboard-types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BackgroundPicker } from "@/components/dashboard/BackgroundPicker";
import { ThemeEditor } from "@/components/dashboard/ThemeEditor";
import { TransferPanel } from "@/components/dashboard/TransferPanel";
import { sanitizeTheme } from "@/lib/theme";

const ICONS: Record<WidgetType, typeof Clock> = {
  stock: BarChart3,
  crypto: Bitcoin,
  embed: Globe,
  rss: Newspaper,
  clock: Clock,
  weather: Cloud,
  notes: StickyNote,
  draw: Brush,
};

type CategoryId = "general" | "layout" | "appearance" | "widgets" | "data" | "danger";

const CATEGORIES: { id: CategoryId; label: string; icon: typeof Clock }[] = [
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "layout", label: "Layout", icon: LayoutGrid },
  { id: "appearance", label: "Appearance", icon: Image },
  { id: "widgets", label: "Widgets", icon: Wand2 },
  { id: "data", label: "Data & Sharing", icon: Database },
  { id: "danger", label: "Reset & Danger Zone", icon: TriangleAlert },
];

interface Props {
  settings: DashboardSettings;
  editing: boolean;
  onToggleEditing: () => void;
  onAddWidget: (type: WidgetType) => void;
  onUpdateSettings: (patch: Partial<DashboardSettings>) => void;
  onReset: () => void;
  onExport: () => Promise<string>;
  onImport: (payload: Partial<DashboardState>) => void;
}

export function ControlDock({
  settings,
  editing,
  onToggleEditing,
  onAddWidget,
  onUpdateSettings,
  onReset,
  onExport,
  onImport,
}: Props) {
  const [bgInput, setBgInput] = useState(settings.backgroundUrl ?? "");
  const [category, setCategory] = useState<CategoryId>("general");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const searching = q.length > 0;

  const match = (keywords: string) => !searching || keywords.toLowerCase().includes(q);

  const blocks = useMemo(
    () => ({
      // ---------- General ----------
      workspaces: (
        <Block
          key="workspaces"
          title="Workspace launching"
          keywords="general workspace launching group shortcuts tabs skip already open websites close drift delay milliseconds confirm confirmation threshold"
          match={match}
        >
          <ToggleRow
            label="Skip already-open websites"
            checked={settings.workspaceLaunching.skipAlreadyOpen}
            onChange={(v) =>
              onUpdateSettings({
                workspaceLaunching: { ...settings.workspaceLaunching, skipAlreadyOpen: v },
              })
            }
          />
          <ToggleRow
            label="Close Drift after launching"
            checked={settings.workspaceLaunching.closeAfterLaunching}
            onChange={(v) =>
              onUpdateSettings({
                workspaceLaunching: { ...settings.workspaceLaunching, closeAfterLaunching: v },
              })
            }
          />
          <div className="space-y-1.5">
            <Label htmlFor="workspace-delay">Delay between tabs (ms)</Label>
            <Input
              id="workspace-delay"
              type="number"
              min={0}
              max={60000}
              step={100}
              value={settings.workspaceLaunching.delayMs}
              onChange={(e) =>
                onUpdateSettings({
                  workspaceLaunching: {
                    ...settings.workspaceLaunching,
                    delayMs: e.currentTarget.valueAsNumber,
                  },
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="workspace-threshold">Confirm at this many tabs</Label>
            <Input
              id="workspace-threshold"
              type="number"
              min={2}
              max={10000}
              step={1}
              value={settings.workspaceLaunching.confirmThreshold}
              onChange={(e) =>
                onUpdateSettings({
                  workspaceLaunching: {
                    ...settings.workspaceLaunching,
                    confirmThreshold: e.currentTarget.valueAsNumber,
                  },
                })
              }
            />
          </div>
        </Block>
      ),
      searchEngine: (
        <Block
          key="searchEngine"
          title="Search engine"
          keywords="general search engine google duckduckgo bing"
          match={match}
        >
          <div className="grid grid-cols-3 gap-2">
            {(["google", "duckduckgo", "bing"] as const).map((e) => (
              <Button
                key={e}
                variant={settings.searchEngine === e ? "default" : "secondary"}
                onClick={() => onUpdateSettings({ searchEngine: e })}
                className="text-[0.75rem] capitalize"
              >
                {e === "duckduckgo" ? "DuckDuck" : e}
              </Button>
            ))}
          </div>
        </Block>
      ),
      visibility: (
        <Block
          key="visibility"
          title="Show on the page"
          keywords="general shortcuts search bar corner clock show hide visibility"
          match={match}
        >
          <ToggleRow
            label="Shortcuts"
            checked={settings.showShortcuts}
            onChange={(v) => onUpdateSettings({ showShortcuts: v })}
          />
          <ToggleRow
            label="Search bar"
            checked={settings.showSearch}
            onChange={(v) => onUpdateSettings({ showSearch: v })}
          />
          <ToggleRow
            label="Corner clock"
            checked={settings.showClock}
            onChange={(v) => onUpdateSettings({ showClock: v })}
          />
        </Block>
      ),
      units: (
        <Block
          key="units"
          title="Default temperature unit"
          description="Used by new weather widgets. Each weather widget can pick its own unit in its settings."
          keywords="advanced general temperature unit celsius fahrenheit weather"
          match={match}
        >
          <div className="grid grid-cols-2 gap-2">
            {(["celsius", "fahrenheit"] as const).map((u) => (
              <Button
                key={u}
                variant={settings.tempUnit === u ? "default" : "secondary"}
                onClick={() => onUpdateSettings({ tempUnit: u })}
                className="text-[0.75rem] capitalize"
              >
                {u === "celsius" ? "°C" : "°F"}
              </Button>
            ))}
          </div>
        </Block>
      ),

      // ---------- Layout ----------
      align: (
        <Block
          key="align"
          title="Vertical position"
          keywords="layout align top center position"
          match={match}
        >
          <div className="grid grid-cols-2 gap-2">
            {(["top", "center"] as const).map((a) => (
              <Button
                key={a}
                variant={settings.align === a ? "default" : "secondary"}
                onClick={() => onUpdateSettings({ align: a })}
                className="capitalize"
              >
                {a}
              </Button>
            ))}
          </div>
        </Block>
      ),
      snap: (
        <Block
          key="snap"
          title="Snapping"
          description="Widgets move freely. Hold Shift while dragging to snap to the grid."
          keywords="advanced layout snap grid shift alignment guides size"
          match={match}
        >
          <ToggleRow
            label="Enable Shift-to-snap"
            checked={settings.snapToGrid}
            onChange={(v) => onUpdateSettings({ snapToGrid: v })}
          />
          {settings.snapToGrid && (
            <SliderRow
              label="Grid size"
              value={settings.gridSize}
              min={5}
              max={40}
              step={5}
              onChange={(v) => onUpdateSettings({ gridSize: Math.round(v) })}
              format={(v) => `${Math.round(v)}px`}
            />
          )}
        </Block>
      ),

      // ---------- Appearance ----------
      background: (
        <Block
          key="background"
          title="Background"
          keywords="appearance background photo image wallpaper rotate library"
          match={match}
        >
          <ToggleRow
            label="New photo every visit"
            checked={settings.rotateBackground}
            onChange={(v) => onUpdateSettings({ rotateBackground: v })}
          />
          <button
            type="button"
            title="Default"
            onClick={() => {
              setBgInput("");
              onUpdateSettings({ backgroundUrl: null });
            }}
            className={cn(
              "h-9 w-full rounded-lg border border-panel-foreground/15 text-[0.68rem] text-panel-foreground/70 transition-transform hover:scale-[1.02]",
              !settings.backgroundUrl && "ring-2 ring-panel-foreground/70",
            )}
            style={{ backgroundImage: "linear-gradient(140deg,#f5c98a,#7d9db1)" }}
          >
            Default photo
          </button>
          <BackgroundPicker
            value={settings.backgroundUrl}
            onSelect={(url) => {
              setBgInput(url);
              onUpdateSettings({ backgroundUrl: url });
            }}
          />
        </Block>
      ),
      customBackground: (
        <Block
          key="customBackground"
          title="Custom image URL"
          keywords="advanced appearance background custom url paste image link"
          match={match}
        >
          <div className="flex gap-2">
            <Input
              value={bgInput}
              onChange={(e) => setBgInput(e.target.value)}
              placeholder="Paste image URL"
            />
            <Button
              variant="secondary"
              onClick={() => onUpdateSettings({ backgroundUrl: bgInput.trim() || null })}
            >
              Set
            </Button>
          </div>
        </Block>
      ),
      readability: (
        <Block
          key="readability"
          title="Readability"
          keywords="appearance overlay darkness dim font scale text size"
          match={match}
        >
          <SliderRow
            label="Overlay darkness"
            value={settings.overlay}
            min={0}
            max={0.75}
            step={0.01}
            onChange={(v) => onUpdateSettings({ overlay: v })}
          />
          <SliderRow
            label="Font scale"
            value={settings.fontScale}
            min={0.85}
            max={1.4}
            step={0.05}
            onChange={(v) => onUpdateSettings({ fontScale: v })}
          />
        </Block>
      ),
      colours: (
        <Block
          key="colours"
          title="Colours"
          description="These colours apply everywhere. Any widget can override them from its own settings."
          keywords="advanced appearance colours colors theme accent border surface transparency blur"
          match={match}
        >
          <ThemeEditor
            scope="global"
            tokens={sanitizeTheme(settings.theme)}
            onChange={(patch) =>
              onUpdateSettings({ theme: sanitizeTheme({ ...settings.theme, ...patch }) })
            }
          />
        </Block>
      ),

      // ---------- Widgets ----------
      addWidget: (
        <Block
          key="addWidget"
          title="Add a widget"
          keywords="widgets add stock crypto website rss news clock weather notes draw"
          match={match}
        >
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(WIDGET_META) as WidgetType[]).map((type) => {
              const Icon = ICONS[type];
              return (
                <Button
                  key={type}
                  variant="secondary"
                  onClick={() => onAddWidget(type)}
                  className="justify-start gap-2 text-[0.75rem]"
                >
                  <Icon className="size-4 opacity-70" />
                  {WIDGET_META[type].label}
                </Button>
              );
            })}
          </div>
        </Block>
      ),
      widgetOpacity: (
        <Block
          key="widgetOpacity"
          title="Widget opacity"
          description="Per-widget colours, glass background, clock format, timezone and weather units live in each widget's own settings (hover a widget and open its gear)."
          keywords="widgets opacity transparency glass"
          match={match}
        >
          <SliderRow
            label="Widget opacity"
            value={settings.widgetOpacity}
            min={0.3}
            max={1}
            step={0.02}
            onChange={(v) => onUpdateSettings({ widgetOpacity: v })}
          />
        </Block>
      ),
      editLayout: (
        <Block
          key="editLayout"
          title="Arrange widgets"
          keywords="widgets edit layout arrange move resize"
          match={match}
        >
          <Button
            variant={editing ? "default" : "secondary"}
            onClick={onToggleEditing}
            className="w-full"
          >
            {editing ? "Finish arranging" : "Edit layout"}
          </Button>
        </Block>
      ),

      // ---------- Data ----------
      transfer: (
        <Block
          key="transfer"
          title="Transfer setup"
          description="Copy your setup as a code and paste it on another browser or profile."
          keywords="data sharing export import transfer backup code copy paste"
          match={match}
        >
          <TransferPanel onExportCode={onExport} onApplyImport={onImport} />
        </Block>
      ),

      // ---------- Danger ----------
      reset: (
        <Block
          key="reset"
          title="Reset everything"
          description="Clears every Drift setting and widget on this device. This cannot be undone."
          keywords="danger reset clear delete everything wipe"
          match={match}
        >
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="w-full border-destructive/40 bg-transparent text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                Reset everything
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="border-border/40 bg-panel text-panel-foreground backdrop-blur-xl">
              <AlertDialogHeader>
                <AlertDialogTitle>Reset everything?</AlertDialogTitle>
                <AlertDialogDescription className="text-panel-foreground/60">
                  This permanently removes all of your Drift setup on this device:
                </AlertDialogDescription>
              </AlertDialogHeader>
              <ul className="list-disc space-y-1 pl-5 text-[0.8rem] text-panel-foreground/70">
                <li>All widgets and their positions, sizes and layouts</li>
                <li>Shortcuts and shortcut groups</li>
                <li>Notes text</li>
                <li>Stock and crypto market widgets and saved tickers</li>
                <li>Colours, overlay, opacity and font scale</li>
                <li>Background image and rotation choice</li>
                <li>Weather city and temperature unit</li>
                <li>Clock and search preferences</li>
              </ul>
              <p className="text-[0.72rem] text-panel-foreground/50">
                Only Drift’s own data is cleared — nothing from other websites or your browser is
                touched. Copy your setup from “Transfer setup” first if you want a backup.
              </p>
              <AlertDialogFooter>
                <AlertDialogCancel
                  autoFocus
                  className="border border-panel-foreground/25 bg-panel-foreground/10 text-panel-foreground hover:border-panel-foreground/40 hover:bg-panel-foreground/20 hover:text-panel-foreground focus-visible:ring-2 focus-visible:ring-panel-foreground/50 focus-visible:ring-offset-0 disabled:opacity-50"
                >
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    onReset();
                    setBgInput("");
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Reset Everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </Block>
      ),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings, bgInput, editing, q],
  );

  const sections: Record<CategoryId, { common: React.ReactNode[]; advanced: React.ReactNode[] }> = {
    general: {
      common: [blocks.searchEngine, blocks.visibility, blocks.workspaces],
      advanced: [blocks.units],
    },
    layout: { common: [blocks.align], advanced: [blocks.snap] },
    appearance: {
      common: [blocks.background, blocks.readability],
      advanced: [blocks.customBackground, blocks.colours],
    },
    widgets: { common: [blocks.addWidget, blocks.editLayout, blocks.widgetOpacity], advanced: [] },
    data: { common: [blocks.transfer], advanced: [] },
    danger: { common: [blocks.reset], advanced: [] },
  };

  return (
    <div className="fixed bottom-6 right-6 z-40 flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Add widget"
            className="glass-surface flex size-11 items-center justify-center rounded-full text-on-media transition-all duration-300 hover:-translate-y-0.5 hover:bg-on-media/25"
          >
            <Plus className="size-[1.1rem]" strokeWidth={1.6} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-60 border-border/40 bg-panel text-panel-foreground backdrop-blur-xl"
        >
          <DropdownMenuLabel className="text-panel-foreground/60">Add a widget</DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-panel-foreground/10" />
          {(Object.keys(WIDGET_META) as WidgetType[]).map((type) => {
            const Icon = ICONS[type];
            return (
              <DropdownMenuItem
                key={type}
                onClick={() => onAddWidget(type)}
                className="gap-2.5 focus:bg-panel-foreground/10 focus:text-panel-foreground"
              >
                <Icon className="size-4 opacity-70" />
                <span>{WIDGET_META[type].label}</span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      <button
        type="button"
        aria-label={editing ? "Finish arranging" : "Arrange widgets"}
        onClick={onToggleEditing}
        className={cn(
          "glass-surface flex size-11 items-center justify-center rounded-full text-on-media transition-all duration-300 hover:-translate-y-0.5",
          editing && "bg-on-media/85 text-foreground",
        )}
      >
        {editing ? (
          <Check className="size-[1.1rem]" />
        ) : (
          <Wand2 className="size-[1.05rem]" strokeWidth={1.6} />
        )}
      </button>

      <Sheet>
        <SheetTrigger asChild>
          <button
            type="button"
            aria-label="Open settings"
            className="glass-surface flex size-11 items-center justify-center rounded-full text-on-media transition-all duration-300 hover:-translate-y-0.5 hover:bg-on-media/25"
          >
            <Settings className="size-[1.05rem]" strokeWidth={1.6} />
          </button>
        </SheetTrigger>
        <SheetContent className="flex w-[440px] flex-col gap-0 overflow-hidden border-border/40 bg-panel p-0 text-panel-foreground backdrop-blur-2xl sm:max-w-none">
          <SheetHeader className="px-5 pt-5">
            <SheetTitle className="text-panel-foreground">Settings</SheetTitle>
            <SheetDescription className="text-panel-foreground/60">
              Everything is saved on this device.
            </SheetDescription>
          </SheetHeader>

          <div className="px-5 pb-3 pt-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-panel-foreground/40" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search settings"
                className="pl-9"
              />
            </div>
          </div>

          <div className="flex min-h-0 flex-1">
            {!searching && (
              <nav className="w-[132px] shrink-0 space-y-1 overflow-y-auto border-r border-panel-foreground/10 px-2 py-3">
                {CATEGORIES.map((c) => {
                  const Icon = c.icon;
                  const active = category === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={cn(
                        "flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[0.74rem] leading-tight transition-colors",
                        active
                          ? "bg-panel-foreground/15 text-panel-foreground"
                          : "text-panel-foreground/60 hover:bg-panel-foreground/8 hover:text-panel-foreground/85",
                      )}
                    >
                      <Icon className="mt-0.5 size-3.5 shrink-0 opacity-70" />
                      <span>{c.label}</span>
                    </button>
                  );
                })}
              </nav>
            )}

            <div className="min-w-0 flex-1 overflow-y-auto px-5 pb-12 pt-3">
              {searching ? (
                <SearchResults sections={sections} match={match} />
              ) : (
                <CategoryPanel key={category} section={sections[category]} />
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** A Block element renders nothing when its keywords don't match the query. */
type BlockProps = { title?: string; description?: string; keywords?: string };
function blockVisible(node: React.ReactNode, match: (k: string) => boolean) {
  if (!node || !isValidElement(node)) return false;
  const props = (node as React.ReactElement<BlockProps>).props ?? {};
  return match(`${props.title ?? ""} ${props.description ?? ""} ${props.keywords ?? ""}`);
}

function CategoryPanel({
  section,
}: {
  section: { common: React.ReactNode[]; advanced: React.ReactNode[] };
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const advanced = section.advanced.filter(Boolean);

  return (
    <div className="space-y-6">
      {section.common}
      {advanced.length > 0 && (
        <div className="space-y-5 border-t border-panel-foreground/10 pt-4">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50 transition-colors hover:text-panel-foreground/80"
          >
            {showAdvanced ? "Hide advanced" : "Advanced"}
          </button>
          {showAdvanced && <div className="space-y-6">{advanced}</div>}
        </div>
      )}
    </div>
  );
}

function SearchResults({
  sections,
  match,
}: {
  sections: Record<CategoryId, { common: React.ReactNode[]; advanced: React.ReactNode[] }>;
  match: (keywords: string) => boolean;
}) {
  const groups = CATEGORIES.map((c) => {
    const nodes = [...sections[c.id].common, ...sections[c.id].advanced].filter((n) =>
      blockVisible(n, match),
    );
    return { label: c.label, nodes };
  }).filter((g) => g.nodes.length > 0);

  if (groups.length === 0) {
    return (
      <p className="pt-6 text-[0.8rem] text-panel-foreground/55">No settings match your search.</p>
    );
  }

  return (
    <div className="space-y-7">
      {groups.map((g) => (
        <div key={g.label} className="space-y-5">
          <p className="text-[0.66rem] uppercase tracking-[0.18em] text-panel-foreground/40">
            {g.label}
          </p>
          {g.nodes}
        </div>
      ))}
    </div>
  );
}

function Block({
  title,
  description,
  keywords,
  match,
  children,
}: {
  title: string;
  description?: string;
  keywords: string;
  match: (keywords: string) => boolean;
  children: React.ReactNode;
}) {
  if (!match(`${title} ${description ?? ""} ${keywords}`)) return null;
  return (
    <section className="space-y-3">
      <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
        {title}
      </Label>
      {description && (
        <p className="text-[0.72rem] leading-relaxed text-panel-foreground/55">{description}</p>
      )}
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
          {label}
        </Label>
        <span className="text-[0.72rem] tabular-nums text-panel-foreground/60">
          {format ? format(value) : `${Math.round(value * 100)}%`}
        </span>
      </div>

      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v ?? value)}
      />
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <Label className="text-panel-foreground/80">{label}</Label>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
