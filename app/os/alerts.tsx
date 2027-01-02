'use client';

import { useEffect, useEffectEvent } from 'react';
import type { Reminder } from '@/lib/os';
import { useOs } from '@/lib/os-store';
import { clockText, dayOf, timeOf } from '@/lib/os-words';
import { coastNotice } from '../coast/feedback';
import { finishReminder } from './reminders';

// Says so when a reminder's time comes, once on each device.

const outsideKey = 'potato-os-outside';
const toldKey = 'potato-os-told';
const changed = 'potato-os-outside-change';
/** A reminder this late is on Home and in Reminders, so it needs no notice. */
const lateBy = 15 * 60_000;

export const alertsOn = () => {
  try {
    return (
      localStorage.getItem(outsideKey) === 'on' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    );
  } catch {
    return false;
  }
};
export function watchAlerts(listener: () => void) {
  window.addEventListener(changed, listener);
  return () => window.removeEventListener(changed, listener);
}

/** Resolves to what to say about it, or nothing when it simply worked. */
export async function turnAlerts(on: boolean) {
  let said = '';
  if (on && (await Notification.requestPermission()) !== 'granted') {
    on = false;
    said =
      'Your browser is blocking this. Allow notifications for this site in its settings, then try again.';
  }
  try {
    localStorage.setItem(outsideKey, on ? 'on' : 'off');
  } catch {
    said = 'This browser doesn’t let the app remember this.';
  }
  window.dispatchEvent(new Event(changed));
  return said;
}

function told(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(toldKey) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function ReminderAlerts({ open }: { open: () => void }) {
  const { reminders } = useOs();

  const tell = useEffectEvent((item: Reminder) => {
    coastNotice('save', clockText(item.time) + ': ' + item.title, {
      label: 'Done',
      run: () => finishReminder(item),
    });
    if (!alertsOn() || (!document.hidden && document.hasFocus())) return;
    try {
      const notice = new Notification(item.title, {
        body: clockText(item.time),
        icon: '/app-icon-192.png',
        tag: item.id,
      });
      notice.addEventListener('click', () => {
        window.focus();
        notice.close();
        open();
      });
    } catch {
      // Phones only allow this from an installed app's own service.
    }
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function look() {
      clearTimeout(timer);
      const now = new Date();
      const today = dayOf(now);
      const clock = timeOf(now);
      const known = told();
      const ready = reminders.filter(
        ({ done, date, time }) =>
          !done &&
          time &&
          time <= clock &&
          date === today &&
          +now - +new Date(date + 'T' + time) < lateBy,
      );
      const name = ({ id, date, time }: Reminder) => id + date + time;
      const fresh = ready.filter((item) => !known.includes(name(item)));
      if (fresh.length) {
        try {
          localStorage.setItem(
            toldKey,
            JSON.stringify([...known, ...fresh.map(name)].slice(-60)),
          );
        } catch {
          // It may be said twice then, which is better than not at all.
        }
        fresh.forEach((item) => tell(item));
      }
      timer = setTimeout(look, 60_050 - (Date.now() % 60_000));
    }
    timer = setTimeout(look, 400);
    const wake = () => !document.hidden && look();
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [reminders]);
  return null;
}
