import { useSyncExternalStore } from 'react';
import type { Bill, Debt, Entry } from './finance';
import type { FinanceTable } from './finance-rows';

// Changes show straight away and are saved behind the scenes, one at a time and
// in order. Anything the server refuses is put back the way it was.

export type FinanceItem = { debts: Debt; bills: Bill; entries: Entry };
export type FinanceState = {
  status: 'idle' | 'loading' | 'ready' | 'failed' | 'signed-out';
  debts: Debt[];
  bills: Bill[];
  entries: Entry[];
};
type Failure = { message: string; status: number };

const blank: FinanceState = {
  status: 'idle',
  debts: [],
  bills: [],
  entries: [],
};
let state = blank;
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;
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

export const currentFinance = () => state;

/** Waits for everything that is still being saved. */
export const settleFinance = () => queue;

export function loadFinance(force = false) {
  if (state.status === 'loading' || (state.status === 'ready' && !force))
    return;
  if (state.status !== 'ready') set({ status: 'loading' });
  void inOrder(async () => {
    const response = await fetch('/api/finance', { cache: 'no-store' });
    if (response.status === 401) return set({ status: 'signed-out' });
    if (!response.ok) throw new Error('Could not load');
    const loaded = (await response.json()) as Omit<FinanceState, 'status'>;
    // Something newer is waiting to be saved, so keep what is on screen.
    if (pending && state.status === 'ready') return;
    set({ ...loaded, status: 'ready' });
  }).catch(() => {
    if (state.status !== 'ready') set({ status: 'failed' });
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
      const response = await fetch(url, { ...options, keepalive: true }).catch(
        () => null,
      );
      if (response?.ok) return null;
      if (response?.status === 401) set({ status: 'signed-out' });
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
