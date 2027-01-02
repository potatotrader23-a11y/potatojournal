'use client';

import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  loadOs,
  forgetItem,
  type OsFailure,
  type OsState,
} from '@/lib/os-store';
import { CoastScenery, type CoastSceneName } from '../coast/art';
import { coastDelete, coastFeedback, coastNotice } from '../coast/feedback';

/**
 * The time, moved on with every minute. The server doesn't know it, so a page
 * that it draws too starts with null.
 */
export function useMinute(known: true): Date;
export function useMinute(known?: boolean): Date | null;
export function useMinute(known = false) {
  const [now, setNow] = useState(() => (known ? new Date() : null));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(new Date());
      clearTimeout(timer);
      timer = setTimeout(tick, 60_050 - (Date.now() % 60_000));
    };
    const first = setTimeout(tick, 0);
    const wake = () => !document.hidden && tick();
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearTimeout(first);
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);
  return now;
}

export function OsHeading({
  title,
  note,
  scene,
}: {
  title: string;
  note: string;
  scene: CoastSceneName;
}) {
  return (
    <header className="workspace-heading" data-coast-heading={scene}>
      <CoastScenery scene={scene} />
      <div>
        <h1>{title}</h1>
        <p>{note}</p>
      </div>
    </header>
  );
}

/** What to show while there is nothing to show yet, or null when there is. */
export function osNotReady(status: OsState['status']) {
  if (status === 'ready') return null;
  const out = status === 'signed-out';
  if (!out && status !== 'failed')
    return (
      <p className="os-empty" aria-live="polite">
        One moment.
      </p>
    );
  return (
    <div className="os-empty" role="alert">
      <h2>{out ? 'You’re signed out' : 'Couldn’t load this'}</h2>
      <p>
        {out
          ? 'Sign in again to see your things.'
          : 'Nothing is lost. Check your connection and try again.'}
      </p>
      <button
        type="button"
        className="finance-button"
        onClick={() => (out ? window.location.assign('/login') : loadOs(true))}
      >
        {out ? 'Sign in' : 'Try again'}
      </button>
    </div>
  );
}

/** What was typed in a field of a form. */
export function fieldText(form: HTMLFormElement, name: string) {
  const value = new FormData(form).get(name);
  return typeof value === 'string' ? value.trim() : '';
}

/** Says what went wrong, with a second try when that could help. */
export function osReport(failure: OsFailure | null, again: () => void) {
  if (!failure || failure.status === 401) return !failure;
  if (failure.status === 409 || failure.status === 400)
    coastFeedback('error', failure.message);
  else
    coastNotice('error', failure.message, { label: 'Try again', run: again });
  return false;
}

/** Hides it now, deletes it for good after a few seconds. */
export function osDelete(
  kind: 'reminder' | 'link' | 'show' | 'game',
  id: string,
  title: string,
) {
  coastDelete(title, 'Back where it was', {
    ids: [id],
    url: `/api/os/${kind}/${id}`,
    done: () => forgetItem(kind, id),
  });
}

export function OsPanel({
  title,
  note,
  focus,
  wide = false,
  close,
  children,
}: {
  title: string;
  note?: string;
  focus?: RefObject<HTMLElement | null>;
  wide?: boolean;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        className={'finance-dialog os-panel' + (wide ? ' os-panel-wide' : '')}
        initialFocus={focus}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={note ? undefined : 'sr-only'}>
            {note ?? title}
          </DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function OsSwitch({
  label,
  on,
  change,
}: {
  label: string;
  on: boolean;
  change: (on: boolean) => void;
}) {
  return (
    <label className="os-switch">
      {label}
      <input
        type="checkbox"
        role="switch"
        aria-checked={on}
        checked={on}
        onChange={(event) => change(event.target.checked)}
      />
    </label>
  );
}
