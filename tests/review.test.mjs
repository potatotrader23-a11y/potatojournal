import assert from 'node:assert/strict';
import { test } from 'node:test';
import { joinPlan, readPlanAnswer, splitPlan } from '../lib/plan.ts';
import {
  liveCheck,
  losingRuns,
  normalRun,
  planResults,
  recapWeek,
  streakCheck,
  weekRecap,
  weekStart,
} from '../lib/review.ts';

const trade = (date, r, more = {}) => ({
  date,
  r,
  timeframe: '5m',
  outcome: r > 0 ? 'Win' : r < 0 ? 'Loss' : 'Breakeven',
  notes: 'x',
  followedPlan: true,
  ...more,
});
const backtest = (date, r, more = {}) => ({
  date,
  loggedOn: date,
  r,
  timeframe: '5m',
  hasImage: true,
  ...more,
});
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' is not ' + b);

test('the plan answer travels inside the notes and comes back out', () => {
  for (const notes of ['', 'Good entry', 'Two\n\nparts'])
    for (const followed of [true, false, null])
      assert.deepEqual(splitPlan(joinPlan(notes, followed)), {
        notes,
        followedPlan: followed,
      });
  // Changing the answer never leaves the old one behind.
  const changed = joinPlan(joinPlan('Entry', true), false);
  assert.equal(changed, 'Entry\n\nFollowed my plan: No');
  assert.equal(joinPlan(changed, null), 'Entry');
  // Only the last line counts, and nothing is ever cut off.
  assert.equal(splitPlan('Followed my plan: Yes, mostly').followedPlan, null);
  assert.equal(joinPlan('a'.repeat(5000), null).length, 5000);
  assert.equal(joinPlan('a'.repeat(4990), true), null);
  assert.deepEqual(splitPlan(null), { notes: '', followedPlan: null });
  assert.deepEqual(['yes', 'no', '', null].map(readPlanAnswer), [
    true,
    false,
    null,
    null,
  ]);
});

test('weeks run Monday to Sunday, and the recap moves on each Sunday', () => {
  assert.equal(weekStart('2027-01-02'), '2026-12-28');
  assert.equal(weekStart('2027-01-03'), '2026-12-28');
  assert.equal(weekStart('2027-01-04'), '2027-01-04');
  assert.equal(recapWeek('2027-01-02'), '2026-12-21');
  assert.equal(recapWeek('2027-01-03'), '2026-12-28');
  assert.equal(recapWeek('2027-01-06'), '2026-12-28');
});

test('a live week adds up and names its best trade', () => {
  const recap = weekRecap(
    [
      trade('2026-12-27', 3),
      trade('2026-12-28', 2),
      trade('2026-12-28', -1),
      trade('2026-12-30', 3, { timeframe: '15m' }),
      trade('2027-01-04', -1),
    ],
    [backtest('2026-12-29', 2)],
    '2026-12-28',
  );
  assert.equal(recap.source, 'live');
  assert.deepEqual([recap.count, recap.wins, recap.net], [3, 2, 4]);
  assert.deepEqual(
    recap.days.map(({ net }) => net),
    [1, 0, 3, 0, 0, 0, 0],
  );
  assert.equal(recap.best, '+3R on Wednesday, 15m');
  assert.equal(recap.focus, 'Nothing stands out. Do the same next week.');
});

test('the one thing to work on follows what cost the most', () => {
  const week = (trades) => weekRecap(trades, [], '2026-12-28').focus;
  const on = '2026-12-29';
  assert.match(
    week([
      trade(on, -1, { followedPlan: false }),
      trade(on, -1, { followedPlan: false }),
      trade(on, 2),
    ]),
    /^2 trades off plan cost you 2R/,
  );
  assert.match(
    week([trade(on, 2, { followedPlan: false })]),
    /^1 trade was off plan\. It didn’t cost you/,
  );
  assert.match(
    week([
      trade(on, 2),
      ...[1, 2].map(() => trade(on, -1, { timeframe: '15m' })),
    ]),
    /^15m lost 2R while 5m made 2R/,
  );
  assert.match(
    week([trade(on, -1, { notes: ' ' })]),
    /^Your loss has no notes/,
  );
  assert.match(
    week([trade(on, -1, { notes: '' }), trade(on, -1)]),
    /^1 of your 2 losses has no notes/,
  );
  assert.match(
    week([trade(on, 2, { followedPlan: null })]),
    /^1 trade doesn’t say/,
  );
  assert.match(week([trade(on, -1)]), /^You followed your plan and still lost/);
});

test('with no live trades, the week is the backtests saved in it', () => {
  const tests = [
    backtest('2026-03-03', -1, { loggedOn: '2026-12-29' }),
    backtest('2026-03-10', -1, { loggedOn: '2026-12-29' }),
    backtest('2026-03-17', -1, { loggedOn: '2026-12-30' }),
    backtest('2026-03-18', 2, { loggedOn: '2026-12-30' }),
  ];
  const recap = weekRecap([], tests, '2026-12-28');
  assert.deepEqual(
    [recap.source, recap.count, recap.net],
    ['backtests', 4, -1],
  );
  assert.equal(recap.best, '+1R on Wednesday, from 2 backtests');
  assert.match(recap.focus, /^Tuesdays lost 3R over 3 backtests/);
  const empty = weekRecap([], tests, '2026-12-21');
  assert.deepEqual([empty.source, empty.count, empty.best], [null, 0, '']);
});

test('followed and off-plan results are kept apart', () => {
  assert.deepEqual(
    planResults([
      trade('2027-01-04', 2),
      trade('2027-01-04', -1),
      trade('2027-01-05', -1, { followedPlan: false }),
      trade('2027-01-05', 3, { followedPlan: null }),
    ]),
    {
      followed: { count: 2, net: 1 },
      off: { count: 1, net: -1 },
      unanswered: 1,
    },
  );
});

test('losing runs are counted to the end, and breakeven ends one', () => {
  assert.deepEqual(losingRuns([2, -1, -1, 2, -1, 0, -1, -1, -1]), [2, 1, 3]);
  const tests = [2, -1, -1, 2, -1, -1, -1, 2, -1].map((r) =>
    backtest('2026-01-05', r),
  );
  const run = streakCheck(
    [trade('2027-01-04', 2), trade('2027-01-05', -1), trade('2027-01-06', -1)],
    tests,
  );
  assert.deepEqual(run, {
    current: 2,
    strategy: '5m',
    tests: 9,
    longest: 3,
    times: 2,
  });
  const none = streakCheck([], tests);
  assert.deepEqual([none.current, none.longest, none.strategy], [0, 3, null]);
});

test('a single strategy is compared with its own backtests', () => {
  const tests = [
    ...[-1, -1, -1, -1].map((r) =>
      backtest('2026-01-05', r, { timeframe: '15m' }),
    ),
    ...[-1, 2].map((r) => backtest('2026-01-06', r)),
  ];
  assert.equal(streakCheck([trade('2027-01-04', -1)], tests).longest, 1);
  assert.equal(streakCheck([], tests).longest, 5);
});

test('live results are judged only after 20 trades, against a fair range', () => {
  // 40 backtests, half +2R and half -1R: mean 0.5, variance 2.25 * 40 / 39.
  const tests = Array.from({ length: 40 }, (_, i) =>
    backtest('2026-01-05', i % 2 ? 2 : -1),
  );
  const live = (wins, count) =>
    Array.from({ length: count }, (_, i) =>
      trade('2027-01-04', i < wins ? 2 : -1),
    );
  assert.equal(liveCheck(live(5, 19), tests).verdict, 'waiting');
  const check = liveCheck(live(10, 20), tests);
  const margin = 2 * Math.sqrt((2.25 * 40) / 39 / 20);
  near(check.expected, 0.5);
  near(check.low, 0.5 - margin);
  near(check.high, 0.5 + margin);
  assert.equal(check.verdict, 'normal');
  assert.equal(liveCheck(live(5, 20), tests).verdict, 'below');
  assert.equal(liveCheck(live(18, 20), tests).verdict, 'above');
  assert.equal(liveCheck(live(10, 20), tests.slice(0, 29)).verdict, 'no-tests');
});

test('what was normal needs 20 backtests and counts every month between', () => {
  // Five losses, then one win, over and over: 24 tests in January and March.
  const tests = Array.from({ length: 24 }, (_, i) =>
    backtest(i < 12 ? '2026-01-05' : '2026-03-09', i % 6 === 5 ? 2 : -1),
  );
  assert.equal(normalRun(tests.slice(0, 19)), null);
  assert.deepEqual(normalRun(tests), {
    wins: 17,
    losses: 5,
    drop: 14,
    perMonth: 8,
  });
  // A year end is one month on from December, not eleven back.
  const overNewYear = Array.from({ length: 20 }, (_, i) =>
    backtest(i < 10 ? '2026-12-28' : '2027-01-04', 2),
  );
  assert.deepEqual(normalRun(overNewYear), {
    wins: 100,
    losses: 0,
    drop: 0,
    perMonth: 10,
  });
});
