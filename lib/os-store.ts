import { useSyncExternalStore } from 'react';
import {
  firstPrefs,
  type Game,
  type OsItem,
  type Prefs,
  type Reminder,
  type SavedLink,
  type Show,
  type TriviaDay,
} from './os';

// Changes show straight away and are saved behind the scenes, one at a time and
// in order. Anything the server refuses is put back the way it was.

export type OsState = {
  status: 'idle' | 'loading' | 'ready' | 'failed' | 'signed-out';
  reminders: Reminder[];
  links: SavedLink[];
  shows: Show[];
  trivia: TriviaDay[];
  games: Game[];
  prefs: Prefs;
};
export type OsFailure = { message: string; status: number };
/** Lists on the page. A save is fetched and sent by the game itself. */
type Listed = 'reminder' | 'link' | 'show' | 'trivia' | 'game';
const lists = {
  reminder: 'reminders',
  link: 'links',
  show: 'shows',
  trivia: 'trivia',
  game: 'games',
} as const;

const prefsKey = 'potato-os-home';
const blank: OsState = {
  status: 'idle',
  reminders: [],
  links: [],
  shows: [],
  trivia: [],
  games: [],
  prefs: firstPrefs,
};
let state = blank;
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;
const listeners = new Set<() => void>();

function set(next: Partial<OsState>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}
function watch(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useOs = () =>
  useSyncExternalStore(
    watch,
    () => state,
    () => blank,
  );
export const currentOs = () => state;
/** Waits for everything that is still being saved. */
export const settleOs = () => queue;

function inOrder<T>(task: () => Promise<T>) {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

/** Home greets with the right name and sky before the server answers. */
function rememberPrefs(prefs: Prefs) {
  try {
    localStorage.setItem(prefsKey, JSON.stringify(prefs));
  } catch {
    // Only a shortcut: the real copy is on the server.
  }
}
function rememberedPrefs(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(prefsKey) ?? 'null');
    return saved && typeof saved === 'object'
      ? { ...firstPrefs, ...saved, pip: { ...firstPrefs.pip, ...saved.pip } }
      : firstPrefs;
  } catch {
    return firstPrefs;
  }
}

export function loadOs(force = false) {
  if (state.status === 'loading' || (state.status === 'ready' && !force))
    return;
  if (state.status !== 'ready')
    set({ status: 'loading', prefs: rememberedPrefs() });
  void inOrder(async () => {
    const response = await fetch('/api/os', { cache: 'no-store' });
    if (response.status === 401) return set({ status: 'signed-out' });
    if (!response.ok) throw new Error('Could not load');
    const loaded = (await response.json()) as Omit<OsState, 'status'>;
    // Something newer is waiting to be saved, so keep what is on screen.
    if (pending && state.status === 'ready') return;
    rememberPrefs(loaded.prefs);
    set({ ...loaded, status: 'ready' });
  }).catch(() => {
    if (state.status === 'loading') set({ status: 'failed' });
  });
}

function place<K extends Listed>(kind: K, id: string, item?: OsItem[K]) {
  const list = state[lists[kind]] as OsItem[K][];
  const index = list.findIndex((one) => one.id === id);
  const next = [...list];
  if (!item) next.splice(index, index < 0 ? 0 : 1);
  else if (index < 0) next.unshift(item);
  else next[index] = item;
  set({ [lists[kind]]: next } as Partial<OsState>);
}
const find = <K extends Listed>(kind: K, id: string) =>
  (state[lists[kind]] as OsItem[K][]).find((one) => one.id === id);

const offline = 'Could not connect. Check your internet connection.';

async function send(
  url: string,
  method: 'PUT' | 'DELETE',
  body?: string,
): Promise<OsFailure | null> {
  pending += 1;
  try {
    return await inOrder(async () => {
      const response = await fetch(url, {
        method,
        body,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        // Lets a change finish while the page closes. Browsers allow 64 KB.
        keepalive: !body || body.length < 50_000,
      }).catch(() => null);
      if (response?.ok) return null;
      if (response?.status === 401) set({ status: 'signed-out' });
      const answer = await response?.json().catch(() => null);
      return {
        status: response?.status ?? 0,
        message: answer?.error ?? offline,
      };
    });
  } finally {
    pending -= 1;
  }
}

/** Adds or changes an item. Resolves to what went wrong, or null. */
export async function saveItem<K extends Listed>(kind: K, item: OsItem[K]) {
  const before = find(kind, item.id);
  place(kind, item.id, item);
  const failure = await send(
    `/api/os/${kind}/${item.id}`,
    'PUT',
    JSON.stringify(item),
  );
  // Only undo this change, not a newer one made while it was on its way.
  if (failure && find(kind, item.id) === item) place(kind, item.id, before);
  return failure;
}

/** Removes an item at once, for taking back something just added. */
export async function removeItem(kind: Listed, id: string) {
  const before = find(kind, id);
  if (!before) return null;
  place(kind, id);
  const failure = await send(`/api/os/${kind}/${id}`, 'DELETE');
  if (failure && !find(kind, id)) place(kind, id, before as never);
  return failure;
}

/** The server has already removed it. */
export const forgetItem = (kind: Listed, id: string) => place(kind, id);

export async function savePrefs(change: Partial<Prefs>) {
  const before = state.prefs;
  const prefs = { ...before, ...change };
  set({ prefs });
  rememberPrefs(prefs);
  const failure = await send(
    '/api/os/prefs/home',
    'PUT',
    JSON.stringify(prefs),
  );
  if (failure && state.prefs === prefs) {
    set({ prefs: before });
    rememberPrefs(before);
  }
  return failure;
}

export const saveGameProgress = (id: string, save: string) =>
  send('/api/os/save/' + id, 'PUT', JSON.stringify({ save }));

export async function gameProgress(id: string): Promise<string> {
  await settleOs();
  const response = await fetch('/api/os/save/' + id, { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not open your progress.');
  const saved = (await response.json()) as { save: string } | null;
  return saved?.save ?? '{}';
}
