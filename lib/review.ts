// The sums behind the journal's Review tab.
import { performanceStats } from './journal-analytics.ts';

export type ReviewTrade = {
  date: string;
  timeframe: '5m' | '15m';
  r: number;
  outcome: 'Win' | 'Loss' | 'Breakeven';
  notes: string;
  followedPlan: boolean | null;
};
export type ReviewTest = {
  /** The day on the chart. */
  date: string;
  /** The day it was saved. */
  loggedOn: string;
  timeframe: '5m' | '15m';
  r: number;
  hasImage: boolean;
};

const round = (value: number) => Math.round(value * 100) / 100;
const net = (entries: { r: number }[]) =>
  round(entries.reduce((sum, { r }) => sum + r, 0));
const many = (count: number, one: string, more = one + 's') =>
  count + ' ' + (count === 1 ? one : more);
export const signed = (value: number) =>
  (value > 0 ? '+' : '') + String(round(value)) + 'R';
const size = (value: number) => String(Math.abs(round(value))) + 'R';

const day = (date: string) => new Date(date + 'T00:00:00Z');
export function addDays(date: string, count: number) {
  const next = day(date);
  next.setUTCDate(next.getUTCDate() + count);
  return next.toISOString().slice(0, 10);
}
export const weekdayName = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(
    day(date),
  );
/** The Monday of a date's week. */
export const weekStart = (date: string) =>
  addDays(date, -((day(date).getUTCDay() + 6) % 7));
/** From Sunday on it is this week. Before that, the last finished one. */
export const recapWeek = (today: string) =>
  day(today).getUTCDay() === 0
    ? weekStart(today)
    : addDays(weekStart(today), -7);

export type WeekRecap = {
  from: string;
  to: string;
  source: 'live' | 'backtests' | null;
  count: number;
  wins: number;
  net: number;
  days: { date: string; net: number; count: number }[];
  best: string;
  focus: string;
};

/** One week: live trades when there are any, or else the backtests saved then. */
export function weekRecap(
  trades: ReviewTrade[],
  tests: ReviewTest[],
  from: string,
): WeekRecap {
  const to = addDays(from, 6);
  const inside = (date: string) => date >= from && date <= to;
  const live = trades.filter(({ date }) => inside(date));
  const logged = tests.filter(({ loggedOn }) => inside(loggedOn));
  const source = live.length ? 'live' : logged.length ? 'backtests' : null;
  const entries = live.length
    ? live.map(({ date, r }) => ({ on: date, r }))
    : logged.map(({ loggedOn, r }) => ({ on: loggedOn, r }));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(from, index);
    const own = entries.filter(({ on }) => on === date);
    return { date, net: net(own), count: own.length };
  });
  return {
    from,
    to,
    source,
    count: entries.length,
    wins: entries.filter(({ r }) => r > 0).length,
    net: net(entries),
    days,
    best: live.length ? bestTrade(live) : bestDay(days),
    focus: live.length ? liveFocus(live) : testFocus(logged),
  };
}

function bestTrade(trades: ReviewTrade[]) {
  const best = trades.reduce((top, trade) => (trade.r > top.r ? trade : top));
  return best.r > 0
    ? signed(best.r) + ' on ' + weekdayName(best.date) + ', ' + best.timeframe
    : 'No winning trade this week';
}

function bestDay(days: WeekRecap['days']) {
  const used = days.filter(({ count }) => count);
  if (!used.length) return '';
  const best = used.reduce((top, each) => (each.net > top.net ? each : top));
  return (
    signed(best.net) +
    ' on ' +
    weekdayName(best.date) +
    ', from ' +
    many(best.count, 'backtest')
  );
}

/** The most useful single thing, checked in order of how much it matters. */
function liveFocus(trades: ReviewTrade[]) {
  const off = trades.filter(({ followedPlan }) => followedPlan === false);
  const offNet = net(off);
  if (off.length)
    return offNet < 0
      ? many(off.length, 'trade') +
          ' off plan cost you ' +
          size(offNet) +
          '. Next week, only take the ones in your plan.'
      : many(off.length, 'trade was', 'trades were') +
          ' off plan. It didn’t cost you this time, but stay with the plan next week.';
  const weak = weakStrategy(trades);
  if (weak) return weak;
  const losses = trades.filter(({ r }) => r < 0);
  const silent = losses.filter(({ notes }) => !notes.trim());
  if (silent.length)
    return (
      (silent.length === losses.length
        ? losses.length === 1
          ? 'Your loss has'
          : 'Your ' + losses.length + ' losses have'
        : silent.length +
          ' of your ' +
          losses.length +
          ' losses ' +
          (silent.length === 1 ? 'has' : 'have')) +
      ' no notes. Write one line on each while you still remember.'
    );
  const unanswered = trades.filter(({ followedPlan }) => followedPlan === null);
  if (unanswered.length)
    return (
      many(unanswered.length, 'trade doesn’t', 'trades don’t') +
      ' say if you followed your plan. You can answer under Edit result.'
    );
  return net(trades) < 0
    ? 'You followed your plan and still lost. That happens. Don’t change anything yet.'
    : 'Nothing stands out. Do the same next week.';
}

function testFocus(tests: ReviewTest[]) {
  if (!tests.length) return '';
  const weekdays = new Map<string, ReviewTest[]>();
  for (const test of tests) {
    const name = weekdayName(test.date);
    weekdays.set(name, [...(weekdays.get(name) ?? []), test]);
  }
  const worst = [...weekdays]
    .map(([name, own]) => ({ name, count: own.length, net: net(own) }))
    .filter((each) => each.count >= 3 && each.net < 0)
    .sort((a, b) => a.net - b.net)[0];
  if (worst)
    return (
      worst.name +
      's lost ' +
      size(worst.net) +
      ' over ' +
      many(worst.count, 'backtest') +
      '. Look at what those charts have in common.'
    );
  const weak = weakStrategy(tests);
  if (weak) return weak;
  const bare = tests.filter(({ hasImage }) => !hasImage);
  if (tests.length >= 5 && bare.length * 2 >= tests.length)
    return (
      bare.length +
      ' of ' +
      many(tests.length, 'backtest') +
      (bare.length === 1 ? ' has' : ' have') +
      ' no chart screenshot. Pictures make patterns easier to find later.'
    );
  return 'Nothing stands out. Keep testing the same way.';
}

function weakStrategy(entries: { timeframe: '5m' | '15m'; r: number }[]) {
  const [five, fifteen] = (['5m', '15m'] as const).map((timeframe) => {
    const own = entries.filter((entry) => entry.timeframe === timeframe);
    return { timeframe, count: own.length, net: net(own) };
  });
  const [low, high] =
    five.net < fifteen.net ? [five, fifteen] : [fifteen, five];
  return low.count >= 2 && low.net < 0 && high.net > 0
    ? low.timeframe +
        ' lost ' +
        size(low.net) +
        ' while ' +
        high.timeframe +
        ' made ' +
        size(high.net) +
        '. Look at the ' +
        low.timeframe +
        ' losses first.'
    : null;
}

export function planResults(trades: ReviewTrade[]) {
  const group = (answer: boolean) => {
    const own = trades.filter(({ followedPlan }) => followedPlan === answer);
    return { count: own.length, net: net(own) };
  };
  return {
    followed: group(true),
    off: group(false),
    unanswered: trades.filter(({ followedPlan }) => followedPlan === null)
      .length,
  };
}

/** The length of every run of losses, in order. */
export function losingRuns(results: number[]) {
  const runs: number[] = [];
  let run = 0;
  for (const result of [...results, 1]) {
    if (result < 0) run += 1;
    else {
      if (run) runs.push(run);
      run = 0;
    }
  }
  return runs;
}

/** Backtests of the strategies traded live, or all of them before that. */
export function matching(trades: ReviewTrade[], tests: ReviewTest[]) {
  const used = new Set(trades.map(({ timeframe }) => timeframe));
  const only = used.size === 1 ? [...used][0] : null;
  return {
    strategy: only,
    tests: only ? tests.filter(({ timeframe }) => timeframe === only) : tests,
  };
}

/** Both lists must be in date order. */
export function streakCheck(trades: ReviewTrade[], tests: ReviewTest[]) {
  let current = 0;
  while (current < trades.length && trades[trades.length - 1 - current].r < 0)
    current += 1;
  const { strategy, tests: own } = matching(trades, tests);
  const runs = losingRuns(own.map(({ r }) => r));
  return {
    current,
    strategy,
    tests: own.length,
    longest: Math.max(0, ...runs),
    /** How often a run got at least this long. */
    times: runs.filter((run) => run >= Math.max(1, current)).length,
  };
}

/** What a run of backtests looked like. Too few say nothing, so then it is null. */
export function normalRun(tests: ReviewTest[]) {
  if (tests.length < 20) return null;
  const results = tests.map(({ r }) => r);
  const dates = tests.map(({ date }) => date).toSorted();
  const month = (date: string) =>
    Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
  const months = month(dates[dates.length - 1]) - month(dates[0]) + 1;
  return {
    /** Out of a hundred. */
    wins: Math.round(
      (results.filter((r) => r > 0).length / results.length) * 100,
    ),
    losses: Math.max(0, ...losingRuns(results)),
    drop: round(performanceStats(results).maxDrawdown),
    perMonth: Math.max(1, Math.round(results.length / months)),
  };
}

export const liveTradesNeeded = 20;
const testsNeeded = 30;

/**
 * Whether the average live trade is where the backtests say it should be. Luck
 * alone moves an average around, so the normal range is two standard errors
 * either side, for the same mix of 5m and 15m.
 */
export function liveCheck(trades: ReviewTrade[], tests: ReviewTest[]) {
  const count = trades.length;
  const live = count ? net(trades) / count : 0;
  let expected = 0;
  let variance = 0;
  let enoughTests = true;
  for (const timeframe of ['5m', '15m'] as const) {
    const taken = trades.filter(
      (trade) => trade.timeframe === timeframe,
    ).length;
    if (!taken) continue;
    const own = tests.filter((test) => test.timeframe === timeframe);
    if (own.length < testsNeeded) {
      enoughTests = false;
      continue;
    }
    const mean = own.reduce((sum, { r }) => sum + r, 0) / own.length;
    const spread =
      own.reduce((sum, { r }) => sum + (r - mean) ** 2, 0) / (own.length - 1);
    expected += (taken * mean) / count;
    variance += (taken * spread) / count ** 2;
  }
  const margin = 2 * Math.sqrt(variance);
  const low = expected - margin;
  const high = expected + margin;
  return {
    count,
    live,
    expected,
    low,
    high,
    verdict:
      count < liveTradesNeeded
        ? ('waiting' as const)
        : !enoughTests
          ? ('no-tests' as const)
          : live < low
            ? ('below' as const)
            : live > high
              ? ('above' as const)
              : ('normal' as const),
  };
}
