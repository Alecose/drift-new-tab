import { useEffect, useState } from "react";
import type { Widget } from "@/lib/dashboard-types";
import { WIDGET_META } from "@/lib/dashboard-types";
import { normalizeUrl } from "@/lib/site-utils";
import { TickerSearch } from "@/components/dashboard/TickerSearch";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface Props {
  widget: Widget | null;
  onClose: () => void;
  onSave: (id: string, patch: Partial<Widget>) => void;
  /** keys of tickers already on the board, e.g. `stock:AAPL` */
  takenKeys?: string[];
}


export function WidgetConfigDialog({ widget, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<Widget | null>(widget);
  const [geoBusy, setGeoBusy] = useState(false);

  useEffect(() => setDraft(widget), [widget]);

  if (!draft) return null;

  const set = (patch: Partial<Widget["config"]>) =>
    setDraft({ ...draft, config: { ...draft.config, ...patch } });

  const save = async () => {
    let config = { ...draft.config };
    if (draft.type === "embed" || draft.type === "rss") {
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
    onSave(draft.id, { config, glass: draft.glass });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="border-border/40 bg-panel text-panel-foreground backdrop-blur-xl">
        <DialogHeader>
          <DialogTitle>{WIDGET_META[draft.type].label}</DialogTitle>
          <DialogDescription className="text-panel-foreground/60">
            {WIDGET_META[draft.type].description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {draft.type === "stock" && (
            <Field label="Ticker symbol">
              <Input
                value={draft.config.symbol ?? ""}
                onChange={(e) => set({ symbol: e.target.value.toUpperCase() })}
                placeholder="AAPL"
              />
            </Field>
          )}
          {draft.type === "crypto" && (
            <Field label="Coin id" hint="CoinGecko id, e.g. bitcoin, ethereum, solana">
              <Input
                value={draft.config.coin ?? ""}
                onChange={(e) => set({ coin: e.target.value.toLowerCase() })}
                placeholder="bitcoin"
              />
            </Field>
          )}
          {(draft.type === "embed" || draft.type === "rss") && (
            <Field label={draft.type === "embed" ? "Website URL" : "Feed URL"}>
              <Input
                value={draft.config.url ?? ""}
                onChange={(e) => set({ url: e.target.value })}
                placeholder={
                  draft.type === "embed" ? "example.com" : "https://feeds.bbci.co.uk/news/rss.xml"
                }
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
            <Field label="City">
              <Input
                value={draft.config.city ?? ""}
                onChange={(e) => set({ city: e.target.value })}
                placeholder="Lisbon"
              />
            </Field>
          )}
          {draft.type === "clock" && (
            <Row label="Show seconds">
              <Switch
                checked={draft.config.showSeconds ?? false}
                onCheckedChange={(v) => set({ showSeconds: v })}
              />
            </Row>
          )}

          <Row label="Glass background">
            <Switch
              checked={draft.glass}
              onCheckedChange={(v) => setDraft({ ...draft, glass: v })}
            />
          </Row>
        </div>

        <DialogFooter>
          <Button onClick={save} disabled={geoBusy}>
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

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
