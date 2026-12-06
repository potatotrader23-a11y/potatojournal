export function equityDrawdown(results: readonly number[]) {
  let equity = 0;
  let peak = 0;
  let currentPeak = -1;
  let depth = 0;
  let peakIndex = -1;
  let troughIndex = -1;
  let recoveryIndex = -1;

  results.forEach((result, index) => {
    equity += result;
    if (equity >= peak) {
      if (troughIndex >= 0 && recoveryIndex < 0) recoveryIndex = index;
      peak = equity;
      currentPeak = index;
    } else if (peak - equity > depth) {
      depth = peak - equity;
      peakIndex = currentPeak;
      troughIndex = index;
      recoveryIndex = -1;
    }
  });
  return { depth, peakIndex, troughIndex, recoveryIndex };
}

export function performanceStats(results: number[]) {
  const net = results.reduce((sum, result) => sum + result, 0);
  const grossProfit = results.reduce(
    (sum, result) => sum + Math.max(result, 0),
    0,
  );
  const grossLoss = Math.abs(
    results.reduce((sum, result) => sum + Math.min(result, 0), 0),
  );
  const { depth: maxDrawdown } = equityDrawdown(results);
  return {
    net,
    expectancy: results.length ? net / results.length : null,
    profitFactor:
      grossLoss > 0
        ? grossProfit / grossLoss
        : grossProfit > 0
          ? Infinity
          : null,
    maxDrawdown,
    recoveryFactor: maxDrawdown > 0 ? net / maxDrawdown : null,
  };
}

export type DateRange = { from: string; to: string };
export const allDates: DateRange = { from: '', to: '' };

export function inDateRange(date: string, { from, to }: DateRange) {
  return (!from || date >= from) && (!to || date <= to);
}

// Net realized R is the sum of the recorded resultR values in each entry month.
export function monthlyNet(entries: { date: string; resultR: number }[]) {
  const totals = new Map<string, number>();
  for (const { date, resultR } of entries) {
    const month = date.slice(0, 7);
    totals.set(month, (totals.get(month) ?? 0) + resultR);
  }
  return Array.from(totals, ([month, net]) => ({ month, net })).sort((a, b) =>
    a.month.localeCompare(b.month),
  );
}

export function periodRange(
  today: string,
  period: '1m' | '3m' | '6m' | 'ytd',
): DateRange {
  if (period === 'ytd')
    return { from: `${today.slice(0, 4)}-01-01`, to: today };
  const [year, month, day] = today.split('-').map(Number);
  const months = Number(period.slice(0, -1));
  const lastDay = new Date(Date.UTC(year, month - months, 0)).getUTCDate();
  const start = new Date(
    Date.UTC(year, month - 1 - months, Math.min(day, lastDay)),
  );
  return { from: start.toISOString().slice(0, 10), to: today };
}

// Each point includes all saved entries up to that position, in the ordering
// supplied by Combined Backtest. A strategy stays flat on the other strategy's entries.
export function strategySeries(
  entries: { timeframe: string; resultR: number }[],
) {
  let five = 0;
  let fifteen = 0;
  let combined = 0;
  return [
    { entry: 0, five: 0, fifteen: 0, combined: 0 },
    ...entries.map(({ timeframe, resultR }, index) => {
      if (timeframe === '5m') five += resultR;
      if (timeframe === '15m') fifteen += resultR;
      combined += resultR;
      return { entry: index + 1, five, fifteen, combined };
    }),
  ];
}
