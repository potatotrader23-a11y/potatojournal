// Shows and their episodes from TVmaze. Only the title you look for and the
// shows you keep are ever asked about.

import type { Episode, Show, ShowInfo } from './os.ts';

export const showSearchUrl = (title: string) =>
  'https://api.tvmaze.com/search/shows?' +
  new URLSearchParams({ q: title.trim() }).toString();
export const episodesUrl = (id: string) =>
  `https://api.tvmaze.com/shows/${id}/episodes`;

type Loose = Record<string, unknown>;
const text = (value: unknown, most: number) =>
  typeof value === 'string' ? value.slice(0, most) : '';

export function readShows(data: unknown): ShowInfo[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap(({ show }: { show?: Loose }) => {
    const name = text(show?.name, 300).trim();
    if (!show || !Number.isSafeInteger(show.id) || !name) return [];
    const poster = (show.image as { medium?: unknown } | null)?.medium;
    return [
      {
        id: String(show.id),
        name,
        // The same rule the server keeps.
        poster:
          typeof poster === 'string' &&
          /^https:\/\/static\.tvmaze\.com\/uploads\/[\w./-]+$/.test(poster)
            ? poster
            : '',
        year: text(show.premiered, 4),
        status: text(show.status, 60),
        genre: Array.isArray(show.genres)
          ? show.genres.slice(0, 2).join(', ').slice(0, 120)
          : '',
      },
    ];
  });
}

/** Null when the answer isn't a list of episodes. */
export function readEpisodes(data: unknown): Episode[] | null {
  if (!Array.isArray(data)) return null;
  const known = new Set<number>();
  return data.flatMap((one: Loose) => {
    const { id, season, number, airstamp } = one ?? {};
    if (!Number.isSafeInteger(id) || known.has(id as number)) return [];
    known.add(id as number);
    const air = typeof airstamp === 'string' ? Date.parse(airstamp) : NaN;
    return [
      {
        id: id as number,
        season: Number.isSafeInteger(season) ? (season as number) : 0,
        number: Number.isSafeInteger(number) ? (number as number) : null,
        name: text(one.name, 400) || 'Untitled',
        air: Number.isFinite(air) ? air : null,
      },
    ];
  });
}

/** The newest schedule, without losing anything that was ticked off. */
export function withSchedule(
  info: ShowInfo,
  episodes: Episode[],
  before: Show | undefined,
  updated: number,
): Show {
  const ids = new Set(episodes.map(({ id }) => id));
  const gone =
    before?.episodes.filter(
      ({ id }) => !ids.has(id) && before.watched.includes(id),
    ) ?? [];
  return {
    id: info.id,
    name: info.name,
    poster: info.poster,
    year: info.year,
    status: info.status,
    genre: info.genre,
    episodes: [...episodes, ...gone],
    watched: before?.watched ?? [],
    updated,
  };
}

export type Season = { season: number; episodes: Episode[] };
export function seasonsOf({ episodes }: Show): Season[] {
  const seasons = new Map<number, Episode[]>();
  for (const one of episodes)
    seasons.set(one.season, [...(seasons.get(one.season) ?? []), one]);
  return [...seasons]
    .sort(([a], [b]) => a - b)
    .map(([season, list]) => ({
      season,
      episodes: list.sort(
        (a, b) =>
          (a.number ?? Infinity) - (b.number ?? Infinity) || a.id - b.id,
      ),
    }));
}

/** Where you are: the first season with something you can still watch. */
export function seasonNow(show: Show, now: number) {
  const seen = new Set(show.watched);
  const seasons = seasonsOf(show);
  return (
    seasons.find(({ episodes }) =>
      episodes.some(({ id, air }) => !seen.has(id) && (!air || air <= now)),
    ) ?? seasons.at(-1)
  )?.season;
}
