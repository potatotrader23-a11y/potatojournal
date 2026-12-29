export const journalSetups = [
  'Asia range break',
  'Open retest',
  'Trend pullback',
  'Liquidity sweep',
  'News fade',
] as const;

export type JournalSetup = (typeof journalSetups)[number];

export function journalSetup(value: unknown): JournalSetup | null {
  return journalSetups.find((setup) => setup === value) ?? null;
}

export type JournalBalance = {
  startingBalance: number | null;
  startDate: string;
  riskCap: number | null;
};

function limitedNumber(value: unknown, maximum: number) {
  return typeof value === 'number' && value > 0 && value <= maximum
    ? value
    : null;
}

export function journalBalance(value: unknown): JournalBalance {
  const settings =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : {};
  const date = typeof settings.startDate === 'string' ? settings.startDate : '';
  const parsed = new Date(date + 'T00:00:00Z');
  return {
    startingBalance: limitedNumber(settings.startingBalance, 100_000_000),
    startDate:
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(+parsed) &&
      parsed.toISOString().startsWith(date)
        ? date
        : '',
    riskCap: limitedNumber(settings.riskCap, 100),
  };
}

export function grossUsd(pips: number, lots: number) {
  // GBPUSD quotes in USD, and a standard lot is 100,000 GBP.
  return Math.round(pips * lots * 10 * 100) / 100;
}

export type CausewayRecord = {
  id: string;
  date: string;
  time: string;
  timeframe: '5m' | '15m';
  setup: JournalSetup | null;
  direction?: 'Buy' | 'Sell';
  lots?: number | null;
  stopPips?: number | null;
  pips?: number | null;
  usd?: number | null;
  r: number;
  outcome: 'Win' | 'Loss' | 'Breakeven' | null;
  notes?: string;
  images: { label: string; url: string }[];
};

export function sessionTotals(entries: CausewayRecord[], unit: 'r' | 'usd') {
  const byDate = new Map<
    string,
    { date: string; result: number; entries: CausewayRecord[] }
  >();
  for (const trade of entries) {
    if (trade.outcome === null) continue;
    const day = byDate.get(trade.date) ?? {
      date: trade.date,
      result: 0,
      entries: [],
    };
    const result = unit === 'usd' ? trade.usd : trade.r;
    if (result == null) continue;
    day.result += result;
    day.entries.push(trade);
    byDate.set(trade.date, day);
  }
  return [...byDate.values()].sort((left, right) =>
    left.date.localeCompare(right.date),
  );
}
