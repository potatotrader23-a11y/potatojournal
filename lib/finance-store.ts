import { useSyncExternalStore } from 'react';
import type { Bill, Debt, Entry } from './finance';
import type { FinanceTable } from './finance-rows';

// Changes show straight away and are saved behind the scenes, one at a time and
// in order. Anything the server refuses is put back the way it was.

export type FinanceItem = { debts: Debt; bills: Bill; entries: Entry };
export type FinanceState = {
  status: 'idle' | 'loading' | 'ready' | 'failed' | 'signed-out' | 'locked';
  /** Whether there is one. Without it, signing in is enough. */
  passcode: 'new' | 'set';
  /** The change-passcode screen is open. */
  changing: boolean;
  debts: Debt[];
  bills: Bill[];
  entries: Entry[];
};
type Failure = { message: string; status: number };

const blank: FinanceState = {
  status: 'idle',
  passcode: 'set',
  changing: false,
  debts: [],
  bills: [],
  entries: [],
};
let state = blank;
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;
// Kept in memory only, so closing or reloading the page locks Finance again.
let unlock = '';
const listeners = new Set<() => void>();

function set(next: Partial<FinanceState>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function watch(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useFinance = () =>
  useSyncExternalStore(
    watch,
    () => state,
    () => blank,
  );

function inOrder<T>(task: () => Promise<T>) {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

export const useFinanceStatus = () =>
  useSyncExternalStore(
    watch,
    () => state.status,
    () => blank.status,
  );

export const useFinancePasscode = () =>
  useSyncExternalStore(
    watch,
    () => state.passcode,
    () => blank.passcode,
  );

export const currentFinance = () => state;

/** Waits for everything that is still being saved. */
export const settleFinance = () => queue;

export const financeHeaders = (): Record<string, string> =>
  unlock ? { 'x-finance-unlock': unlock } : {};

/** Forgets everything on this page until the passcode is given again. */
export function lockFinance(passcode: 'new' | 'set' = 'set') {
  unlock = '';
  set({ ...blank, status: 'locked', passcode });
}

export const changePasscode = (changing: boolean) => set({ changing });

export type PasscodeAnswer =
  | { status: 'open' | 'new' | 'invalid' | 'signed-out' | 'failed' }
  | { status: 'wrong'; left: number }
  | { status: 'wait'; seconds: number };

/** Gives the passcode, or chooses a new one. */
export async function enterPasscode(
  code: string,
  choose = false,
  current?: string,
): Promise<PasscodeAnswer> {
  const response = await fetch('/api/finance/passcode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, choose, current }),
  }).catch(() => null);
  if (response?.status === 401) {
    set({ status: 'signed-out' });
    return { status: 'signed-out' };
  }
  if (!response?.ok) return { status: 'failed' };
  const answer = (await response.json()) as
    | (PasscodeAnswer & { status: Exclude<PasscodeAnswer['status'], 'open'> })
    | { status: 'open'; token: string; everything: Everything | null };
  if (answer.status !== 'open') {
    if (answer.status === 'new') set({ passcode: 'new' });
    return answer;
  }
  unlock = answer.token;
  watchAway();
  if (answer.everything)
    set({
      ...answer.everything,
      status: 'ready',
      passcode: 'set',
      changing: false,
    });
  else {
    set({ status: 'idle', changing: false });
    loadFinance();
  }
  return { status: 'open' };
}

const awayLimit = 5 * 60_000;
let watching = false;

/** Asks for the passcode again after five minutes in the background. */
function watchAway() {
  if (watching) return;
  watching = true;
  let left = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      left = Date.now();
      return;
    }
    if (!unlock) return;
    if (left && Date.now() - left > awayLimit) lockFinance();
    else loadFinance(true);
  });
}

type Everything = Pick<FinanceState, 'debts' | 'bills' | 'entries'>;
type Loaded = Everything & Pick<FinanceState, 'passcode'>;

export function loadFinance(force = false) {
  const settled = state.status === 'ready' || state.status === 'locked';
  if (state.status === 'loading' || (settled && !force)) return;
  if (!settled) set({ status: 'loading' });
  void inOrder(async () => {
    const used = unlock;
    const response = await fetch('/api/finance', {
      cache: 'no-store',
      headers: financeHeaders(),
    });
    // The passcode was given, or asked for again, while this was on its way.
    if (used !== unlock) return;
    if (response.status === 401) return set({ status: 'signed-out' });
    if (response.status === 423) {
      const { passcode } = (await response.json()) as {
        passcode: 'new' | 'set';
      };
      lockFinance(passcode);
      return;
    }
    if (!response.ok) throw new Error('Could not load');
    const loaded = (await response.json()) as Loaded;
    // Something newer is waiting to be saved, so keep what is on screen.
    if (pending && state.status === 'ready') return;
    set({ ...loaded, status: 'ready' });
  }).catch(() => {
    if (state.status === 'loading') set({ status: 'failed' });
  });
}

function place<T extends FinanceTable>(
  table: T,
  id: string,
  item: FinanceItem[T] | undefined,
) {
  const rows = state[table] as FinanceItem[T][];
  const index = rows.findIndex((each) => each.id === id);
  const next = [...rows];
  if (!item) next.splice(index, index < 0 ? 0 : 1);
  else if (index < 0) next.unshift(item);
  else next[index] = item;
  set({ [table]: next } as Partial<FinanceState>);
}

const find = <T extends FinanceTable>(table: T, id: string) =>
  (state[table] as FinanceItem[T][]).find((each) => each.id === id);

async function send(url: string, options: RequestInit) {
  pending += 1;
  try {
    return await inOrder(async () => {
      const headers = new Headers(options.headers);
      if (unlock) headers.set('x-finance-unlock', unlock);
      const response = await fetch(url, {
        ...options,
        headers,
        keepalive: true,
      }).catch(() => null);
      if (response?.ok) return null;
      if (response?.status === 401) set({ status: 'signed-out' });
      if (response?.status === 423) lockFinance();
      const body = await response?.json().catch(() => null);
      return {
        status: response?.status ?? 0,
        message:
          body?.error ?? 'Could not connect. Check your internet connection.',
      } satisfies Failure;
    });
  } finally {
    pending -= 1;
  }
}

/** Adds or changes an item. Resolves to what went wrong, or null. */
export async function saveFinance<T extends FinanceTable>(
  table: T,
  item: FinanceItem[T],
): Promise<Failure | null> {
  const before = find(table, item.id);
  place(table, item.id, item);
  const failure = await send('/api/finance/' + table + '/' + item.id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item),
  });
  // Only undo this change, not a newer one made while it was on its way.
  if (failure && find(table, item.id) === item) place(table, item.id, before);
  if (failure?.status === 409) loadFinance(true);
  return failure;
}

/** Removes an item at once, for taking back something just added. */
export async function removeFinance<T extends FinanceTable>(
  table: T,
  id: string,
): Promise<Failure | null> {
  const before = find(table, id);
  if (!before) return null;
  place(table, id, undefined);
  const failure = await send('/api/finance/' + table + '/' + id, {
    method: 'DELETE',
  });
  if (failure && !find(table, id)) place(table, id, before);
  return failure;
}

/** The server has already removed it. */
export function forgetFinance(table: FinanceTable, id: string) {
  place(table, id, undefined);
  if (table === 'entries') return;
  const key = table === 'debts' ? 'debtId' : 'billId';
  set({
    entries: state.entries.map((entry) =>
      entry[key] === id ? { ...entry, [key]: null } : entry,
    ),
  });
}
