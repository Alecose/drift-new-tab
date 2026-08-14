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
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ICONS: Record<WidgetType, typeof Clock> = {
  stock: BarChart3,
  crypto: Bitcoin,
  embed: Globe,
  rss: Newspaper,
  clock: Clock,
  weather: Cloud,
  notes: StickyNote,
};

const PRESETS = [
  { label: "Default", url: "" },
  { label: "Dunes", url: "https://images.unsplash.com/photo-1509316785289-025f5b846b35?w=2400&q=80" },
  { label: "Coast", url: "https://images.unsplash.com/photo-1505144808419-1957a94ca61e?w=2400&q=80" },
  { label: "Alpine", url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=2400&q=80" },
  { label: "Night", url: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=2400&q=80" },
];

interface Props {
  settings: DashboardSettings;
  editing: boolean;
  onToggleEditing: () => void;
  onAddWidget: (type: WidgetType) => void;
  onUpdateSettings: (patch: Partial<DashboardSettings>) => void;
  onReset: () => void;
}

export function ControlDock({
  settings,
  editing,
  onToggleEditing,
  onAddWidget,
  onUpdateSettings,
  onReset,
}: Props) {
  const [bgInput, setBgInput] = useState(settings.backgroundUrl ?? "");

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
              <div className="grid grid-cols-5 gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    title={p.label}
                    onClick={() => {
                      setBgInput(p.url);
                      onUpdateSettings({ backgroundUrl: p.url || null });
                    }}
                    className={cn(
                      "h-12 rounded-lg border border-panel-foreground/15 bg-cover bg-center transition-transform hover:scale-105",
                      (settings.backgroundUrl ?? "") === p.url && "ring-2 ring-panel-foreground/70",
                    )}
                    style={
                      p.url
                        ? { backgroundImage: `url(${p.url}&w=200)` }
                        : { backgroundImage: "linear-gradient(140deg,#f5c98a,#7d9db1)" }
                    }
                  />
                ))}
              </div>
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

            <Button variant="ghost" onClick={onReset} className="w-full text-panel-foreground/70">
              Reset everything
            </Button>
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
