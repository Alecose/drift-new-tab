// Weather-reactive backgrounds.
//
// These photos are only ever used as a *temporary overlay* on top of whatever
// background the user picked. Nothing here is written to persisted settings, so
// turning the feature off restores the user's own choice instantly.

import { photoById, randomBackground } from "@/lib/backgrounds";


export type WeatherMood =
  | "clear-day"
  | "clear-night"
  | "cloudy-day"
  | "cloudy-night"
  | "fog"
  | "rain"
  | "snow"
  | "storm";

// Moods reuse photos from Drift's own licensed background library, so nothing
// here hotlinks a third-party image host.
const photo = (id: string) => photoById(id)?.url ?? randomBackground();

const MOOD_PHOTOS: Record<WeatherMood, string> = {
  "clear-day": photo("nature-17"), // bright lake and mountain
  "clear-night": photo("space-28"), // beneath the Milky Way
  "cloudy-day": photo("nature-23"), // overcast autumn mountains
  "cloudy-night": photo("space-22"), // night sky over oaks
  fog: photo("nature-14"), // sunrise haze over Lake Sylvester
  rain: photo("nature-21"), // waterfalls at dusk
  snow: photo("nature-03"), // snowy alpine resort
  storm: photo("space-18"), // aurora storm over Earth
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
