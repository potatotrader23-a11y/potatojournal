// Real weather for Home, from Open-Meteo. Only the city's coordinates are sent.

import type { City } from './os.ts';

export type Forecast = {
  /** Which city it is for. */
  place: string;
  stamp: number;
  zone: string;
  temp: number;
  code: number;
  wind: number;
  days: {
    /** Midnight there, in milliseconds. */
    time: number;
    rise: number;
    set: number;
    high: number;
    low: number;
    code: number;
  }[];
};
export type Sky = 'clear' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

export const placeOf = ({ latitude, longitude }: City) =>
  latitude.toFixed(2) + ',' + longitude.toFixed(2);

export const forecastUrl = ({ latitude, longitude }: City) =>
  'https://api.open-meteo.com/v1/forecast?' +
  new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,weather_code,wind_speed_10m',
    daily: 'sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code',
    timezone: 'auto',
    timeformat: 'unixtime',
    forecast_days: '5',
  }).toString();

export const cityUrl = (name: string) =>
  'https://geocoding-api.open-meteo.com/v1/search?' +
  new URLSearchParams({
    name: name.trim(),
    count: '5',
    language: 'en',
    format: 'json',
  }).toString();

/** Null when the answer isn't a forecast. */
export function readForecast(
  data: unknown,
  city: City,
  stamp: number,
): Forecast | null {
  const { current, daily, timezone } = (data ?? {}) as {
    current?: Record<string, number>;
    daily?: Record<string, number[]>;
    timezone?: string;
  };
  if (!current || !daily?.time?.length || !timezone) return null;
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone });
  } catch {
    return null;
  }
  const days = daily.time.map((time, at) => ({
    time: time * 1000,
    rise: (daily.sunrise?.[at] ?? 0) * 1000,
    set: (daily.sunset?.[at] ?? 0) * 1000,
    high: daily.temperature_2m_max?.[at],
    low: daily.temperature_2m_min?.[at],
    code: daily.weather_code?.[at],
  }));
  const numbers = [
    current.temperature_2m,
    current.weather_code,
    current.wind_speed_10m,
    ...days.flatMap((day) => Object.values(day)),
  ];
  if (!numbers.every(Number.isFinite)) return null;
  return {
    place: placeOf(city),
    stamp,
    zone: timezone,
    temp: current.temperature_2m,
    code: current.weather_code,
    wind: current.wind_speed_10m,
    days,
  };
}

/** Results of a city search, best first. */
export function readCities(data: unknown): City[] {
  const { results } = (data ?? {}) as {
    results?: (City & { admin1?: string; country?: string })[];
  };
  if (!Array.isArray(results)) return [];
  return results
    .filter(
      ({ name, latitude, longitude }) =>
        name && Number.isFinite(latitude) && Number.isFinite(longitude),
    )
    .map(({ name, admin1, country, latitude, longitude }) => ({
      name,
      region: [admin1, country].filter(Boolean).join(', '),
      latitude,
      longitude,
    }));
}

/** World Meteorological Organization codes, in plain words. */
export function skyWords(code: number): [Sky, string] {
  if (code === 0) return ['clear', 'clear'];
  if (code <= 3)
    return ['cloud', ['', 'mostly clear', 'partly cloudy', 'cloudy'][code]];
  if (code <= 48) return ['fog', 'fog'];
  if (code >= 95) return ['storm', 'thunderstorms'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return ['snow', 'snow'];
  if (code < 60) return ['rain', 'drizzle'];
  return ['rain', code >= 80 ? 'showers' : 'rain'];
}

/** How it falls on the coast: 0 is dry, −1 is rain, −2 a storm. */
export function rainfall(code: number) {
  const [sky] = skyWords(code);
  return sky === 'storm' ? -2 : sky === 'rain' ? -1 : 0;
}

export const degrees = (celsius: number, fahrenheit: boolean) =>
  // No minus in front of a zero.
  (Math.round(fahrenheit ? celsius * 1.8 + 32 : celsius) || 0) + '°';

/** The day it is there now. */
export const forecastToday = ({ days }: Forecast, now: number) =>
  days.findLast(({ time }) => time <= now) ?? days[0];
