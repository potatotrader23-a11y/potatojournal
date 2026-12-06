export const DAY_MS = 86_400_000;
export const dailySource = {
  provider: 'Candl Replay',
  instrument: 'GBPUSD',
  timeframe: 'D1',
  session: '17:00 America/New_York',
  url: 'https://candlreplay.com/free-forex-data/',
} as const;
export const dailyStorageKey = 'potato-journal:gbpusd-d1:v1';

export function parseDailyDataset(data: unknown): DailyDataset {
  if (!data || typeof data !== 'object')
    throw new Error('Expected a GBPUSD daily dataset.');
  const dataset = data as DailyDataset;
  if (
    dataset.version !== 1 ||
    !Array.isArray(dataset.candles) ||
    !dataset.candles.length ||
    Object.entries(dailySource).some(
      ([key, value]) =>
        dataset.source?.[key as keyof typeof dailySource] !== value,
    ) ||
    !Number.isFinite(Date.parse(dataset.syncedAt)) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dataset.from)
  ) {
    throw new Error(
      'Expected the Candl Replay GBPUSD dataset with 17:00 New York closes.',
    );
  }
  validateDailyCandles(dataset.candles);
  if (
    dataset.candles.some((candle) => Date.parse(candle.closedAt) > Date.now())
  ) {
    throw new Error('The dataset contains an unfinished candle.');
  }
  return {
    ...dataset,
    candles: dataset.candles.toSorted((a, b) => a.date.localeCompare(b.date)),
  };
}

export type DailyCandle = {
  date: string;
  openedAt: string;
  closedAt: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
};

export type DailyDataset = {
  version: 1;
  source: typeof dailySource;
  from: string;
  syncedAt: string;
  weekendRows?: string[];
  candles: DailyCandle[];
};

const marketClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const londonClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function londonEntryInstant(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    return null;
  const nominal = Date.parse(date + 'T' + time + ':00Z');
  if (!Number.isFinite(nominal)) return null;
  const candidates = [nominal, nominal - 3_600_000].filter((instant) => {
    const parts = Object.fromEntries(
      londonClock
        .formatToParts(instant)
        .map(({ type, value }) => [type, value]),
    );
    return (
      [parts.year, parts.month, parts.day].join('-') === date &&
      parts.hour + ':' + parts.minute === time
    );
  });
  return candidates.length === 1 ? new Date(candidates[0]).toISOString() : null;
}

export function utcDay(milliseconds: number) {
  return new Date(milliseconds).toISOString().slice(0, 10);
}

function marketBoundary(ms: number) {
  const parts = Object.fromEntries(
    marketClock.formatToParts(ms).map((part) => [part.type, part.value]),
  );
  return {
    date: [parts.year, parts.month, parts.day].join('-'),
    time: parts.hour + ':' + parts.minute,
  };
}

export function marketDate(opened: number, closed: number) {
  const a = marketBoundary(opened);
  const b = marketBoundary(closed);
  const expected = utcDay(Date.parse(a.date) + DAY_MS);
  const weekday = new Date(b.date).getUTCDay();
  if (
    a.time !== '17:00' ||
    b.time !== '17:00' ||
    b.date !== expected ||
    weekday === 0 ||
    weekday === 6
  ) {
    throw new Error(
      'Unexpected New York daily candle boundary: ' +
        new Date(opened).toISOString(),
    );
  }
  return b.date;
}

export function validateDailyCandles(candles: readonly DailyCandle[]) {
  const tradedDates = new Set<string>();
  for (const candle of candles) {
    const start = Date.parse(candle.openedAt);
    const end = Date.parse(candle.closedAt);
    const { open, high, low, close, volume } = candle;
    if (
      !Number.isFinite(start) ||
      end !== start + DAY_MS ||
      new Date(start).toISOString() !== candle.openedAt ||
      new Date(end).toISOString() !== candle.closedAt ||
      candle.date !== marketDate(start, end)
    ) {
      throw new Error('Invalid candle timestamps on ' + candle.date);
    }
    if (tradedDates.has(candle.date))
      throw new Error('Duplicate candle on ' + candle.date);
    tradedDates.add(candle.date);
    if (
      ![open, high, low, close].every(
        (price) => Number.isFinite(price) && price > 0,
      ) ||
      low > Math.min(open, close) ||
      high < Math.max(open, close) ||
      (volume !== null && (!Number.isFinite(volume) || volume < 0))
    ) {
      throw new Error('Invalid OHLC or volume on ' + candle.date);
    }
  }
}

export function parseDailyExport(csv: string, asOf: number) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== 'time,open,high,low,close')
    throw new Error('Unexpected daily export header.');
  const candles: DailyCandle[] = [];
  const weekendRows: string[] = [];
  const openings = new Set<number>();
  let incomplete = 0;
  for (const line of lines) {
    const [time, ...values] = line.split(',');
    if (
      !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(time) ||
      values.length !== 4 ||
      values.some((value) => !/^\d+(?:\.\d+)?$/.test(value))
    ) {
      throw new Error('Invalid daily export row: ' + line);
    }
    const start = Date.parse(time.replace(' ', 'T') + ':00Z');
    if (
      !Number.isFinite(start) ||
      new Date(start).toISOString().slice(0, 16) !== time.replace(' ', 'T')
    ) {
      throw new Error('Invalid candle opening timestamp: ' + time);
    }
    const end = start + DAY_MS;
    if (openings.has(start))
      throw new Error('Duplicate candle opening: ' + time);
    openings.add(start);
    const weekday = new Date(marketBoundary(end).date).getUTCDay();
    if (
      [0, 6].includes(weekday) &&
      marketBoundary(start).time === '17:00' &&
      marketBoundary(end).time === '17:00'
    ) {
      weekendRows.push(new Date(start).toISOString());
      continue;
    }
    if (end > asOf) {
      incomplete++;
      continue;
    }
    const [open, high, low, close] = values.map(Number);
    candles.push({
      date: marketDate(start, end),
      openedAt: new Date(start).toISOString(),
      closedAt: new Date(end).toISOString(),
      open,
      high,
      low,
      close,
      volume: null,
    });
  }
  candles.sort((a, b) => a.date.localeCompare(b.date));
  validateDailyCandles(candles);
  return { candles, incomplete, weekendRows };
}

export function auditCoverage(
  candles: readonly DailyCandle[],
  from: string,
  through: string,
) {
  const dates = new Set(candles.map((candle) => candle.date));
  const weekends: string[] = [];
  const holidayGaps: string[] = [];
  const missing: string[] = [];
  const years: Record<string, number> = {};
  for (const candle of candles) {
    const year = candle.date.slice(0, 4);
    years[year] = (years[year] ?? 0) + 1;
  }
  for (let ms = Date.parse(from); ms <= Date.parse(through); ms += DAY_MS) {
    const date = utcDay(ms);
    if (dates.has(date)) continue;
    const weekday = new Date(ms).getUTCDay();
    if (weekday === 0 || weekday === 6) weekends.push(date);
    else if (date.endsWith('-01-01') || date.endsWith('-12-25'))
      holidayGaps.push(date);
    else missing.push(date);
  }
  return { weekends, holidayGaps, missing, years };
}

export function latestCompletedMarketDate(asOf: number) {
  const { date, time } = marketBoundary(asOf);
  let completed = Date.parse(date) - (time < '17:00' ? DAY_MS : 0);
  while ([0, 6].includes(new Date(completed).getUTCDay())) completed -= DAY_MS;
  return utcDay(completed);
}
