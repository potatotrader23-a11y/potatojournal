// When London trades. The hours come from London's own clock, so summer time
// looks after itself, and the holidays come from the UK government's list.
import { addDays, weekdayName } from './review.ts';

export type Holiday = {
  date: string;
  title: string;
  /** Moved to this day because the real one is on a weekend. */
  moved?: boolean;
};

/** https://www.gov.uk/bank-holidays.json, England and Wales, 2 January 2027. */
export const savedHolidays: Holiday[] = [
  { date: '2026-12-25', title: 'Christmas Day' },
  { date: '2026-12-28', title: 'Boxing Day', moved: true },
  { date: '2027-01-01', title: 'New Year’s Day' },
  { date: '2027-03-26', title: 'Good Friday' },
  { date: '2027-03-29', title: 'Easter Monday' },
  { date: '2027-05-03', title: 'Early May bank holiday' },
  { date: '2027-05-31', title: 'Spring bank holiday' },
  { date: '2027-08-30', title: 'Summer bank holiday' },
  { date: '2027-12-27', title: 'Christmas Day', moved: true },
  { date: '2027-12-28', title: 'Boxing Day', moved: true },
  { date: '2028-01-03', title: 'New Year’s Day', moved: true },
  { date: '2028-04-14', title: 'Good Friday' },
  { date: '2028-04-17', title: 'Easter Monday' },
  { date: '2028-05-01', title: 'Early May bank holiday' },
  { date: '2028-05-29', title: 'Spring bank holiday' },
  { date: '2028-08-28', title: 'Summer bank holiday' },
  { date: '2028-12-25', title: 'Christmas Day' },
  { date: '2028-12-26', title: 'Boxing Day' },
  { date: '2029-01-01', title: 'New Year’s Day' },
  { date: '2029-03-30', title: 'Good Friday' },
  { date: '2029-04-02', title: 'Easter Monday' },
  { date: '2029-05-07', title: 'Early May bank holiday' },
  { date: '2029-05-28', title: 'Spring bank holiday' },
  { date: '2029-08-27', title: 'Summer bank holiday' },
  { date: '2029-12-25', title: 'Christmas Day' },
  { date: '2029-12-26', title: 'Boxing Day' },
];

/** Reads the government's file. Null when it isn't the list we expect. */
export function readHolidays(data: unknown): Holiday[] | null {
  const events = (
    data as { 'england-and-wales'?: { events?: unknown } } | null
  )?.['england-and-wales']?.events;
  if (!Array.isArray(events)) return null;
  const holidays: Holiday[] = [];
  for (const event of events) {
    const { date, title, notes } = (event ?? {}) as Record<string, unknown>;
    if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date)) continue;
    if (typeof title !== 'string' || !title || title.length > 90) continue;
    holidays.push({
      date,
      title,
      ...(typeof notes === 'string' && /substitute/i.test(notes)
        ? { moved: true }
        : {}),
    });
  }
  return holidays.length ? holidays : null;
}

const opensAt = 8;
const closesAt = 17;
const minute = 60_000;

const formats = new Map<string, Intl.DateTimeFormat>();
/** The date, hour and minute on a city's clock. */
export function cityTime(now: number, timeZone = 'Europe/London') {
  let format = formats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formats.set(timeZone, format);
  }
  const part = Object.fromEntries(
    format.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  return {
    date: part.year + '-' + part.month + '-' + part.day,
    hour: Number(part.hour),
    minute: Number(part.minute),
  };
}

/** The moment a city's clock shows this hour on this date. */
export function momentOf(
  date: string,
  hour: number,
  timeZone = 'Europe/London',
) {
  const wanted = Date.parse(date + 'T00:00:00Z') + hour * 60 * minute;
  const shown = cityTime(wanted, timeZone);
  const drift =
    Date.parse(shown.date + 'T00:00:00Z') +
    (shown.hour * 60 + shown.minute) * minute -
    wanted;
  return wanted - drift;
}

const weekend = (date: string) =>
  ['Saturday', 'Sunday'].includes(weekdayName(date));

/** The two weekdays the whole currency market shuts. */
const shutDays: Record<string, string> = {
  '12-25': 'Christmas Day',
  '01-01': 'New Year’s Day',
};

/** The holiday that takes this weekday away, if there is one. */
export function holidayOn(date: string, holidays: Holiday[]): Holiday | null {
  if (weekend(date)) return null;
  const shut = shutDays[date.slice(5)];
  return (
    holidays.find((holiday) => holiday.date === date) ??
    (shut ? { date, title: shut } : null)
  );
}

export type Session = {
  /**
   * open: London is trading. before, after: a trading day, outside its hours.
   * holiday: London's banks are closed, the market isn't. closed: neither.
   */
  state: 'open' | 'before' | 'after' | 'holiday' | 'closed' | 'weekend';
  /** The holiday it is today. */
  holiday: Holiday | null;
  /** When the current session ends, or the next one starts. */
  until: number;
  /** A weekday holiday between now and the next session. */
  ahead: Holiday | null;
};

export function sessionAt(now: number, holidays: Holiday[]): Session {
  const on = (date: string) => holidayOn(date, holidays);
  const trades = (date: string) => !weekend(date) && !on(date);

  const { date: today } = cityTime(now);
  const opens = momentOf(today, opensAt);
  const closes = momentOf(today, closesAt);
  if (trades(today) && now >= opens && now < closes)
    return { state: 'open', holiday: null, until: closes, ahead: null };

  let next = today;
  let ahead: Holiday | null = null;
  if (!trades(today) || now >= opens) {
    do {
      next = addDays(next, 1);
      ahead ??= on(next);
    } while (!trades(next));
  }
  const rest = { until: momentOf(next, opensAt), ahead };

  // The market itself keeps New York's clock: it shuts there at 17:00 on
  // Friday and comes back at 17:00 on Sunday, or that evening on a shut day.
  const evening = now >= momentOf(today, 17, 'America/New_York');
  const weekday = weekdayName(today);
  if (weekday === 'Saturday' || (weekday === 'Sunday' && !evening))
    return { state: 'weekend', holiday: null, ...rest };
  if (weekday === 'Friday' && evening)
    return { state: 'weekend', holiday: null, ...rest };
  const holiday = on(today);
  if (holiday && !evening)
    return {
      state: shutDays[today.slice(5)] ? 'closed' : 'holiday',
      holiday,
      ...rest,
    };
  if (next === today || weekday === 'Sunday' || holiday)
    return { state: 'before', holiday: null, ...rest };
  return { state: 'after', holiday: null, ...rest };
}

/** "1d 19h", "3h 20m", "34m", and "9:41" for the last ten minutes. */
export function countdown(until: number, now: number) {
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  if (seconds < 600)
    return (
      Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
    );
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return minutes + 'm';
  const hours = Math.floor(minutes / 60);
  if (hours < 24)
    return hours + 'h' + (minutes % 60 ? ' ' + (minutes % 60) + 'm' : '');
  const days = Math.floor(hours / 24);
  return days + 'd' + (hours % 24 ? ' ' + (hours % 24) + 'h' : '');
}

/** What to say, in the reader's own time. */
export function sessionWords(
  session: Session,
  now: number,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const { state, until, holiday, ahead } = session;
  const here = cityTime(now, timeZone).date;
  const capital = (text: string) =>
    text.replace(/^./, (letter) => letter.toUpperCase());
  const day = (date: string) =>
    date === here
      ? 'today'
      : date === addDays(here, 1)
        ? 'tomorrow'
        : weekdayName(date);
  const clock =
    new Intl.DateTimeFormat('en', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
    }).format(until) + (timeZone === 'Europe/London' ? '' : ' your time');
  const when = day(cityTime(until, timeZone).date);
  const at = when + ', ' + clock;
  const left = countdown(until, now);
  const name = ({ title, moved }: Holiday) =>
    moved ? 'the day off for ' + title : title;

  // A holiday in the way is the reason the next session is later than usual.
  const why = ahead
    ? capital(day(ahead.date)) + ' is ' + name(ahead) + '. '
    : '';
  switch (state) {
    case 'open':
      return {
        title: 'London is open',
        detail: 'Closes in ' + left + ', at ' + clock,
      };
    case 'before':
      return {
        title: 'London opens in ' + left,
        detail: when === 'today' ? clock : capital(at),
      };
    case 'after':
      return { title: 'London is done for today', detail: why + 'Opens ' + at };
    case 'weekend':
      return {
        title: 'Closed for the weekend',
        detail: why + 'London opens ' + at,
      };
    case 'closed':
      return {
        title: 'Market closed for ' + (holiday?.title ?? 'the holiday'),
        detail: 'London opens ' + at,
      };
    case 'holiday':
      return {
        title: 'UK holiday: ' + (holiday ? name(holiday) : ''),
        detail: 'The pound may be quiet. London opens ' + at,
      };
  }
}
