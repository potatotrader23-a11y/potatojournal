// What Home says about today: three lines at most, the most pressing first.

import {
  billPayment,
  dueText,
  monthOf,
  peso,
  type Bill,
  type Entry,
} from './finance.ts';
import {
  episodeCode,
  episodeReminder,
  nextEpisodes,
  shiftDay,
  type Reminder,
  type Show,
} from './os.ts';
import { untilText, whenText } from './os-words.ts';

export type DayLine = {
  key: string;
  kind: 'reminder' | 'bill' | 'london' | 'show';
  title: string;
  detail: string;
  /** It should have been done already. */
  late?: boolean;
};

/** Not done yet, in the order they come. Any time that day comes last. */
export const waiting = (reminders: Reminder[]) =>
  reminders
    .filter(({ done }) => !done)
    .toSorted(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.time || '99').localeCompare(b.time || '99') ||
        a.createdAt.localeCompare(b.createdAt),
    );

/** Reminders that are due today or were due before. */
export const dueNow = (reminders: Reminder[], today: string) =>
  waiting(reminders).filter(({ date }) => date <= today);

export function dayLines({
  today,
  now,
  reminders,
  bills,
  entries,
  shows,
  london,
  trades,
}: {
  today: string;
  now: number;
  reminders: Reminder[];
  bills: Bill[];
  entries: Entry[];
  shows: Show[];
  london: { title: string; detail: string } | null;
  /** London trades today, so its line matters more. */
  trades: boolean;
}): DayLine[] {
  const list = waiting(reminders);
  const due = list.filter(({ date }) => date <= today);
  const asLine = (one: Reminder): DayLine => ({
    key: one.id,
    kind: 'reminder',
    title: one.title,
    detail: whenText(one, today),
    late: one.date < today,
  });

  const month = monthOf(today);
  const day = Number(today.slice(8));
  const last = new Date(
    Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0),
  ).getUTCDate();
  const owed = bills
    .filter((bill) => bill.dueDay && !billPayment(bill, entries, month))
    .map((bill) => ({ bill, in: Math.min(bill.dueDay!, last) - day }))
    .filter((one) => one.in <= 3)
    .sort((a, b) => a.in - b.in)
    .map(
      ({ bill, in: days }): DayLine => ({
        key: bill.id,
        kind: 'bill',
        title: bill.name,
        detail:
          peso(bill.amount) +
          ', ' +
          dueText(bill.dueDay, today).replace(/^./, (letter) =>
            letter.toLowerCase(),
          ),
        late: days < 0,
      }),
    );

  const clock: DayLine[] = london
    ? [{ key: 'london', kind: 'london', ...london }]
    : [];
  const asked = new Set(list.map(({ id }) => id));
  const airing = nextEpisodes(shows, now)
    .filter(
      ({ show, episode, at }) =>
        at - now < 36 * 3_600_000 &&
        // Its reminder says it already.
        !asked.has(episodeReminder(show, episode)),
    )
    .map(
      ({ show, episode, at }): DayLine => ({
        key: 'show-' + show.id,
        kind: 'show',
        title: show.name + ' ' + episodeCode(episode),
        detail: 'In ' + untilText(at, now),
      }),
    );
  const soon = list
    .filter(({ date }) => date > today && date <= shiftDay(today, 7))
    .map(asLine);

  return [
    ...due.slice(0, 2).map(asLine),
    ...owed.slice(0, 1),
    ...(trades ? clock : []),
    ...airing.slice(0, 1),
    ...due.slice(2).map(asLine),
    ...owed.slice(1),
    ...soon.slice(0, 1),
    ...(trades ? [] : clock),
    ...soon.slice(1),
  ].slice(0, 3);
}

/** What Pip says when you tap him. */
export function pipSays({
  due,
  lines,
  quiz,
  hour,
  treat,
}: {
  due: number;
  lines: DayLine[];
  /** Today's trivia score, or null while it isn't finished. */
  quiz: number | null;
  hour: number;
  /** How many he has had, just after getting one. */
  treat?: number;
}) {
  if (treat)
    return treat === 1
      ? 'My first treat! Thank you.'
      : `Crunch! That’s treat number ${treat}.`;
  if (due)
    return due === 1
      ? 'One thing to do today. You’ve got this.'
      : `${due} things to do. Just start with the first one.`;
  const show = lines.find(({ kind }) => kind === 'show');
  if (show) return `${show.title} is on soon. ${show.detail}.`;
  if (hour >= 22 || hour < 5)
    return 'It’s late. The sea will still be here tomorrow.';
  if (quiz === null) return 'All clear today. Want to try the daily trivia?';
  return quiz === 5
    ? 'Five out of five today. Show-off!'
    : 'All clear. Enjoy the view.';
}
