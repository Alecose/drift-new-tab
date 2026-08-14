import { useEffect, useState } from "react";

export function ClockStrip() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(id);
  }, []);

  if (!now) return null;

  return (
    <div className="text-shadow-media">
      <div className="font-display text-[2.1em] leading-none tracking-tight text-on-media">
        {now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
      </div>
      <div className="mt-1 text-[0.75rem] uppercase tracking-[0.18em] text-on-media-muted">
        {now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
      </div>
    </div>
  );
}
