// "100 roads": what the next trades could look like if they came from the same
// place as the backtests. Each road draws its results at random from them.

export const roadCount = 100;
export const roadTrades = 30;
export const roadTestsNeeded = 30;

export type Road = {
  /** The running total after each trade, starting at 0. */
  path: number[];
  end: number;
  /** The biggest fall from a high point along the way. */
  dip: number;
  /** The longest run of losses. */
  run: number;
};

const round = (value: number) => Math.round(value * 100) / 100;

export function makeRoad(results: readonly number[]): Road {
  const path = [0];
  let total = 0;
  let high = 0;
  let dip = 0;
  let losses = 0;
  let run = 0;
  for (const result of results) {
    total = round(total + result);
    path.push(total);
    high = Math.max(high, total);
    dip = Math.max(dip, round(high - total));
    losses = result < 0 ? losses + 1 : 0;
    run = Math.max(run, losses);
  }
  return { path, end: total, dip, run };
}

/** A hundred roads, from the worst finish to the best. */
export function makeRoads(
  results: readonly number[],
  random: () => number = Math.random,
) {
  return Array.from({ length: roadCount }, () =>
    makeRoad(
      Array.from(
        { length: roadTrades },
        () => results[Math.floor(random() * results.length)],
      ),
    ),
  ).sort((a, b) => a.end - b.end || b.dip - a.dip);
}

/** The one in the middle: half do as well or better, half as badly or worse. */
export const middleRoad = roadCount / 2 - 1;

const middle = (values: number[]) =>
  values.toSorted((a, b) => a - b)[Math.floor((values.length - 1) / 2)];

export function roadFacts(roads: Road[]) {
  return {
    ahead: roads.filter(({ end }) => end > 0).length,
    behind: roads.filter(({ end }) => end < 0).length,
    dip: middle(roads.map(({ dip }) => dip)),
    worstDip: Math.max(...roads.map(({ dip }) => dip)),
    run: middle(roads.map(({ run }) => run)),
    worstRun: Math.max(...roads.map(({ run }) => run)),
  };
}
