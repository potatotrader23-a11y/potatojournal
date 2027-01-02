// Which kind of note is in today's bottle, and which one of them it is.
import { addDays, losingRuns, weekdayName } from './review.ts';

export type DayKind =
  | 'before'
  | 'win'
  | 'loss'
  | 'streak'
  | 'even'
  | 'running'
  | 'none'
  | 'practice'
  | 'holiday'
  | 'rest';

/** From here on, a day without a trade counts as a day without a trade. */
const sessionOver = 12;

export function dayKind({
  closed,
  openDates,
  savedDates,
  today,
  hour,
  holiday = false,
}: {
  /** Closed live trades, oldest first. */
  closed: { date: string; r: number }[];
  openDates: string[];
  /** The days backtests were saved on. */
  savedDates: string[];
  /** London date and hour. */
  today: string;
  hour: number;
  /** A weekday London has off. */
  holiday?: boolean;
}): DayKind {
  const own = closed.filter(({ date }) => date === today);
  if (own.length) {
    const net = Math.round(own.reduce((sum, { r }) => sum + r, 0) * 100) / 100;
    if (net > 0) return 'win';
    if (net === 0) return 'even';
    const last = closed.at(-1);
    const run = losingRuns(closed.map(({ r }) => r)).at(-1) ?? 0;
    return last && last.r < 0 && run >= 3 ? 'streak' : 'loss';
  }
  if (openDates.some((date) => date >= addDays(today, -1) && date <= today))
    return 'running';
  if (savedDates.includes(today)) return 'practice';
  if (['Saturday', 'Sunday'].includes(weekdayName(today))) return 'rest';
  if (holiday) return 'holiday';
  return hour < sessionOver ? 'before' : 'none';
}

/**
 * The same note on every device all day, and no repeats until the whole pile
 * has had its turn. `more` counts the extra notes asked for today, which come
 * from the far side of the pile, so they don't use up tomorrow's.
 */
export function pickMessage(
  pile: readonly string[],
  kind: DayKind,
  today: string,
  more = 0,
) {
  const order = pile.map((_, index) => index);
  let seed = 7;
  for (const letter of kind) seed = (seed * 31 + letter.charCodeAt(0)) >>> 0;
  for (let index = order.length - 1; index > 0; index--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const other = Math.floor((seed / 2 ** 32) * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  const day = Math.floor(Date.parse(today + 'T00:00:00Z') / 86_400_000);
  const turn = day + (more ? Math.floor(pile.length / 2) + more - 1 : 0);
  return pile[order[turn % pile.length]];
}
