import {
  indexByDate,
  performanceSummary,
  simulationEquity,
} from './research.ts';
import {
  rangeOf,
  regimeOf,
  regimes,
  type AtrRecord,
  type AtrTrade,
  type Lookback,
} from './atr-research.ts';

export function quantile(sorted: readonly number[], p: number) {
  if (!sorted.length) return null;
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  return (
    sorted[lower] +
    (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower)
  );
}

export function distribution(values: readonly (number | null)[]) {
  const sorted = values
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b);
  const count = sorted.length;
  const avg = count
    ? sorted.reduce((sum, value) => sum + value, 0) / count
    : null;
  return {
    count,
    avg,
    median: quantile(sorted, 0.5),
    min: sorted[0] ?? null,
    max: sorted.at(-1) ?? null,
    lower: quantile(sorted, 0.25),
    upper: quantile(sorted, 0.75),
    sd:
      avg === null || count < 2
        ? null
        : Math.sqrt(
            sorted.reduce((sum, value) => sum + (value - avg) ** 2, 0) /
              (count - 1),
          ),
  };
}

export function volatilityMetrics(rows: readonly AtrTrade[]) {
  const stats = performanceSummary(rows);
  let winningStreak = 0;
  let longestWinningStreak = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  for (const { resultR } of rows) {
    grossProfit += Math.max(0, resultR);
    grossLoss += Math.min(0, resultR);
    winningStreak = resultR > 0 ? winningStreak + 1 : 0;
    longestWinningStreak = Math.max(longestWinningStreak, winningStreak);
  }
  return {
    ...stats,
    breakevens: stats.count - stats.wins - stats.losses,
    longestWinningStreak,
    grossProfit,
    grossLoss,
    averageWin: stats.wins ? grossProfit / stats.wins : null,
    averageLoss: stats.losses ? grossLoss / stats.losses : null,
    atr: distribution(rows.map((row) => row.pips)),
  };
}

export function volatilityBuckets(
  rows: readonly AtrTrade[],
  bounds: readonly number[],
) {
  const ranges = Array.from(
    { length: bounds.length + 1 },
    (): AtrTrade[] => [],
  );
  const byRegime = regimes.map((): AtrTrade[] => []);
  for (const row of rows) {
    if (row.pips !== null) ranges[rangeOf(row.pips, bounds)].push(row);
    if (row.regime) byRegime[regimes.indexOf(row.regime)].push(row);
  }
  return { ranges, byRegime };
}

export function correlation(
  rows: readonly AtrTrade[],
  outcome: (row: AtrTrade) => number,
) {
  const pairs = rows.flatMap((row) =>
    row.pips === null ? [] : [[row.pips, outcome(row)]],
  );
  if (pairs.length < 3) return null;
  const xMean = pairs.reduce((sum, [x]) => sum + x, 0) / pairs.length;
  const yMean = pairs.reduce((sum, [, y]) => sum + y, 0) / pairs.length;
  let x2 = 0,
    y2 = 0,
    xy = 0;
  for (const [x, y] of pairs) {
    x2 += (x - xMean) ** 2;
    y2 += (y - yMean) ** 2;
    xy += (x - xMean) * (y - yMean);
  }
  return x2 && y2 ? xy / Math.sqrt(x2 * y2) : null;
}

export function expectancyInterval(rows: readonly AtrTrade[]) {
  const days = [...indexByDate(rows, ({ date }) => date).values()].map(
    (trades) => ({
      net: trades.reduce((sum, row) => sum + row.resultR, 0),
      count: trades.length,
    }),
  );
  if (days.length < 10) return null;
  let seed = 379171;
  const values = Array.from({ length: 500 }, () => {
    let net = 0,
      count = 0;
    for (let i = 0; i < days.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const day = days[Math.floor((seed / 4294967296) * days.length)];
      net += day.net;
      count += day.count;
    }
    return net / count;
  }).sort((a, b) => a - b);
  return [quantile(values, 0.025), quantile(values, 0.975)];
}

export function losingRuns(rows: readonly AtrTrade[]) {
  const runs: AtrTrade[][] = [];
  let run: AtrTrade[] = [];
  for (const row of rows) {
    if (row.resultR < 0) run.push(row);
    else {
      if (run.length > 1) runs.push(run);
      run = [];
    }
  }
  if (run.length > 1) runs.push(run);
  return runs.sort((a, b) => b.length - a.length);
}

export function volatilityDrawdowns(rows: readonly AtrTrade[]) {
  let equity = 0,
    peak = 0,
    peakIndex = -1,
    trough = -1,
    depth = 0;
  const episodes: {
    start: string;
    trough: string;
    recovered: string | null;
    depth: number;
    decline: AtrTrade[];
    recovery: AtrTrade[];
    before: AtrTrade[];
  }[] = [];
  function finish(recovered: number | null) {
    if (trough < 0) return;
    episodes.push({
      start: rows[peakIndex + 1].date,
      trough: rows[trough].date,
      recovered: recovered === null ? null : rows[recovered].date,
      depth,
      decline: rows.slice(peakIndex + 1, trough + 1),
      recovery: rows.slice(
        trough + 1,
        recovered === null ? undefined : recovered + 1,
      ),
      before: rows.slice(Math.max(0, peakIndex - 19), peakIndex + 1),
    });
  }
  for (let i = 0; i < rows.length; i++) {
    equity += rows[i].resultR;
    if (equity >= peak) {
      finish(i);
      peak = equity;
      peakIndex = i;
      trough = -1;
      depth = 0;
    } else if (peak - equity > depth) {
      depth = peak - equity;
      trough = i;
    }
  }
  finish(null);
  return episodes.sort((a, b) => b.depth - a.depth);
}

export function volatilityCurve(
  available: readonly AtrTrade[],
  removed: ReadonlySet<string>,
) {
  let baseTop = 0;
  let filteredTop = 0;
  return simulationEquity(available, removed).map((point) => {
    baseTop = Math.max(baseTop, point.Original);
    filteredTop = Math.max(filteredTop, point.Filtered);
    return {
      ...point,
      'Original DD': baseTop - point.Original,
      'Filtered DD': filteredTop - point.Filtered,
    };
  });
}

export function historicalVolatility(
  records: readonly AtrRecord[],
  groupedTrades: ReadonlyMap<string, AtrTrade[]>,
  lookback: Lookback,
  newsOnDay: (date: string) => boolean,
) {
  const candles = new Map(records.map((record) => [record.date, record]));
  const dates = [...new Set([...candles.keys(), ...groupedTrades.keys()])].sort(
    (a, b) => a.localeCompare(b),
  );
  let equity = 0;
  let peak = 0;
  const recent: number[] = [];
  return dates.map((date) => {
    const day = candles.get(date);
    const matching = groupedTrades.get(date) ?? [];
    for (const trade of matching) {
      equity += trade.resultR;
      peak = Math.max(equity, peak);
      recent.push(trade.resultR);
      if (recent.length > 20) recent.shift();
    }
    return {
      date,
      atr: day?.pips ?? null,
      average: day?.movingAverage ?? null,
      regime: regimeOf(day?.percentile[lookback] ?? null),
      equity,
      drawdown: peak - equity,
      expectancy: recent.length
        ? recent.reduce((sum, r) => sum + r, 0) / recent.length
        : null,
      win: matching.find((trade) => trade.resultR > 0)?.pips,
      loss: matching.find((trade) => trade.resultR < 0)?.pips,
      flat: matching.find((trade) => trade.resultR === 0)?.pips,
      news: newsOnDay(date) ? (day?.pips ?? null) : null,
    };
  });
}
