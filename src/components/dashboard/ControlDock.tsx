import { useState } from "react";
import {
  BarChart3,
  Bitcoin,
  Check,
  Clock,
  Cloud,
  Globe,
  Newspaper,
  Plus,
  Settings,
  StickyNote,
  Wand2,
} from "lucide-react";
import type { DashboardSettings, WidgetType } from "@/lib/dashboard-types";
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

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BACKGROUNDS, randomBackground, thumb } from "@/lib/backgrounds";
import { ThemeEditor } from "@/components/dashboard/ThemeEditor";
import { sanitizeTheme } from "@/lib/theme";

const ICONS: Record<WidgetType, typeof Clock> = {
  stock: BarChart3,
  crypto: Bitcoin,
  embed: Globe,
  rss: Newspaper,
  clock: Clock,
  weather: Cloud,
  notes: StickyNote,
};


interface Props {
  settings: DashboardSettings;
  editing: boolean;
  onToggleEditing: () => void;
  onAddWidget: (type: WidgetType) => void;
  onUpdateSettings: (patch: Partial<DashboardSettings>) => void;
  onReset: () => void;
  onExport: () => string;
  onImport: (raw: string) => boolean;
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
  const [dataText, setDataText] = useState("");
  const [status, setStatus] = useState<string | null>(null);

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
        <DropdownMenuContent align="end" className="w-60 border-border/40 bg-panel text-panel-foreground backdrop-blur-xl">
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
        {editing ? <Check className="size-[1.1rem]" /> : <Wand2 className="size-[1.05rem]" strokeWidth={1.6} />}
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
        <SheetContent className="w-[360px] overflow-y-auto border-border/40 bg-panel text-panel-foreground backdrop-blur-2xl sm:max-w-none">
          <SheetHeader>
            <SheetTitle className="text-panel-foreground">Customize</SheetTitle>
            <SheetDescription className="text-panel-foreground/60">
              Everything is saved on this device.
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-7 px-4 pb-10">
            <section className="space-y-3">
              <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
                Background
              </Label>
              <div className="flex items-center justify-between">
                <ToggleRow
                  label="New photo every visit"
                  checked={settings.rotateBackground}
                  onChange={(v) => onUpdateSettings({ rotateBackground: v })}
                />
              </div>
              <div className="grid max-h-44 grid-cols-5 gap-2 overflow-y-auto pr-1">
                <button
                  type="button"
                  title="Default"
                  onClick={() => {
                    setBgInput("");
                    onUpdateSettings({ backgroundUrl: null });
                  }}
                  className={cn(
                    "h-11 rounded-lg border border-panel-foreground/15 transition-transform hover:scale-105",
                    !settings.backgroundUrl && "ring-2 ring-panel-foreground/70",
                  )}
                  style={{ backgroundImage: "linear-gradient(140deg,#f5c98a,#7d9db1)" }}
                />
                {BACKGROUNDS.map((url, i) => (
                  <button
                    key={url}
                    type="button"
                    title={`Nature ${i + 1}`}
                    onClick={() => {
                      setBgInput(url);
                      onUpdateSettings({ backgroundUrl: url });
                    }}
                    className={cn(
                      "h-11 rounded-lg border border-panel-foreground/15 bg-cover bg-center transition-transform hover:scale-105",
                      settings.backgroundUrl === url && "ring-2 ring-panel-foreground/70",
                    )}
                    style={{ backgroundImage: `url(${thumb(url)})` }}
                  />
                ))}
              </div>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  const url = randomBackground();
                  setBgInput(url);
                  onUpdateSettings({ backgroundUrl: url });
                }}
              >
                Shuffle photo
              </Button>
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
            </section>

            <section className="space-y-4">
              <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
                Colours
              </Label>
              <p className="text-[0.72rem] leading-relaxed text-panel-foreground/55">
                These colours apply everywhere. Any widget can override them from its own settings.
              </p>
              <ThemeEditor
                scope="global"
                tokens={sanitizeTheme(settings.theme)}
                onChange={(patch) =>
                  onUpdateSettings({ theme: sanitizeTheme({ ...settings.theme, ...patch }) })
                }
              />
            </section>

            <SliderRow
              label="Overlay darkness"
              value={settings.overlay}
              min={0}
              max={0.75}
              step={0.01}
              onChange={(v) => onUpdateSettings({ overlay: v })}
            />
            <SliderRow
              label="Widget opacity"
              value={settings.widgetOpacity}
              min={0.3}
              max={1}
              step={0.02}
              onChange={(v) => onUpdateSettings({ widgetOpacity: v })}
            />
            <SliderRow
              label="Font scale"
              value={settings.fontScale}
              min={0.85}
              max={1.4}
              step={0.05}
              onChange={(v) => onUpdateSettings({ fontScale: v })}
            />

            <section className="space-y-3">
              <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
                Layout
              </Label>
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
              <ToggleRow
                label="Snap to grid"
                checked={settings.snapToGrid}
                onChange={(v) => onUpdateSettings({ snapToGrid: v })}
              />
              {settings.snapToGrid && (
                <SliderRow
                  label="Grid size"
                  value={settings.gridSize}
                  min={4}
                  max={48}
                  step={4}
                  onChange={(v) => onUpdateSettings({ gridSize: Math.round(v) })}
                />
              )}
            </section>

            <section className="space-y-3">
              <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
                Search engine
              </Label>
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
            </section>

            <section className="space-y-3">
              <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
                Temperature
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {(["celsius", "fahrenheit"] as const).map((u) => (
                  <Button
                    key={u}
                    variant={settings.tempUnit === u ? "default" : "secondary"}
                    onClick={() => onUpdateSettings({ tempUnit: u })}
                  >
                    {u === "celsius" ? "°C" : "°F"}
                  </Button>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
                Transfer setup
              </Label>
              <p className="text-[0.75rem] leading-relaxed text-panel-foreground/60">
                Copy this code to move your shortcuts, widgets and look to another browser or person —
                or paste theirs in and apply.
              </p>
              <Textarea
                value={dataText}
                onChange={(e) => {
                  setDataText(e.target.value);
                  setStatus(null);
                }}
                spellCheck={false}
                className="h-32 resize-none font-mono text-[0.68rem]"
              />
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    const text = onExport();
                    setDataText(text);
                    void navigator.clipboard?.writeText(text).then(
                      () => setStatus("Copied to clipboard"),
                      () => setStatus("Select the text above to copy"),
                    );
                  }}
                >
                  Copy
                </Button>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      const text = await navigator.clipboard.readText();
                      setDataText(text);
                      setStatus("Pasted — press Apply");
                    } catch {
                      setStatus("Paste manually into the box");
                    }
                  }}
                >
                  Paste
                </Button>
                <Button
                  onClick={() => {
                    setStatus(onImport(dataText) ? "Setup applied" : "That code isn’t valid");
                  }}
                >
                  Apply
                </Button>
              </div>
              {status && <p className="text-[0.72rem] text-panel-foreground/60">{status}</p>}
            </section>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" className="w-full text-panel-foreground/70">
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
                  <AlertDialogCancel autoFocus>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      onReset();
                      setBgInput("");
                      setStatus("Everything was reset");
                    }}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Reset Everything
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
          {label}
        </Label>
        <span className="text-[0.72rem] tabular-nums text-panel-foreground/60">
          {Math.round(value * 100)}%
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
