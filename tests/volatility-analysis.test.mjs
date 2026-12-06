import assert from 'node:assert/strict';
import { test } from 'node:test';
import { londonEntryInstant } from '../lib/gbpusd-daily.ts';
import { indexByDate } from '../lib/research.ts';
import {
  expectancyInterval,
  historicalVolatility,
  losingRuns,
  volatilityBuckets,
  volatilityCurve,
  volatilityDrawdowns,
  volatilityMetrics,
} from '../lib/volatility-analysis.ts';

const sample = [2, -1, -1, 0, 3, -1].map((resultR, index) => ({
  id: String(index),
  date: '2026-02-' + (10 + index),
  timeframe: index % 2 ? '5m' : '15m',
  createdAt: '',
  resultR,
  pips: index < 3 ? 60 : 90,
  regime: 'Normal',
}));

test('London wall-clock conversion respects BST and rejects ambiguous entry times', () => {
  assert.equal(
    londonEntryInstant('2026-01-09', '08:00'),
    '2026-01-09T08:00:00.000Z',
  );
  assert.equal(
    londonEntryInstant('2026-07-09', '08:00'),
    '2026-07-09T07:00:00.000Z',
  );
  assert.equal(londonEntryInstant('2026-03-29', '01:30'), null);
  assert.equal(londonEntryInstant('2026-10-25', '01:30'), null);
});

test('ATR breakdown and drawdown use recorded mixed-R outcomes', () => {
  const metrics = volatilityMetrics(sample);
  assert.equal(metrics.breakevens, 1);
  assert.equal(metrics.expectancy, 2 / 6);
  assert.equal(metrics.profitFactor, 5 / 3);
  assert.equal(metrics.net, 2);
  assert.equal(metrics.maxDrawdown, 2);
  assert.equal(metrics.longestWinningStreak, 1);
  assert.equal(metrics.longestLosingStreak, 2);
  const grouped = volatilityBuckets(sample, [60, 90]);
  assert.deepEqual(
    grouped.ranges.map((rows) => rows.length),
    [0, 3, 3],
  );
  assert.deepEqual(
    volatilityDrawdowns(sample).map(({ depth, recovered }) => [
      depth,
      recovered,
    ]),
    [
      [2, '2026-02-14'],
      [1, null],
    ],
  );
  assert.deepEqual(
    losingRuns(sample).map((run) => run.map(({ id }) => id)),
    [['1', '2']],
  );
});

test('exclusion curves preserve chronological positions and unsampled market dates preserve trade equity', () => {
  const filtered = volatilityCurve(sample, new Set(['1', '2']));
  assert.equal(filtered.length, sample.length + 1);
  assert.equal(filtered.at(-1).Original, 2);
  assert.equal(filtered.at(-1).Filtered, 4);
  assert.equal(filtered[3]['Original DD'], 2);
  assert.equal(filtered[3]['Filtered DD'], 0);
  const history = historicalVolatility(
    [],
    indexByDate(sample, ({ date }) => date),
    252,
    () => false,
  );
  assert.equal(history.length, sample.length);
  assert.equal(history.at(-1).equity, 2);
  assert.equal(history.at(-1).atr, null);
});

test('dependence-aware intervals refuse many entries clustered on too few dates', () => {
  const sameDay = Array.from({ length: 50 }, () => sample[0]);
  assert.equal(expectancyInterval(sameDay), null);
  const separateDays = Array.from({ length: 20 }, (_, i) => ({
    ...sample[0],
    date: '2026-01-' + String(i + 1).padStart(2, '0'),
  }));
  assert.deepEqual(expectancyInterval(separateDays), [2, 2]);
});
