// Turns "Call the dentist tomorrow 7:30pm" into a reminder, and a reminder back
// into plain words. Everything is on the owner's own clock.

import { shiftDay } from './os.ts';

export const dayOf = (now: Date) =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
export const timeOf = (now: Date) =>
  [now.getHours(), now.getMinutes()]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');

const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const months = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];
const weekday =
  '(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:rs|rsday|r)?|fri(?:day)?|sat(?:urday)?)';
const monthWord =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

const two = (value: number) => String(value).padStart(2, '0');
const real = (year: number, month: number, day: number) => {
  const date = `${year}-${two(month)}-${two(day)}`;
  return new Date(date + 'T00:00:00Z').getUTCDate() === day ? date : null;
};

export function readReminder(text: string, now: Date) {
  let left = ' ' + text.replace(/\s+/g, ' ').trim() + ' ';
  const today = dayOf(now);
  let date: string | null = null;
  let time: string | null = null;
  /** An hour without am or pm. */
  let loose = false;

  /** Takes the first match out of the text. */
  const take = (pattern: string) => {
    const match = new RegExp('(?<![\\w:])' + pattern + '(?![\\w:])', 'i').exec(
      left,
    );
    if (match) left = left.replace(match[0], ' ');
    return match;
  };

  let match = take('in (an?|\\d{1,3}) (minutes?|mins?|hours?|hrs?)');
  if (match) {
    const count = /^a/i.test(match[1]) ? 1 : Number(match[1]);
    const then = new Date(
      +now + count * (/^h/i.test(match[2]) ? 3_600_000 : 60_000),
    );
    date = dayOf(then);
    time = timeOf(then);
  }
  if (!date && (match = take('in (an?|\\d{1,3}) (days?|weeks?|months?)'))) {
    const count = /^a/i.test(match[1]) ? 1 : Number(match[1]);
    if (/^m/i.test(match[2])) {
      const then = new Date(now.getFullYear(), now.getMonth() + count + 1, 0);
      then.setDate(Math.min(then.getDate(), now.getDate()));
      date = dayOf(then);
    } else date = shiftDay(today, count * (/^w/i.test(match[2]) ? 7 : 1));
  }
  if (!date && take('(?:the )?day after tomorrow')) date = shiftDay(today, 2);
  if (!date && take('(?:tomorrow|tmrw|tmr)')) date = shiftDay(today, 1);
  if (!date && take('today')) date = today;
  if (!date && (match = take('(?:on )?(\\d{4})-(\\d{1,2})-(\\d{1,2})')))
    date = real(+match[1], +match[2], +match[3]);
  if (!date) {
    const first = take(
      `(?:on )?${monthWord}\\.? (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?`,
    );
    const second =
      !first &&
      take(
        `(?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${monthWord}\\.?(?:,? (\\d{4}))?`,
      );
    match = first || second || null;
    if (match) {
      const word = (first ? match[1] : match[2]).slice(0, 3).toLowerCase();
      const day = +(first ? match[2] : match[1]);
      const month = months.indexOf(word) + 1;
      const year = match[3] ? +match[3] : now.getFullYear();
      date = real(year, month, day);
      // "Jan 5" in December means the one that is still to come.
      if (date && !match[3] && date < today) date = real(year + 1, month, day);
    }
  }
  if (!date && (match = take(`(?:on |this |next )?${weekday}`))) {
    const ahead =
      weekdays.indexOf(match[1].slice(0, 3).toLowerCase()) - now.getDay();
    date = shiftDay(today, ahead > 0 ? ahead : ahead + 7);
  }

  if (!time) {
    match = take(
      '(?:at |by |@ ?)?(1[0-2]|0?[1-9])(?:[:.]([0-5]\\d))? ?(am|pm|a\\.m\\.?|p\\.m\\.?)',
    );
    if (match) {
      const hour = (+match[1] % 12) + (/^p/i.test(match[3]) ? 12 : 0);
      time = two(hour) + ':' + (match[2] ?? '00');
    } else if (
      (match = take('(?:at |by |@ ?)?([01]?\\d|2[0-3]):([0-5]\\d)')) ||
      (match = take('(?:at |by |@ ?)([01]?\\d|2[0-3])'))
    ) {
      time = two(+match[1]) + ':' + (match[2] ?? '00');
      loose = +match[1] >= 1 && +match[1] < 12 && !match[1].startsWith('0');
    } else if (take('(?:at )?noon')) time = '12:00';
    else if (take('(?:at )?midnight')) {
      time = '00:00';
      date = shiftDay(date ?? today, 1);
    }
  }
  const part = take('(?:(?:this|in the) )?(morning|afternoon|evening|tonight)');
  if (part) {
    const word = part[1].toLowerCase();
    if (!time)
      time =
        { morning: '09:00', afternoon: '15:00', evening: '18:00' }[word] ??
        '20:00';
    else if (loose && word !== 'morning')
      time = two(+time.slice(0, 2) + 12) + time.slice(2);
    loose = false;
    if (word === 'tonight') date ??= today;
  }
  if (time && loose) {
    // 1 to 6 is the afternoon, and so is an hour that has already gone by today.
    const hour = +time.slice(0, 2);
    const gone = (date ?? today) === today && time <= timeOf(now);
    if (hour < 7 || gone) time = two(hour + 12) + time.slice(2);
  }
  // A time that has passed means tomorrow, unless a day was given.
  if (!date) date = time && time <= timeOf(now) ? shiftDay(today, 1) : today;

  const title = left
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:please )?(?:remind me (?:to |about )?|to )/i, '')
    .replace(/(?:^|\s)(?:on|at|by|in|for|@|,|-)$/i, '')
    .replace(/^[,\-–\s]+|[,\-–\s]+$/g, '')
    .trim();
  return {
    title: title ? title[0].toUpperCase() + title.slice(1) : '',
    date,
    time: time ?? '',
  };
}

export function clockText(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return (hour % 12 || 12) + ':' + two(minute) + (hour < 12 ? ' AM' : ' PM');
}

export function dayText(date: string, today: string) {
  if (date === today) return 'Today';
  if (date === shiftDay(today, 1)) return 'Tomorrow';
  if (date === shiftDay(today, -1)) return 'Yesterday';
  const near = date > today && date < shiftDay(today, 7);
  return new Intl.DateTimeFormat('en-US', {
    weekday: near ? 'long' : 'short',
    ...(near ? {} : { month: 'short', day: 'numeric' }),
    // The year only helps when it is a while away.
    ...(date.slice(0, 4) === today.slice(0, 4) ||
    (date > shiftDay(today, -60) && date < shiftDay(today, 200))
      ? {}
      : { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'));
}

export const whenText = (
  { date, time }: { date: string; time: string },
  today: string,
) => dayText(date, today) + (time ? ', ' + clockText(time) : '');

/** How long until something, in the one or two biggest units. */
export function untilText(at: number, now: number) {
  const minutes = Math.max(0, Math.ceil((at - now) / 60_000));
  if (!minutes) return 'now';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  const many = (count: number, word: string) =>
    count + ' ' + word + (count === 1 ? '' : 's');
  if (days >= 2) return many(days, 'day');
  if (days) return '1 day' + (hours ? ' ' + many(hours, 'hour') : '');
  if (hours) return many(hours, 'hour');
  return many(minutes, 'minute');
}
