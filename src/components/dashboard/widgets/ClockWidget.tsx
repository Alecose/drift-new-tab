import { useEffect, useState } from "react";
import type { Widget } from "@/lib/dashboard-types";

export function ClockWidget({ widget }: { widget: Widget }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) return null;

  const time = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    ...(widget.config.showSeconds ? { second: "2-digit" as const } : {}),
  });

  return (
    <div className="flex h-full flex-col justify-center px-2 text-shadow-media">
      <span className="font-display text-[2.6em] leading-none tracking-tight">{time}</span>
      <span className="mt-1 text-[0.8rem] text-on-media-muted">
        {now.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
      </span>
    </div>
  );
}
