import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Cloud, CloudRain, CloudSnow, Sun, CloudSun, Zap, RefreshCw } from "lucide-react";
import type { Widget } from "@/lib/dashboard-types";
import { readRaw, writeRaw } from "@/lib/storage";

export interface WeatherReading {
  temperature: number;
  code: number;
  isDay: boolean;
  /** epoch ms when this reading was fetched */
  at: number;
}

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

const cacheKey = (lat: number, lon: number, unit: string) =>
  `drift-weather-${lat.toFixed(2)}-${lon.toFixed(2)}-${unit}`;

export function WeatherWidget({
  widget,
  fallbackUnit = "celsius",
  onReading,
}: {
  widget: Widget;
  /** used only when the widget has no unit of its own yet */
  fallbackUnit?: "celsius" | "fahrenheit";
  onReading?: (reading: WeatherReading | null) => void;
}) {
  const lat = widget.config.latitude ?? 37.7749;
  const lon = widget.config.longitude ?? -122.4194;
  const city = widget.config.city ?? "Current location";
  const unit = widget.config.unit ?? fallbackUnit;
  const key = cacheKey(lat, lon, unit);

  /** last good reading, survives reloads so the widget is never blank. */
  const [cached, setCached] = useState<WeatherReading | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const raw = await readRaw(key);
        if (!raw || !alive) return;
        const parsed = JSON.parse(raw) as WeatherReading;
        if (typeof parsed?.temperature === "number") setCached(parsed);
      } catch {
        /* ignore unreadable cache */
      }
    })();
    return () => {
      alive = false;
    };
  }, [key]);

  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ["weather", lat, lon, unit],
    queryFn: async (): Promise<WeatherReading> => {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day&temperature_unit=${unit}`,
      );
      if (!res.ok) throw new Error("weather unavailable");
      const json = (await res.json()) as {
        current?: { temperature_2m: number; weather_code: number; is_day?: number };
      };
      const cur = json.current;
      if (!cur || typeof cur.temperature_2m !== "number") throw new Error("weather unavailable");
      const reading: WeatherReading = {
        temperature: cur.temperature_2m,
        code: cur.weather_code ?? 3,
        isDay: cur.is_day !== 0,
        at: Date.now(),
      };
      void writeRaw(key, JSON.stringify(reading));
      return reading;
    },
    retry: 2,
    refetchInterval: 15 * 60_000,
    staleTime: 5 * 60_000,
  });

  const reading = data ?? cached;

  // Publish conditions for the weather-reactive background, without ever
  // touching the user's saved background choice.
  const reactive = widget.config.reactiveBackground ?? false;
  const publish = useRef(onReading);
  publish.current = onReading;
  useEffect(() => {
    publish.current?.(reactive && reading ? reading : null);
    return () => publish.current?.(null);
  }, [reactive, reading?.code, reading?.isDay, reading?.at]);

  if (!reading) {
    if (isError) {
      return (
        <div className="flex h-full flex-col justify-center gap-1 px-2 text-shadow-media">
          <span className="truncate text-[0.9rem] text-on-media">{city}</span>
          <span className="text-[0.74rem] text-on-media-muted">Weather unavailable</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-1 flex w-fit items-center gap-1.5 text-[0.72rem] text-on-media-muted transition-opacity hover:opacity-80"
          >
            <RefreshCw className={isFetching ? "size-3 animate-spin" : "size-3"} />
            Try again
          </button>
        </div>
      );
    }
    return (
      <div className="flex h-full items-center px-2">
        <div className="h-6 w-24 animate-pulse rounded-full bg-on-media-subtle" />
      </div>
    );
  }

  const Icon = icon(reading.code);
  const stale = isError || Date.now() - reading.at > 60 * 60_000;

  return (
    <div className="flex h-full items-center gap-3 px-2 text-shadow-media">
      <Icon className="size-8 shrink-0 text-on-media" strokeWidth={1.3} />
      <div className="min-w-0">
        <div className="font-display text-[1.9em] leading-none">
          {Math.round(reading.temperature)}°{unit === "celsius" ? "C" : "F"}
        </div>
        <div className="truncate text-[0.78rem] text-on-media-muted">
          {describe(reading.code)} · {city}
        </div>
        {stale && (
          <div className="truncate text-[0.68rem] text-on-media-subtle">
            Last known reading · offline
          </div>
        )}
      </div>
    </div>
  );
}
