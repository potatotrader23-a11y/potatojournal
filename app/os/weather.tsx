'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import type { City } from '@/lib/os';
import {
  degrees,
  forecastToday,
  forecastUrl,
  placeOf,
  readForecast,
  skyWords,
  type Forecast,
  type Sky,
} from '@/lib/weather';
import { OsPanel } from './shared';

const key = 'potato-os-weather';
const fresh = 15 * 60_000;
/** After this long the last forecast is no longer called the weather. */
const old = 3 * 3_600_000;

function kept(city: City | null): Forecast | null {
  if (!city) return null;
  try {
    const saved = JSON.parse(
      localStorage.getItem(key) ?? 'null',
    ) as Forecast | null;
    return saved?.place === placeOf(city) ? saved : null;
  } catch {
    return null;
  }
}

/** Public data only: no cookies, and no word about where it is used. */
export async function publicJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error('Unavailable');
  return response.json();
}

export function useWeather(city: City | null) {
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const place = city && placeOf(city);

  const refresh = useEffectEvent(async () => {
    if (!city) return setForecast(null);
    const last = kept(city);
    setNow(Date.now());
    setForecast(last);
    if (last && Date.now() - last.stamp < fresh) return;
    try {
      const next = readForecast(
        await publicJson(forecastUrl(city)),
        city,
        Date.now(),
      );
      if (!next) return;
      localStorage.setItem(key, JSON.stringify(next));
      setForecast(next);
      setNow(Date.now());
    } catch {
      // The last forecast stays until it is too old to be true.
    }
  });

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const again = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(again, fresh);
    document.addEventListener('visibilitychange', again);
    window.addEventListener('online', again);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener('online', again);
    };
    // The city is the same as long as its place is.
  }, [place]);

  return forecast && now - forecast.stamp < old ? forecast : null;
}

const art: Record<Sky, string> = {
  clear:
    'M16 9A7 7 0 1 0 16 23A7 7 0 1 0 16 9M16 2V5M16 27V30M2 16H5M27 16H30M6 6L8 8M24 24L26 26M26 6L24 8M8 24L6 26',
  cloud:
    'M10 24H23A6 6 0 0 0 23.5 12A8 8 0 0 0 8.500 13A5.600 5.600 0 0 0 10 24',
  fog: 'M6 10H26M4 16H22M10 22H28',
  rain: 'M10 19H23A5.500 5.500 0 0 0 23.500 8A7.500 7.500 0 0 0 9 9A5.200 5.200 0 0 0 10 19M11 23L9 28M17 23L15 28M23 23L21 28',
  snow: 'M10 19H23A5.500 5.500 0 0 0 23.500 8A7.500 7.500 0 0 0 9 9A5.200 5.200 0 0 0 10 19M10 25H10.1M16 25H16.1M22 25H22.1M13 29H13.1M19 29H19.1',
  storm:
    'M10 19H23A5.500 5.500 0 0 0 23.500 8A7.500 7.500 0 0 0 9 9A5.200 5.200 0 0 0 10 19M17 16L12 24H18L14 30',
};

export function SkyIcon({ code }: { code: number }) {
  const [sky, words] = skyWords(code);
  return (
    <svg
      className="os-sky"
      data-sky={sky}
      viewBox="0 0 32 32"
      aria-label={words}
    >
      <title>{words}</title>
      <path d={art[sky]} />
    </svg>
  );
}

export function WeatherPanel({
  city,
  forecast,
  fahrenheit,
  settings,
  close,
}: {
  city: City;
  forecast: Forecast;
  fahrenheit: boolean;
  /** Opens Home's settings, where the city is. */
  settings: () => void;
  close: () => void;
}) {
  const show = (stamp: number, options: Intl.DateTimeFormatOptions) =>
    stamp
      ? new Intl.DateTimeFormat('en-US', {
          timeZone: forecast.zone,
          ...options,
        }).format(stamp)
      : '–';
  const clock = { hour: 'numeric', minute: '2-digit' } as const;
  const [now] = useState(() => Date.now());
  const today = forecastToday(forecast, now);
  const words = skyWords(forecast.code)[1];
  return (
    <OsPanel title={city.name} note={city.region || undefined} close={close}>
      <p className="os-weather-now">
        <SkyIcon code={forecast.code} />
        <strong>{degrees(forecast.temp, fahrenheit)}</strong>
        <span>
          {words[0].toUpperCase() + words.slice(1)}
          <small>Wind {Math.round(forecast.wind)} km/h</small>
        </span>
      </p>
      <p className="os-weather-sun">
        Sunrise {show(today.rise, clock)}, sunset {show(today.set, clock)}
      </p>
      <ol className="os-weather-days">
        {forecast.days.map((day) => (
          <li key={day.time}>
            {day === today ? 'Today' : show(day.time, { weekday: 'short' })}
            <SkyIcon code={day.code} />
            <b>{degrees(day.high, fahrenheit)}</b>
            <small>{degrees(day.low, fahrenheit)}</small>
          </li>
        ))}
      </ol>
      <button type="button" className="finance-quiet" onClick={settings}>
        Change city
      </button>
      <p className="os-credit">
        Weather from{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>
        , updated {show(forecast.stamp, clock)}
      </p>
    </OsPanel>
  );
}
