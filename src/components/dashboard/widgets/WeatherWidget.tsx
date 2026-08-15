import { useQuery } from "@tanstack/react-query";
import { Cloud, CloudRain, CloudSnow, Sun, CloudSun, Zap } from "lucide-react";
import type { Widget } from "@/lib/dashboard-types";

const icon = (code: number) => {
  if (code === 0) return Sun;
  if (code <= 2) return CloudSun;
  if (code <= 3 || code === 45 || code === 48) return Cloud;
  if (code >= 71 && code <= 77) return CloudSnow;
  if (code >= 95) return Zap;
  return CloudRain;
};

const describe = (code: number) => {
  if (code === 0) return "Clear";
  if (code <= 2) return "Mostly clear";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Showers";
  if (code >= 95) return "Thunderstorm";
  return "Cloudy";
};

export function WeatherWidget({
  widget,
  unit = "celsius",
}: {
  widget: Widget;
  unit?: "celsius" | "fahrenheit";
}) {
  const lat = widget.config.latitude ?? 37.7749;
  const lon = widget.config.longitude ?? -122.4194;
  const city = widget.config.city ?? "Current location";

  const { data, isPending, isError } = useQuery({
    queryKey: ["weather", lat, lon, unit],
    queryFn: async () => {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&temperature_unit=${unit}`,
      );
      if (!res.ok) throw new Error("weather unavailable");
      const json = (await res.json()) as {
        current: { temperature_2m: number; weather_code: number };
      };
      return json.current;
    },
    refetchInterval: 15 * 60_000,
    staleTime: 5 * 60_000,
  });

  if (isPending) {
    return (
      <div className="flex h-full items-center px-2">
        <div className="h-6 w-24 animate-pulse rounded-full bg-on-media-subtle" />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="flex h-full items-center px-2 text-sm text-on-media-muted text-shadow-media">
        Weather unavailable
      </div>
    );
  }

  const Icon = icon(data.weather_code);

  return (
    <div className="flex h-full items-center gap-3 px-2 text-shadow-media">
      <Icon className="size-8 shrink-0 text-on-media" strokeWidth={1.3} />
      <div className="min-w-0">
        <div className="font-display text-[1.9em] leading-none">
          {Math.round(data.temperature_2m)}°
        </div>
        <div className="truncate text-[0.78rem] text-on-media-muted">
          {describe(data.weather_code)} · {city}
        </div>
      </div>
    </div>
  );
}
