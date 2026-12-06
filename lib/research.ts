import {
  equityDrawdown,
  inDateRange,
  performanceStats,
  type DateRange,
} from './journal-analytics.ts';

export const strategies = ['5m', '15m', 'combined'] as const;
export type ResearchStrategy = (typeof strategies)[number];
export type ResearchTrade = {
  id: string;
  date: string;
  timeframe: '5m' | '15m';
  resultR: number;
  createdAt: string;
};

export function researchTrades(
  rows: readonly {
    id: string;
    timeframe: string;
    backtestDate: string;
    researchResultR: number | null;
    createdAt: string;
  }[],
  range: DateRange,
): ResearchTrade[] {
  return rows
    .flatMap<ResearchTrade>(
      ({ id, timeframe, backtestDate, researchResultR, createdAt }) => {
        if (
          (timeframe !== '5m' && timeframe !== '15m') ||
          researchResultR === null ||
          !Number.isFinite(researchResultR) ||
          !inDateRange(backtestDate, range)
        )
          return [];
        return [
          {
            id,
            date: backtestDate,
            timeframe,
            resultR: researchResultR,
            createdAt,
          },
        ];
      },
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id),
    );
}

export function indexByDate<T>(
  items: readonly T[],
  dateOf: (item: T) => string,
) {
  const index = new Map<string, T[]>();
  for (const item of items) {
    const date = dateOf(item);
    const group = index.get(date);
    if (group) group.push(item);
    else index.set(date, [item]);
  }
  return index;
}

export function matchByDate<T, Context>(
  items: readonly T[],
  dateOf: (item: T) => string,
  classify: (date: string) => Context,
) {
  const contexts = new Map<string, Context>();
  return items.map((item) => {
    const date = dateOf(item);
    if (!contexts.has(date)) contexts.set(date, classify(date));
    return { item, context: contexts.get(date)! };
  });
}

export function compareStrategies<T extends ResearchTrade>(rows: readonly T[]) {
  return strategies.map((strategy) => ({
    strategy,
    trades:
      strategy === 'combined'
        ? rows
        : rows.filter((trade) => trade.timeframe === strategy),
  }));
}

export function performanceSummary(rows: readonly ResearchTrade[]) {
  let wins = 0;
  let losses = 0;
  let streak = 0;
  let longestLosingStreak = 0;
  const results = rows.map(({ resultR }) => {
    if (resultR > 0) wins++;
    if (resultR < 0) losses++;
    streak = resultR < 0 ? streak + 1 : 0;
    longestLosingStreak = Math.max(streak, longestLosingStreak);
    return resultR;
  });
  return {
    ...performanceStats(results),
    count: rows.length,
    wins,
    losses,
    winRate: rows.length ? wins / rows.length : null,
    longestLosingStreak,
  };
}

export function sampleWarning(count: number) {
  if (!count) return 'No matching trades';
  return count < 30 ? 'Small sample' : null;
}

export function simulateFilter<T>(
  rows: readonly T[],
  exclude: (row: T) => boolean,
) {
  const kept: T[] = [];
  const removed: T[] = [];
  for (const row of rows) (exclude(row) ? removed : kept).push(row);
  return { original: rows, kept, removed };
}

export function chronologicalHoldout<T extends { date: string }>(
  rows: readonly T[],
  firstHoldoutDay: string,
) {
  const development: T[] = [];
  const holdout: T[] = [];
  for (const row of rows)
    (row.date < firstHoldoutDay ? development : holdout).push(row);
  return { development, holdout };
}

export function drawdownEpisode(rows: readonly ResearchTrade[]) {
  const { depth, peakIndex, troughIndex, recoveryIndex } = equityDrawdown(
    rows.map(({ resultR }) => resultR),
  );
  if (troughIndex < 0) return null;
  return {
    depth,
    peakDate: rows[peakIndex]?.date ?? null,
    troughDate: rows[troughIndex].date,
    recoveryDate: rows[recoveryIndex]?.date ?? null,
    trades: rows.slice(peakIndex + 1, troughIndex + 1),
  };
}

export function simulationEquity(
  rows: readonly ResearchTrade[],
  excluded: ReadonlySet<string>,
) {
  const points = [{ position: 0, Original: 0, Filtered: 0 }];
  for (const { id, resultR } of rows) {
    const previous = points[points.length - 1];
    points.push({
      position: points.length,
      Original: previous.Original + resultR,
      Filtered: previous.Filtered + (excluded.has(id) ? 0 : resultR),
    });
  }
  return points;
}
