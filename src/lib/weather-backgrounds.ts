// Weather-reactive backgrounds.
//
// These photos are only ever used as a *temporary overlay* on top of whatever
// background the user picked. Nothing here is written to persisted settings, so
// turning the feature off restores the user's own choice instantly.

export type WeatherMood =
  | "clear-day"
  | "clear-night"
  | "cloudy-day"
  | "cloudy-night"
  | "fog"
  | "rain"
  | "snow"
  | "storm";

const photo = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=2400&q=80`;

const MOOD_PHOTOS: Record<WeatherMood, string> = {
  "clear-day": photo("photo-1472214103451-9374bd1c798e"), // sunlit valley
  "clear-night": photo("photo-1519681393784-d120267933ba"), // starry mountain
  "cloudy-day": photo("photo-1470071459604-3b5ec3a7fe05"), // foggy peaks
  "cloudy-night": photo("photo-1500534314209-a25ddb2bd429"), // misty lake
  fog: photo("photo-1502082553048-f009c37129b9"), // birch forest haze
  rain: photo("photo-1433086966358-54859d0ed716"), // waterfall, wet stone
  snow: photo("photo-1464822759023-fed622ff2c3b"), // alpine ridge
  storm: photo("photo-1470252649378-9c29740c9fa8"), // dramatic sky
};

/** Maps an Open-Meteo WMO weather code plus day/night to a background mood. */
export function weatherMood(code: number, isDay: boolean): WeatherMood {
  if (code >= 95) return "storm";
  if (code >= 71 && code <= 77) return "snow";
  if (code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code === 45 || code === 48) return "fog";
  if (code <= 1) return isDay ? "clear-day" : "clear-night";
  return isDay ? "cloudy-day" : "cloudy-night";
}

export const moodBackground = (mood: WeatherMood) => MOOD_PHOTOS[mood];

export const MOOD_LABELS: Record<WeatherMood, string> = {
  "clear-day": "Clear day",
  "clear-night": "Clear night",
  "cloudy-day": "Cloudy day",
  "cloudy-night": "Cloudy night",
  fog: "Fog",
  rain: "Rain",
  snow: "Snow",
  storm: "Storm",
};
