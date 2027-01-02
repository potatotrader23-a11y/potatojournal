'use client';

import { useSyncExternalStore } from 'react';
import { toast } from '@/components/ui/toast';
import {
  cityTime,
  holidayOn,
  savedHolidays,
  sessionAt,
  sessionWords,
  type Holiday,
  type Session,
} from '@/lib/session';
import { coastCue } from './life';

type London = {
  now: number;
  session: Session;
  /** London's date and clock. */
  date: string;
  hour: number;
  minute: number;
  /** A weekday London has off. */
  holiday: boolean;
};

// One clock for everything on the page that follows London.
const listeners = new Set<() => void>();
let holidays: Holiday[] = savedHolidays;
let asked = 0;
let london: London | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

const day = 86_400_000;

async function askForHolidays() {
  asked = Date.now();
  try {
    const response = await fetch('/api/holidays');
    const data = (await response.json()) as { holidays?: Holiday[] };
    if (!response.ok || !data.holidays?.length) return;
    holidays = data.holidays;
    if (listeners.size) look();
  } catch {
    // The copy that came with the app stays in use.
  }
}

/** Says it once, and only as it happens. */
function announce(before: Session, after: Session, now: number) {
  if (now - before.until > 90_000 || now < before.until) return;
  const title =
    after.state === 'open'
      ? 'London is open'
      : before.state === 'open'
        ? 'London is done for today'
        : null;
  if (!title) return;
  toast.add({ title, type: 'success' });
  coastCue('bell');
}

function look() {
  clearTimeout(timer);
  const now = Date.now();
  const before = london?.session;
  const session = sessionAt(now, holidays);
  const clock = cityTime(now);
  london = {
    now,
    session,
    ...clock,
    holiday: holidayOn(clock.date, holidays) !== null,
  };
  if (before) announce(before, session, now);
  if (now - asked > day) void askForHolidays();
  for (const listener of listeners) listener();
  // Every second for the last ten minutes, every minute otherwise.
  const left = session.until - now;
  const beat = left <= 600_000 ? 1000 : 60_000;
  timer = setTimeout(look, (left % beat || beat) + 15);
}

function wake() {
  if (!document.hidden) look();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', wake);
    queueMicrotask(() => {
      if (listeners.size) look();
    });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', wake);
    // The next visit starts fresh, so it never announces old news.
    london = null;
  };
}

/** What London is doing now. Null until the page is in the browser. */
export const useLondon = () =>
  useSyncExternalStore(
    subscribe,
    () => london,
    () => null,
  );

/** Keeps the clock running on every journal page, so none misses the open. */
export function LondonWatch() {
  useLondon();
  return null;
}

/** One line under the dashboard's title. */
export function SessionLine() {
  const now = useLondon();
  const words = now && sessionWords(now.session, now.now);
  return (
    <div className="coast-session" data-state={now?.session.state}>
      {words && (
        <>
          <i aria-hidden="true" />
          <strong>{words.title}</strong> <span>{words.detail}</span>
        </>
      )}
    </div>
  );
}

/** A clock tower on the skyline with London's real time. Lit while it trades. */
export function LondonTower() {
  const now = useLondon();
  const hours = now ? (now.hour % 12) + now.minute / 60 : 10;
  const open = now?.session.state === 'open';
  return (
    <svg
      className="coast-tower"
      viewBox="0 0 64 140"
      data-open={open || undefined}
      aria-hidden="true"
    >
      <radialGradient id="tower-glow">
        <stop stopColor="#ffe08a" stopOpacity=".75" />
        <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
      </radialGradient>
      <circle data-glow="" cx="32" cy="52" r="46" fill="url(#tower-glow)" />
      <path d="M32 0V12" stroke="#a07fe0" strokeWidth="2" />
      <path d="M32 6L45 31H19Z" fill="#4b2785" />
      <path d="M15 31H49V36H15Z" fill="#a07fe0" />
      <path d="M17 36H47V70H17Z" fill="#7c58c4" />
      <path d="M14 70H50V75H14Z" fill="#a07fe0" />
      <path d="M20 75H44V133H20Z" fill="#6a47b0" />
      <path d="M15 133H49V140H15Z" fill="#a07fe0" />
      <path
        data-windows=""
        d="M24 81h4v9h-4zM36 81h4v9h-4zM24 97h4v9h-4zM36 97h4v9h-4zM24 113h4v9h-4zM36 113h4v9h-4z"
      />
      <circle data-face="" cx="32" cy="53" r="13.5" />
      <path
        d="M32 41.5v2.5M32 62v2.5M20.5 53h2.5M41 53h2.5"
        stroke="#35195f"
        strokeWidth="1.6"
      />
      <g stroke="#2a1248" strokeLinecap="round">
        <path
          d="M32 53V46.5"
          strokeWidth="2.8"
          transform={'rotate(' + hours * 30 + ' 32 53)'}
        />
        <path
          d="M32 53V43"
          strokeWidth="1.8"
          transform={'rotate(' + (now?.minute ?? 10) * 6 + ' 32 53)'}
        />
      </g>
    </svg>
  );
}
