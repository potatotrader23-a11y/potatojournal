type DatedResult = { backtestDate: string; resultR: number };

export const riskSizes = [
  0.1, 0.15, 0.2, 0.25, 0.35, 0.5, 0.75, 1, 1.25, 1.5, 2,
];
export const riskPathCount = 2500;

export function simulateBacktestRisk(
  trades: DatedResult[],
  options: {
    combined: boolean;
    horizon: number;
    drawdownLimit: number;
    costR: number;
    random: () => number;
  },
) {
  const daysByDate = new Map<
    string,
    { count: number; netR: number; lossR: number }
  >();
  for (const trade of trades) {
    const day = daysByDate.get(trade.backtestDate) ?? {
      count: 0,
      netR: 0,
      lossR: 0,
    };
    const netR = trade.resultR - options.costR;
    day.count++;
    day.netR += netR;
    day.lossR += Math.min(0, netR);
    daysByDate.set(trade.backtestDate, day);
  }
  const days = [...daysByDate.keys()]
    .sort()
    .map((date) => daysByDate.get(date)!);
  if (!days.length) return { days: 0, netR: 0, scenarios: [] };
  const slots = options.combined ? 2 : 1;
  const weightedDays = days.map((day) => {
    // With date-only records, reserve risk as though all trades overlap.
    const weight = Math.min(1, slots / day.count);
    return { netR: day.netR * weight, lossR: day.lossR * weight };
  });

  // Reuse the same paths across every risk size for a fair comparison.
  const blockSize = Math.min(5, days.length);
  const paths = new Uint32Array(riskPathCount * options.horizon);
  for (let path = 0; path < riskPathCount; path++) {
    for (let step = 0; step < options.horizon;) {
      const start = Math.floor(
        options.random() * (days.length - blockSize + 1),
      );
      for (
        let offset = 0;
        offset < blockSize && step < options.horizon;
        offset++, step++
      ) {
        paths[path * options.horizon + step] = start + offset;
      }
    }
  }

  const scenarios = riskSizes.map((risk) => {
    const factors = weightedDays.map((day) => {
      const allocation = risk / 100;
      return {
        low: Math.max(0, 1 + day.lossR * allocation),
        close: Math.max(0, 1 + day.netR * allocation),
      };
    });
    const drawdowns: number[] = [];
    let breaches = 0;
    for (let path = 0; path < riskPathCount; path++) {
      let equity = 1;
      let peak = 1;
      let drawdown = 0;
      for (let step = 0; step < options.horizon; step++) {
        const day = factors[paths[path * options.horizon + step]];
        drawdown = Math.max(drawdown, 100 * (1 - (equity * day.low) / peak));
        equity *= day.close;
        peak = Math.max(peak, equity);
      }
      if (drawdown >= options.drawdownLimit) breaches++;
      drawdowns.push(drawdown);
    }
    drawdowns.sort((a, b) => a - b);
    return {
      risk,
      breachRate: (100 * breaches) / riskPathCount,
      drawdown95: drawdowns[Math.ceil(riskPathCount * 0.95) - 1],
    };
  });

  return {
    days: days.length,
    netR: weightedDays.reduce((sum, day) => sum + day.netR, 0),
    scenarios,
  };
}
