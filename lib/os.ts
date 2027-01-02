// What the apps around the journal keep, and the rules for it. Used by the page
// and by the server, so nothing odd is ever saved.

export type Reminder = {
  id: string;
  title: string;
  /** YYYY-MM-DD on the owner's own clock. */
  date: string;
  /** HH:MM, or empty for any time that day. */
  time: string;
  done: boolean;
  createdAt: string;
};
export type SavedLink = {
  id: string;
  title: string;
  url: string;
  pinned: boolean;
  createdAt: string;
};
export type Episode = {
  id: number;
  season: number;
  number: number | null;
  name: string;
  /** When it airs, in milliseconds. Null while nobody knows. */
  air: number | null;
};
export type ShowInfo = {
  id: string;
  name: string;
  poster: string;
  year: string;
  status: string;
  genre: string;
};
export type Show = ShowInfo & {
  episodes: Episode[];
  watched: number[];
  updated: number;
};
export type Question = {
  category: string;
  prompt: string;
  options: string[];
  answer: number;
};
/** One day of trivia. Older days keep only their score. */
export type TriviaDay = {
  /** The date. */
  id: string;
  score: number | null;
  deck?: Question[];
  offline?: boolean;
  answers?: number[];
};
export type GameVersion = {
  version: number;
  filename: string;
  createdAt: string;
  note: string;
  bytes: number;
  /** Pieces of the original file, and of the page that plays it. */
  source: number;
  build: number;
  /** Why it cannot be played here. Empty when it can. */
  issue: string;
};
export type Game = {
  id: string;
  title: string;
  genre: string;
  notes: string;
  active: number;
  favorite: boolean;
  lastPlayed: number;
  plays: number;
  seconds: number;
  versions: GameVersion[];
  createdAt: string;
};
export type GameSave = { id: string; save: string };
export type City = {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
};
export const pipShades = {
  Mint: '#3ff0cf',
  Pink: '#ff8cc0',
  Sun: '#ffd23f',
  Sky: '#7cc4ff',
} as const;
export type PipShade = keyof typeof pipShades;
export type Prefs = {
  id: 'home';
  name: string;
  city: City | null;
  fahrenheit: boolean;
  /** Real rain on Home's sky. */
  rain: boolean;
  pip: { name: string; shade: PipShade; hidden: boolean; treats: number };
};

export const firstPrefs: Prefs = {
  id: 'home',
  name: '',
  city: null,
  fahrenheit: false,
  rain: true,
  pip: { name: 'Pip', shade: 'Mint', hidden: false, treats: 0 },
};

export type OsItem = {
  reminder: Reminder;
  link: SavedLink;
  show: Show;
  trivia: TriviaDay;
  game: Game;
  save: GameSave;
  prefs: Prefs;
};
export type OsKind = keyof OsItem;
export const osKinds = [
  'reminder',
  'link',
  'show',
  'trivia',
  'game',
  'save',
  'prefs',
] as const satisfies OsKind[];

export const genres = [
  'Arcade',
  'Action',
  'Adventure',
  'Racing',
  'Simulation',
  'Sports',
  'Strategy',
  'Puzzle',
] as const;
export const largestGame = 15 * 1024 * 1024;
export const largestSave = 512 * 1024;
/** Letters in one piece of a file, well inside what a request may carry. */
export const pieceSize = 2_400_000;

export const isOsKind = (value: string): value is OsKind =>
  (osKinds as readonly string[]).includes(value);
export const isOsId = (value: string) => /^[\w-]{1,64}$/.test(value);

/** A web address that was typed or pasted. Nothing is looked up. */
export function webAddress(input: string) {
  const raw = input.trim();
  if (!raw || raw.length > 4096 || /[\s\\]/.test(raw)) return null;
  const whole = /^https?:\/\//i.test(raw);
  if (!whole && /^[a-z][\w+.-]*:(?!\d+(?:[/?#]|$))/i.test(raw)) return null;
  try {
    const address = new URL(whole ? raw : 'https://' + raw);
    const host = address.hostname;
    const named = /^[^.]+(\.[^.]+)*\.[^.\d][^.]*$/.test(host);
    const numbered =
      /^(https?:\/\/)?\d+(\.\d+){3}([:/?#]|$)/i.test(raw) ||
      host.startsWith('[');
    if (
      address.username ||
      address.password ||
      (!named && !numbered && host !== 'localhost')
    )
      return null;
    return address;
  } catch {
    return null;
  }
}

const isText = (value: unknown, most: number): value is string =>
  typeof value === 'string' && value.length <= most;
const isCount = (value: unknown, most = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) &&
  (value as number) >= 0 &&
  (value as number) <= most;
export const isDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === value;
};
const moment = (value: unknown) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value))
    ? new Date(value).toISOString()
    : new Date().toISOString();

export function isDeck(value: unknown): value is Question[] {
  return (
    Array.isArray(value) &&
    value.length === 5 &&
    value.every(
      (one) =>
        one &&
        isText(one.category, 160) &&
        isText(one.prompt, 1200) &&
        one.prompt &&
        Array.isArray(one.options) &&
        one.options.length === 4 &&
        new Set(one.options).size === 4 &&
        one.options.every((option: unknown) => isText(option, 500) && option) &&
        isCount(one.answer, 3),
    )
  );
}

type Loose = Record<string, unknown>;
type Cleaners = {
  [K in OsKind]: (id: string, body: Loose) => OsItem[K] | string;
};

const clean: Cleaners = {
  reminder(id, { title, date, time, done, createdAt }) {
    if (!isText(title, 140) || !title.trim())
      return 'Write what to remember, up to 140 letters.';
    if (!isDate(date)) return 'Choose a day.';
    if (time !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(time)))
      return 'Choose a time.';
    return {
      id,
      title: title.trim(),
      date,
      time: String(time),
      done: done === true,
      createdAt: moment(createdAt),
    };
  },
  link(id, { title, url, pinned, createdAt }) {
    const address = isText(url, 4096) ? webAddress(url) : null;
    if (!address) return 'That doesn’t look like a website.';
    if (!isText(title, 120)) return 'Choose a shorter name.';
    return {
      id,
      title: title.trim() || siteName(address.href),
      url: address.href,
      pinned: pinned === true,
      createdAt: moment(createdAt),
    };
  },
  show(id, body) {
    const wrong = 'Could not read this show.';
    const { name, poster, year, status, genre, updated } = body;
    const episodes = body.episodes as Episode[];
    const watched = body.watched as number[];
    if (
      !/^\d{1,12}$/.test(id) ||
      !isText(name, 300) ||
      !name.trim() ||
      !isText(year, 10) ||
      !isText(status, 60) ||
      !isText(genre, 120) ||
      !isText(poster, 300) ||
      (poster &&
        !/^https:\/\/static\.tvmaze\.com\/uploads\/[\w./-]+$/.test(poster)) ||
      !isCount(updated) ||
      !Array.isArray(episodes) ||
      episodes.length > 12_000 ||
      !Array.isArray(watched)
    )
      return wrong;
    const known = new Set<number>();
    const list: Episode[] = [];
    for (const one of episodes) {
      if (
        !one ||
        !isCount(one.id) ||
        !isCount(one.season, 9999) ||
        (one.number !== null && !isCount(one.number, 99_999)) ||
        !isText(one.name, 400) ||
        (one.air !== null && !Number.isSafeInteger(one.air)) ||
        known.has(one.id)
      )
        return wrong;
      known.add(one.id);
      list.push({
        id: one.id,
        season: one.season,
        number: one.number,
        name: one.name,
        air: one.air,
      });
    }
    return {
      id,
      name,
      poster,
      year,
      status,
      genre,
      updated: updated as number,
      episodes: list,
      watched: [...new Set(watched)].filter((one) => known.has(one)),
    };
  },
  trivia(id, { deck, offline, answers, score }) {
    const wrong = 'Could not save this round.';
    if (!isDate(id)) return wrong;
    if (deck === undefined)
      return isCount(score, 5) ? { id, score: score as number } : wrong;
    if (
      !isDeck(deck) ||
      !Array.isArray(answers) ||
      answers.length > 5 ||
      !answers.every((one) => isCount(one, 3))
    )
      return wrong;
    return {
      id,
      deck: deck.map(({ category, prompt, options, answer }) => ({
        category,
        prompt,
        options,
        answer,
      })),
      offline: offline === true,
      answers,
      score: answers.length === 5 ? scoreOf(deck, answers) : null,
    };
  },
  game(id, body) {
    const wrong = 'Could not save this game.';
    const { title, genre, notes, active } = body;
    const versions = body.versions as GameVersion[];
    if (!isText(title, 80) || !title.trim()) return 'Give the game a name.';
    if (!isText(notes, 4000)) return 'Keep the notes under 4,000 letters.';
    if (
      !genres.some((one) => one === genre) ||
      !Array.isArray(versions) ||
      !versions.length ||
      versions.length > 60 ||
      !versions.some(({ version }) => version === active)
    )
      return wrong;
    const list: GameVersion[] = [];
    for (const one of versions) {
      if (
        !one ||
        !isCount(one.version, 999) ||
        !isText(one.filename, 200) ||
        !isText(one.note, 500) ||
        !isText(one.issue, 240) ||
        !isCount(one.bytes, largestGame) ||
        !isCount(one.source, 41) ||
        !isCount(one.build, 41)
      )
        return wrong;
      list.push({
        version: one.version,
        filename: one.filename,
        createdAt: moment(one.createdAt),
        note: one.note,
        bytes: one.bytes,
        source: one.source,
        build: one.build,
        issue: one.issue,
      });
    }
    const number = (value: unknown) => (isCount(value) ? (value as number) : 0);
    return {
      id,
      title: title.trim(),
      genre: genre as string,
      notes,
      active: active as number,
      favorite: body.favorite === true,
      lastPlayed: number(body.lastPlayed),
      plays: number(body.plays),
      seconds: number(body.seconds),
      versions: list,
      createdAt: moment(body.createdAt),
    };
  },
  save(id, { save }) {
    return isText(save, largestSave) && readSave(save)
      ? { id, save }
      : 'A game can save up to 512 KB.';
  },
  prefs(id, { name, city, fahrenheit, rain, pip }) {
    if (id !== 'home' || !isText(name, 30)) return 'Choose a shorter name.';
    const place = city as City | null;
    const buddy = (pip ?? {}) as Prefs['pip'];
    const fine =
      place &&
      isText(place.name, 120) &&
      isText(place.region, 200) &&
      Math.abs(place.latitude) <= 90 &&
      Math.abs(place.longitude) <= 180;
    return {
      id: 'home',
      name: name.trim(),
      city: fine
        ? {
            name: place.name,
            region: place.region,
            latitude: place.latitude,
            longitude: place.longitude,
          }
        : null,
      fahrenheit: fahrenheit === true,
      rain: rain !== false,
      pip: {
        name:
          isText(buddy.name, 16) && buddy.name.trim()
            ? buddy.name.trim()
            : firstPrefs.pip.name,
        shade: Object.hasOwn(pipShades, String(buddy.shade))
          ? buddy.shade
          : firstPrefs.pip.shade,
        hidden: buddy.hidden === true,
        treats: isCount(buddy.treats, 1e9) ? buddy.treats : 0,
      },
    };
  },
};

/** The item as it may be saved, or a sentence about what is wrong. */
export function cleanItem<K extends OsKind>(
  kind: K,
  id: string,
  body: unknown,
): OsItem[K] | string {
  if (!isOsId(id) || !body || typeof body !== 'object')
    return 'Nothing to save.';
  return clean[kind](id, body as Loose);
}

/** A game's own storage: names and texts, nothing else. */
export function readSave(text: string): Record<string, string> | null {
  try {
    const saved: unknown = JSON.parse(text);
    return saved &&
      typeof saved === 'object' &&
      !Array.isArray(saved) &&
      Object.values(saved).every((value) => typeof value === 'string')
      ? (saved as Record<string, string>)
      : null;
  } catch {
    return null;
  }
}

export const siteHost = (url: string) =>
  new URL(url).hostname.replace(/^www\./, '');
/** Names that a capital at the front would get wrong. */
const spelled = [
  'YouTube',
  'GitHub',
  'TradingView',
  'ChatGPT',
  'LinkedIn',
  'TikTok',
  'WhatsApp',
  'PayPal',
  'GCash',
  'FTMO',
  'IMDb',
  'OpenAI',
  'MyFXBook',
  'ForexFactory',
  'StackOverflow',
];

/** A name for a site without one: example.com/shop becomes Example. */
export function siteName(url: string) {
  const host = siteHost(url);
  const parts = host.split('.');
  if (parts.length < 2 || /^[\d.]+$/.test(host) || host.startsWith('['))
    return host;
  const short = ['co', 'com', 'org', 'net', 'gov', 'edu', 'ac'];
  const at = parts.length > 2 && short.includes(parts.at(-2)!) ? -3 : -2;
  const name = parts.at(at)!;
  return (
    spelled.find((one) => one.toLowerCase() === name) ??
    name[0].toUpperCase() + name.slice(1)
  );
}

export const scoreOf = (deck: Question[], answers: number[]) =>
  answers.filter((answer, at) => deck[at]?.answer === answer).length;

export function shiftDay(date: string, days: number) {
  const day = new Date(date + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** Days in a row with a finished round, today or up to yesterday. */
export function streakOf(days: TriviaDay[], today: string) {
  const done = new Set(
    days.filter(({ score }) => score !== null).map(({ id }) => id),
  );
  let day = done.has(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (done.has(day)) {
    count += 1;
    day = shiftDay(day, -1);
  }
  return count;
}

/** The reminder "Remind me" makes for an episode. */
export const episodeReminder = (show: { id: string }, { id }: Episode) =>
  'tv-' + show.id + '-' + id;

export const episodeCode = ({ season, number }: Episode) =>
  'S' +
  String(season).padStart(2, '0') +
  (number === null ? '' : 'E' + String(number).padStart(2, '0'));

/** The next episode of each show, soonest first. */
export function nextEpisodes(shows: Show[], now: number) {
  return shows
    .flatMap((show) => {
      let next: Episode | null = null;
      for (const one of show.episodes)
        if (one.air && one.air > now && (!next || one.air < next.air!))
          next = one;
      return next ? [{ show, episode: next, at: next.air! }] : [];
    })
    .sort((a, b) => a.at - b.at);
}

export function playedFor(seconds: number) {
  if (seconds < 60) return seconds + ' sec';
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return (hours ? hours + ' h ' : '') + (minutes % 60) + ' min';
}

/** Small goals in the arcade. */
export function badges(games: Game[]) {
  return [
    { title: 'First coin', text: 'Add a game', done: games.length > 0 },
    {
      title: 'Player one',
      text: 'Play a game',
      done: games.some(({ plays }) => plays > 0),
    },
    {
      title: 'Collector',
      text: 'Keep five games',
      done: games.length >= 5,
    },
    {
      title: 'Maker',
      text: 'Add a second version of a game',
      done: games.some(({ versions }) => versions.length > 1),
    },
    {
      title: 'Power hour',
      text: 'Play for an hour in all',
      done: games.reduce((sum, { seconds }) => sum + seconds, 0) >= 3600,
    },
  ];
}
