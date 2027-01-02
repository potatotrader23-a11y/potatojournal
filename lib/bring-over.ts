// Reads a grandOs workspace, or a Potato OS backup, on this device. Only the
// tables named here are ever opened: never the vault, documents, private links
// or the old finance entries.

import type { Database, SqlJs, SqlValue } from 'sql.js';
import {
  cleanItem,
  type Game,
  type GameVersion,
  type OsItem,
  type Reminder,
  type SavedLink,
  type Show,
  type TriviaDay,
} from './os.ts';

export type BroughtGame = {
  game: Game;
  save: string;
  files: (version: number) => { source: Uint8Array; html: string };
};
export type Brought = {
  name: string;
  reminders: Reminder[];
  links: SavedLink[];
  shows: Show[];
  trivia: TriviaDay[];
  games: BroughtGame[];
  /** Things that could not be read. */
  skipped: number;
  close: () => void;
};
/** What is already here. */
export type Mine = {
  reminders: Reminder[];
  links: SavedLink[];
  shows: Show[];
  trivia: TriviaDay[];
  games: Game[];
};

type Row = Record<string, SqlValue>;
function rows(db: Database, sql: string, values: SqlValue[] = []): Row[] {
  let statement;
  try {
    statement = db.prepare(sql);
  } catch {
    // An older workspace may not have this table yet.
    return [];
  }
  try {
    statement.bind(values);
    const found: Row[] = [];
    while (statement.step()) found.push(statement.getAsObject());
    return found;
  } finally {
    statement.free();
  }
}
const json = (value: unknown) => {
  try {
    return JSON.parse(String(value)) as Record<string, unknown>;
  } catch {
    return null;
  }
};
const when = (value: unknown) =>
  new Date(Number(value) || Date.now()).toISOString();

/** Keeps what passes the same rules as everything else that is saved. */
function sift<K extends 'reminder' | 'link' | 'show' | 'trivia'>(
  kind: K,
  list: unknown[],
  skip: () => void,
) {
  return list.flatMap((one) => {
    const id = (one as { id?: unknown } | null)?.id;
    const item = typeof id === 'string' ? cleanItem(kind, id, one) : '';
    if (typeof item !== 'string') return [item as OsItem[K]];
    skip();
    return [];
  });
}

export function readWorkspace(
  { Database }: SqlJs,
  bytes: Uint8Array,
  today: string,
): Brought {
  const db = new Database(bytes);
  let skipped = 0;
  const skip = () => {
    skipped += 1;
  };
  const stamp = new Date().toISOString();

  const reminders = sift(
    'reminder',
    rows(db, 'SELECT id, title, date, time, done FROM reminders').map(
      (row) => ({ ...row, done: row.done === 1, createdAt: stamp }),
    ),
    skip,
  );
  const links = sift(
    'link',
    rows(db, 'SELECT id, title, url, pinned FROM links').map((row) => ({
      ...row,
      pinned: row.pinned === 1,
      createdAt: stamp,
    })),
    skip,
  );
  const shows = sift(
    'show',
    rows(db, 'SELECT id, details FROM tv_series').map((row) => {
      const show = json(row.details);
      return (
        show && {
          ...show,
          id: String(row.id),
          genre:
            typeof show.genre === 'string'
              ? show.genre.replaceAll(' · ', ', ')
              : '',
        }
      );
    }),
    skip,
  );
  const trivia = sift(
    'trivia',
    rows(db, 'SELECT date, round, score FROM daily_trivia').flatMap(
      ({ date, round, score }) =>
        date === today
          ? [{ ...json(round), id: date as unknown }]
          : score === null
            ? []
            : [{ id: date as unknown, score }],
    ),
    skip,
  );

  const games = rows(
    db,
    'SELECT id, title, genre, notes, active, favorite, lastPlayed, plays, seconds, created, save FROM arcade_games',
  ).flatMap((row) => {
    const id = String(row.id);
    const versions = rows(
      db,
      'SELECT version, filename, created, note, length(source) AS bytes, issue FROM arcade_versions WHERE game = ? ORDER BY version',
      [id],
    ).map(
      (one) =>
        ({
          version: one.version,
          filename: one.filename,
          createdAt: when(one.created),
          note: one.note,
          bytes: one.bytes,
          source: 0,
          build: 0,
          issue: one.issue,
        }) as GameVersion,
    );
    const game = cleanItem('game', id, {
      ...row,
      favorite: row.favorite === 1,
      createdAt: when(row.created),
      versions,
    });
    if (typeof game === 'string') {
      skip();
      return [];
    }
    return [
      {
        game,
        save: typeof row.save === 'string' ? row.save : '{}',
        files(version: number) {
          const [file] = rows(
            db,
            'SELECT source, html FROM arcade_versions WHERE game = ? AND version = ?',
            [id, version],
          );
          return {
            source: file.source as Uint8Array,
            html: String(file.html ?? ''),
          };
        },
      },
    ];
  });

  const [profile] = rows(db, 'SELECT name FROM profile WHERE id = 1');
  return {
    name: String(profile?.name ?? '').slice(0, 30),
    reminders,
    links,
    shows,
    trivia,
    games,
    skipped,
    close: () => db.close(),
  };
}

/** A backup made here. It has no game files, so games are not in it. */
export function readBackup(text: string): Brought | null {
  const data = json(text);
  if (data?.potatoOs !== 1) return null;
  let skipped = 0;
  const skip = () => {
    skipped += 1;
  };
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  return {
    name: '',
    reminders: sift('reminder', list(data.reminders), skip),
    links: sift('link', list(data.links), skip),
    shows: sift('show', list(data.shows), skip),
    trivia: sift('trivia', list(data.trivia), skip),
    games: [],
    skipped,
    close: () => {},
  };
}

/** Leaves out everything that is here already, so doing it twice is fine. */
export function onlyNew(brought: Brought, mine: Mine): Brought {
  const fresh = <T>(list: T[], known: T[], key: (one: T) => string) => {
    const keys = new Set(known.map(key));
    return list.filter((one) => {
      const name = key(one);
      if (keys.has(name)) return false;
      keys.add(name);
      return true;
    });
  };
  const id = (one: { id: string }) => one.id;
  const title = (one: { title: string }) => one.title.toLowerCase();
  const names = new Set(mine.games.map(title));
  return {
    ...brought,
    reminders: fresh(brought.reminders, mine.reminders, id),
    links: fresh(
      fresh(brought.links, mine.links, id),
      mine.links,
      ({ url }) => url,
    ),
    shows: fresh(brought.shows, mine.shows, id),
    trivia: fresh(brought.trivia, mine.trivia, id),
    games: brought.games.filter(
      ({ game }) =>
        !names.has(title(game)) &&
        !mine.games.some((one) => one.id === game.id),
    ),
  };
}
