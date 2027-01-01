// A delete waits a few seconds before it is sent, so Undo never has to rebuild
// anything: until then the entry, its notes and its screenshots are untouched.

export type DeferredDelete = {
  /** Entries to hide straight away. */
  ids: string[];
  url: string;
  headers?: () => Record<string, string>;
  /** The server has removed them. */
  done: () => void;
  /** The server refused, so they are shown again. */
  failed: () => void;
  /** Called once Undo is no longer possible. */
  closed?: () => void;
};

type Waiting = DeferredDelete & {
  timer: ReturnType<typeof setTimeout>;
  sending?: Promise<void>;
};

const waiting = new Set<Waiting>();
const listeners = new Set<() => void>();
const none: ReadonlySet<string> = new Set();
let hidden: ReadonlySet<string> = none;

function publish() {
  const ids = [...waiting].flatMap((entry) => entry.ids);
  hidden = ids.length ? new Set(ids) : none;
  for (const listener of listeners) listener();
}

export const hiddenEntries = () => hidden;
export const noHiddenEntries = () => none;

export function watchHiddenEntries(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function send(entry: Waiting, leaving = false) {
  if (entry.sending) return entry.sending;
  clearTimeout(entry.timer);
  entry.closed?.();
  entry.sending = fetch(entry.url, {
    method: 'DELETE',
    keepalive: leaving,
    headers: entry.headers?.(),
  })
    .then((response) => {
      if (!response.ok) throw new Error('Delete was refused');
      entry.done();
      waiting.delete(entry);
      publish();
    })
    .catch(() => {
      waiting.delete(entry);
      publish();
      entry.failed();
    });
  return entry.sending;
}

/** Hides the entries now and deletes them after `delay`. Returns Undo. */
export function deferDelete(request: DeferredDelete, delay = 7000) {
  const entry: Waiting = {
    ...request,
    timer: setTimeout(() => void send(entry), delay),
  };
  waiting.add(entry);
  publish();
  return () => {
    if (entry.sending || !waiting.has(entry)) return false;
    clearTimeout(entry.timer);
    waiting.delete(entry);
    entry.closed?.();
    publish();
    return true;
  };
}

/** Sends anything still waiting. Call before saving, so order is kept. */
export async function settleDeletes(leaving = false) {
  await Promise.all([...waiting].map((entry) => send(entry, leaving)));
}
