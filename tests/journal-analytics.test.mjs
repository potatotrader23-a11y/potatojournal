import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  inDateRange,
  monthlyNet,
  periodRange,
  performanceStats,
  strategySeries,
} from '../lib/journal-analytics.ts';

test('monthly totals sum each recorded R once by entry month', () => {
  assert.deepEqual(
    monthlyNet([
      { date: '2026-02-10', resultR: -1 },
      { date: '2026-01-30', resultR: 2 },
      { date: '2026-02-02', resultR: 3 },
    ]),
    [
      { month: '2026-01', net: 2 },
      { month: '2026-02', net: 2 },
    ],
  );
});

test('legacy return, expectancy, drawdown, and profit factor agree on fixed R history', () => {
  assert.deepEqual(performanceStats([2, -1, -1, 3, -1]), {
    net: 2,
    expectancy: 0.4,
    profitFactor: 5 / 3,
    maxDrawdown: 2,
    recoveryFactor: 1,
  });
  assert.equal(performanceStats([-1, -1]).maxDrawdown, 2);
  assert.equal(performanceStats([3]).profitFactor, Infinity);
  assert.equal(performanceStats([]).expectancy, null);
});

test('comparison keeps both strategies on the same entry axis and reproduces merged equity', () => {
  const entries = [
    { timeframe: '5m', resultR: 2 },
    { timeframe: '15m', resultR: -1 },
    { timeframe: '15m', resultR: 3 },
    { timeframe: '5m', resultR: -1 },
  ];
  assert.deepEqual(strategySeries(entries), [
    { entry: 0, five: 0, fifteen: 0, combined: 0 },
    { entry: 1, five: 2, fifteen: 0, combined: 2 },
    { entry: 2, five: 2, fifteen: -1, combined: 1 },
    { entry: 3, five: 2, fifteen: 2, combined: 4 },
    { entry: 4, five: 1, fifteen: 2, combined: 3 },
  ]);
  assert.equal(
    strategySeries(entries).at(-1).combined,
    performanceStats(entries.map((entry) => entry.resultR)).net,
  );
});

test('date filters include both endpoints, handle leap months, and keep open boundaries', () => {
  const range = periodRange('2024-03-31', '1m');
  assert.deepEqual(range, { from: '2024-02-29', to: '2024-03-31' });
  assert.equal(inDateRange('2024-02-29', range), true);
  assert.equal(inDateRange('2024-03-31', range), true);
  assert.equal(inDateRange('2024-04-01', range), false);
  assert.equal(inDateRange('2024-01-01', { from: '', to: '2024-03-31' }), true);
  assert.equal(
    inDateRange('2024-03-01', { from: '2024-03-30', to: '2024-02-01' }),
    false,
  );
  assert.deepEqual(periodRange('2024-03-31', 'ytd'), {
    from: '2024-01-01',
    to: '2024-03-31',
  });
});
