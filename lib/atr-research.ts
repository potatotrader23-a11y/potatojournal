import {
  DAY_MS,
  utcDay,
  type DailyCandle,
  type DailyDataset,
} from './gbpusd-daily.ts';
import type { ResearchTrade } from './research.ts';

export const atrVersion = 'Wilder ATR(14) v1';
export const defaultAtrBounds = [40, 60, 80, 100, 120, 140, 160];
export const regimes = [
  'Very Low',
  'Low',
  'Normal',
  'High',
  'Extreme',
] as const;
export const lookbacks = [60, 120, 252] as const;
export type Lookback = (typeof lookbacks)[number];
export type Regime = (typeof regimes)[number];
export type AtrRecord = DailyCandle & {
  trueRange: number | null;
  atr: number | null;
  pips: number | null;
  change: number | null;
  movingAverage: number | null;
  percentile: Record<Lookback, number | null>;
};

export function regimeOf(percentile: number | null): Regime | null {
  return percentile === null
    ? null
    : regimes[Math.min(4, Math.floor(percentile / 20))];
}

export function rangeOf(pips: number, bounds: readonly number[]) {
  const index = bounds.findIndex((upper) => pips < upper);
  return index === -1 ? bounds.length : index;
}

export function rangeLabel(index: number, bounds: readonly number[]) {
  if (index === 0) return '< ' + bounds[0];
  if (index === bounds.length) return '≥ ' + bounds[index - 1];
  return bounds[index - 1] + '–<' + bounds[index];
}

export function missingWeekday(
  candles: ReadonlySet<string>,
  from: string,
  through: string,
) {
  const dayLength = DAY_MS;
  for (
    let ms = Date.parse(from) + dayLength;
    ms <= Date.parse(through);
    ms += dayLength
  ) {
    const date = utcDay(ms);
    if (
      [0, 6].includes(new Date(ms).getUTCDay()) ||
      date.endsWith('-01-01') ||
      date.endsWith('-12-25') ||
      candles.has(date)
    )
      continue;
    return true;
  }
  return false;
}

export function calculateDailyAtr(candles: readonly DailyCandle[]) {
  let previous: DailyCandle | undefined;
  let atr: number | null = null;
  let sum = 0;
  let observations = 0;
  const history: number[] = [];
  const recorded = new Set(candles.map(({ date }) => date));
  return candles.map((candle): AtrRecord => {
    if (previous && missingWeekday(recorded, previous.date, candle.date)) {
      previous = undefined;
      atr = null;
      sum = 0;
      observations = 0;
      history.length = 0;
    }
    const trueRange = previous
      ? Math.max(
          candle.high - candle.low,
          Math.abs(candle.high - previous.close),
          Math.abs(candle.low - previous.close),
        )
      : null;
    const priorAtr = atr;
    if (trueRange !== null) {
      if (atr === null) {
        sum += trueRange;
        observations++;
        if (observations === 14) atr = sum / 14;
      } else {
        atr = (atr * 13 + trueRange) / 14;
      }
    }
    const percentile = { 60: null, 120: null, 252: null } as Record<
      Lookback,
      number | null
    >;
    if (atr !== null) {
      const value = atr;
      for (const lookback of lookbacks) {
        if (history.length < lookback) continue;
        let rank = 0;
        for (const old of history.slice(-lookback)) {
          if (old < value) rank++;
          else if (old === value) rank += 0.5;
        }
        percentile[lookback] = (100 * rank) / lookback;
      }
      history.push(value);
      if (history.length > 252) history.shift();
    }
    previous = candle;
    const recent = history.slice(-20);
    return {
      ...candle,
      trueRange,
      atr,
      pips: atr === null ? null : atr / 0.0001,
      change: atr !== null && priorAtr ? 100 * (atr / priorAtr - 1) : null,
      movingAverage:
        recent.length === 20 && atr !== null
          ? recent.reduce((total, value) => total + value, 0) / 20 / 0.0001
          : null,
      percentile,
    };
  });
}

export function atrMatcher(
  dataset: DailyDataset,
  records: readonly AtrRecord[],
) {
  const recorded = new Set(records.map(({ date }) => date));
  const closes = records.map(({ closedAt }) => Date.parse(closedAt));
  return (date: string, entryTimestamp?: string | null) => {
    // Date-only studies use the preceding New York trading-date label and the
    // earliest possible point in the configured Manila session as a safety cap.
    const cap = entryTimestamp
      ? Date.parse(entryTimestamp)
      : Date.parse(date + 'T15:00:00+08:00');
    if (!Number.isFinite(cap) || !date) return null;
    let start = 0;
    let end = records.length;
    while (start < end) {
      const middle = Math.floor((start + end) / 2);
      if (
        closes[middle] < cap &&
        (entryTimestamp || records[middle].date < date)
      )
        start = middle + 1;
      else end = middle;
    }
    const hit = records[start - 1];
    const priorLabel = utcDay(Date.parse(date) - DAY_MS);
    if (
      !hit ||
      hit.pips === null ||
      missingWeekday(recorded, hit.date, priorLabel)
    )
      return null;
    return {
      candle: hit,
      source: dataset.source.provider,
      match: entryTimestamp ? ('timestamp' as const) : ('date' as const),
    };
  };
}

export function enrichAtrTrades(
  trades: readonly (ResearchTrade & { entryTimestamp?: string | null })[],
  dataset: DailyDataset,
  records: readonly AtrRecord[],
  lookback: Lookback,
) {
  const match = atrMatcher(dataset, records);
  return trades.map((trade) => {
    const atr = match(trade.date, trade.entryTimestamp);
    const percentile = atr?.candle.percentile[lookback] ?? null;
    return {
      ...trade,
      entryTimestamp: trade.entryTimestamp ?? null,
      pips: atr?.candle.pips ?? null,
      percentile,
      regime: regimeOf(percentile),
      referenceDate: atr?.candle.date ?? null,
      source: atr?.source ?? null,
      availability: atr ? ('matched' as const) : ('unavailable' as const),
      match: atr?.match ?? null,
    };
  });
}

export type AtrTrade = ReturnType<typeof enrichAtrTrades>[number];
