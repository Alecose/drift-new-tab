import { useEffect, useState } from "react";
import type { Widget } from "@/lib/dashboard-types";
import { WIDGET_META } from "@/lib/dashboard-types";
import { isValidHttpsUrl, looksLikeHtml, normalizeHttpsUrl, normalizeUrl } from "@/lib/site-utils";
import { TickerSearch } from "@/components/dashboard/TickerSearch";
import { ThemeEditor } from "@/components/dashboard/ThemeEditor";
import { mergeTheme, sanitizeOverride, type ThemeTokens } from "@/lib/theme";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TIMEZONES, localTimezone } from "@/lib/timezones";

interface Props {
  widget: Widget | null;
  /** resolved global theme, used as the base for per-widget overrides */
  globalTheme: ThemeTokens;
  onClose: () => void;
  onSave: (id: string, patch: Partial<Widget>) => void;
  /** keys of tickers already on the board, e.g. `stock:AAPL` */
  takenKeys?: string[];
}


export function WidgetConfigDialog({
  widget,
  globalTheme,
  onClose,
  onSave,
  takenKeys = [],
}: Props) {
  const [draft, setDraft] = useState<Widget | null>(widget);
  const [geoBusy, setGeoBusy] = useState(false);

  useEffect(() => setDraft(widget), [widget]);

  if (!draft) return null;

  const set = (patch: Partial<Widget["config"]>) =>
    setDraft({ ...draft, config: { ...draft.config, ...patch } });

  /** "This device" means: store no timezone at all. */
  const clearTimezone = () => {
    const config = { ...draft.config };
    delete config.timezone;
    setDraft({ ...draft, config });
  };

  /** The Website widget accepts either a URL or pasted HTML in one field. */
  const embedValue = draft.config.url ?? draft.config.html ?? "";
  const embedIsHtml = looksLikeHtml(embedValue);
  const embedUrlInvalid =
    draft.type === "embed" &&
    Boolean(embedValue.trim()) &&
    !embedIsHtml &&
    !isValidHttpsUrl(embedValue);

  const save = async () => {
    let config = { ...draft.config };
    if (draft.type === "embed") {
      if (embedIsHtml) {
        config.html = embedValue;
        delete config.url;
      } else {
        delete config.html;
        const normalized = normalizeHttpsUrl(embedValue);
        if (normalized) config.url = normalized;
        else delete config.url;
      }
    } else if (draft.type === "rss") {
      if (config.url) config.url = normalizeUrl(config.url);
      else delete config.url;
    }
    if (draft.type === "weather" && config.city) {
      setGeoBusy(true);
      try {
        const res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(config.city)}&count=1`,
        );
        const json = (await res.json()) as {
          results?: Array<{ latitude: number; longitude: number; name: string }>;
        };
        const hit = json.results?.[0];
        if (hit) config = { ...config, latitude: hit.latitude, longitude: hit.longitude, city: hit.name };
      } catch {
        /* keep previous coordinates */
      }
      setGeoBusy(false);
    }
    onSave(draft.id, {
      config,
      glass: draft.glass,
      type: draft.type,
      theme: draft.theme ?? null,
    });
    onClose();
  };

  const isTicker = draft.type === "stock" || draft.type === "crypto";
  const tickerValue =
    draft.type === "crypto" ? (draft.config.coin ?? "") : (draft.config.symbol ?? "");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto border-border/40 bg-panel text-panel-foreground backdrop-blur-xl">
        <DialogHeader>
          <DialogTitle>{WIDGET_META[draft.type].label}</DialogTitle>
          <DialogDescription className="text-panel-foreground/60">
            {WIDGET_META[draft.type].description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isTicker && (
            <Field
              label="Find a ticker"
              hint={
                tickerValue
                  ? `Currently tracking ${draft.type === "crypto" ? tickerValue.replace(/-/g, " ") : tickerValue.toUpperCase()} · use ↑ ↓ and Enter to pick another`
                  : "Search by company or coin name, or by symbol"
              }
            >
              <TickerSearch
                kind={draft.type === "crypto" ? "crypto" : "stock"}
                value={tickerValue}
                takenKeys={takenKeys}
                onSelect={(s) => {
                  if (s.kind === "crypto") {
                    setDraft({
                      ...draft,
                      type: "crypto",
                      config: { ...draft.config, coin: s.value },
                    });
                  } else {
                    setDraft({
                      ...draft,
                      type: "stock",
                      config: { ...draft.config, symbol: s.value.toUpperCase() },
                    });
                  }
                }}
              />
            </Field>
          )}

          {draft.type === "embed" && (
            <Field
              label="Website URL or embed code"
              hint="Paste an https:// address, or paste HTML / embed code (e.g. a YouTube <iframe>) to render it directly."
            >
              <Textarea
                value={embedValue}
                onChange={(e) => set({ url: e.target.value, html: undefined })}
                placeholder="https://example.com  —  or  <iframe src=…></iframe>"
                spellCheck={false}
                className="min-h-[72px] resize-y font-mono text-[0.72rem]"
              />
              {embedUrlInvalid && (
                <p className="mt-1 text-xs text-destructive">
                  Enter a valid https:// website address, or paste HTML embed code.
                </p>
              )}
            </Field>
          )}
          {draft.type === "rss" && (
            <Field label="Feed URL">
              <Input
                value={draft.config.url ?? ""}
                onChange={(e) => set({ url: e.target.value })}
                placeholder="https://feeds.bbci.co.uk/news/rss.xml"
              />
            </Field>
          )}
          {(draft.type === "embed" || draft.type === "rss") && (
            <Field label="Title (optional)">
              <Input
                value={draft.config.title ?? ""}
                onChange={(e) => set({ title: e.target.value })}
                placeholder="My feed"
              />
            </Field>
          )}
          {draft.type === "weather" && (
            <>
              <Field label="City" hint="Each Weather widget keeps its own location and unit.">
                <Input
                  value={draft.config.city ?? ""}
                  onChange={(e) => set({ city: e.target.value })}
                  placeholder="Lisbon"
                />
              </Field>
              <Field label="Temperature unit">
                <div className="grid grid-cols-2 gap-2">
                  {(["celsius", "fahrenheit"] as const).map((u) => (
                    <Button
                      key={u}
                      type="button"
                      variant={(draft.config.unit ?? "celsius") === u ? "default" : "secondary"}
                      onClick={() => set({ unit: u })}
                    >
                      {u === "celsius" ? "°C" : "°F"}
                    </Button>
                  ))}
                </div>
              </Field>
              <Row
                label="Weather-reactive background"
                hint="Temporarily matches the page background to current conditions and day or night. Your saved background comes back when this is off."
              >
                <Switch
                  aria-label="Weather-reactive background"
                  checked={draft.config.reactiveBackground ?? false}
                  onCheckedChange={(v) => set({ reactiveBackground: v })}
                />
              </Row>
            </>
          )}
          {draft.type === "clock" && (
            <>
              <Row label="24-hour time" hint="Off shows a 12-hour clock with AM/PM.">
                <Switch
                  checked={!(draft.config.hour12 ?? false)}
                  onCheckedChange={(v) => set({ hour12: !v })}
                />
              </Row>
              <Row label="Show seconds">
                <Switch
                  checked={draft.config.showSeconds ?? false}
                  onCheckedChange={(v) => set({ showSeconds: v })}
                />
              </Row>
              <Row label="Show date">
                <Switch
                  checked={draft.config.showDate ?? true}
                  onCheckedChange={(v) => set({ showDate: v })}
                />
              </Row>
              <Field label="Timezone">
                <Select
                  value={draft.config.timezone ?? "local"}
                  onValueChange={(v) =>
                    v === "local" ? clearTimezone() : set({ timezone: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem value="local">This device ({localTimezone()})</SelectItem>
                    {TIMEZONES.map((z) => (
                      <SelectItem key={z} value={z}>
                        {z.replace(/_/g, " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={`Text size · ${Math.round((draft.config.clockScale ?? 1) * 100)}%`}>
                <Slider
                  value={[draft.config.clockScale ?? 1]}
                  min={0.6}
                  max={2.2}
                  step={0.05}
                  onValueChange={([v]) => set({ clockScale: v ?? 1 })}
                />
              </Field>
              <Field label="Alignment">
                <div className="grid grid-cols-3 gap-2">
                  {(["left", "center", "right"] as const).map((a) => (
                    <Button
                      key={a}
                      type="button"
                      variant={(draft.config.align ?? "left") === a ? "default" : "secondary"}
                      onClick={() => set({ align: a })}
                    >
                      {a[0]!.toUpperCase() + a.slice(1)}
                    </Button>
                  ))}
                </div>
              </Field>
            </>
          )}

          <Row label="Glass background">
            <Switch
              checked={draft.glass}
              onCheckedChange={(v) => setDraft({ ...draft, glass: v })}
            />
          </Row>

          <div className="space-y-3 rounded-lg border border-panel-foreground/12 p-3">
            <div className="flex items-center justify-between">
              <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
                Colours
              </Label>
              <Switch
                aria-label="Override global colours"
                checked={Boolean(draft.theme)}
                onCheckedChange={(v) =>
                  setDraft({ ...draft, theme: v ? { ...globalTheme } : null })
                }
              />
            </div>
            {draft.theme ? (
              <ThemeEditor
                scope="widget"
                tokens={mergeTheme(globalTheme, draft.theme)}
                overridden={Object.keys(draft.theme) as Array<keyof typeof globalTheme>}
                onChange={(patch) =>
                  setDraft({
                    ...draft,
                    theme: sanitizeOverride({ ...(draft.theme ?? {}), ...patch }),
                  })
                }
                onResetToken={(key) => {
                  const next = { ...(draft.theme ?? {}) };
                  delete next[key];
                  setDraft({ ...draft, theme: sanitizeOverride(next) });
                }}
                onResetAll={() => setDraft({ ...draft, theme: null })}
              />
            ) : (
              <p className="text-[0.72rem] text-panel-foreground/50">
                Following the global theme. Turn this on to give only this widget its own colours.
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button onClick={save} disabled={geoBusy || embedUrlInvalid}>
            {geoBusy ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-[0.72rem] text-panel-foreground/50">{hint}</p>}
    </div>
  );
}

function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <Label>{label}</Label>
        {hint && (
          <p className="mt-1 text-[0.7rem] leading-snug text-panel-foreground/50">{hint}</p>
        )}
      </div>
      {children}
    </div>
  );
}
