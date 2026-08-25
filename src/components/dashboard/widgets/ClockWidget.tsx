import { useEffect, useMemo, useState } from "react";
import type { Widget } from "@/lib/dashboard-types";
import { cn } from "@/lib/utils";

/** Falls back to the browser zone when a stored timezone is no longer valid. */
function safeZone(zone?: string) {
  if (!zone) return undefined;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return undefined;
  }
}

export function ClockWidget({ widget }: { widget: Widget }) {
  const cfg = widget.config;
  const showSeconds = cfg.showSeconds ?? false;
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), showSeconds ? 1000 : 15_000);
    return () => clearInterval(id);
  }, [showSeconds]);

  const zone = safeZone(cfg.timezone);
  const hour12 = cfg.hour12 ?? false;
  const scale = Math.min(Math.max(cfg.clockScale ?? 1, 0.6), 2.2);
  const align = cfg.align ?? "left";

  const timeFmt = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        hour: hour12 ? "numeric" : "2-digit",
        minute: "2-digit",
        hour12,
        ...(showSeconds ? { second: "2-digit" as const } : {}),
        ...(zone ? { timeZone: zone } : {}),
      }),
    [hour12, showSeconds, zone],
  );

  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        ...(zone ? { timeZone: zone } : {}),
      }),
    [zone],
  );

  // Server render and first paint stay identical; the clock fills in on mount.
  if (!now) return <div className="h-full" aria-hidden />;

  const zoneLabel = zone ? zone.split("/").pop()?.replace(/_/g, " ") : null;

  return (
    <div
      className={cn(
        "flex h-full flex-col justify-center px-2 text-shadow-media",
        align === "center" && "items-center text-center",
        align === "right" && "items-end text-right",
      )}
    >
      <span
        className="font-display leading-none tracking-tight tabular-nums"
        style={{ fontSize: `${(2.6 * scale).toFixed(2)}em` }}
      >
        {timeFmt.format(now)}
      </span>
      {(cfg.showDate ?? true) && (
        <span className="mt-1 text-[0.8rem] text-on-media-muted">{dateFmt.format(now)}</span>
      )}
      {zoneLabel && (
        <span className="mt-0.5 text-[0.7rem] text-on-media-subtle">{zoneLabel}</span>
      )}
    </div>
  );
}
