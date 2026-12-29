import test from 'node:test';
import assert from 'node:assert/strict';
import { grossUsd, journalBalance, journalSetup, sessionTotals } from '../lib/causeway.ts';

test('the balance settings reject invalid dates and balances', () => {
  assert.equal(journalBalance({ startingBalance: 1000, startDate: '2026-02-31' }).startDate, '');
  assert.equal(journalBalance({ startingBalance: -500 }).startingBalance, null);
  assert.equal(journalSetup('Open retest'), 'Open retest');
  assert.equal(journalSetup('Unrecognized setup'), null);
});

test('GBPUSD gross USD uses signed pips and standard lot size', () => {
  assert.equal(grossUsd(20, 1), 200);
  assert.equal(grossUsd(-11.5, 0.2), -23);
});

test('daily totals preserve zero, omit unknown cash and exclude open trades', () => {
  const trades = [
    { date: '2026-12-04', outcome: 'Loss', r: -1, usd: null },
    { date: '2026-12-03', outcome: null, r: 0, usd: null },
    { date: '2026-12-02', outcome: 'Breakeven', r: 0, usd: 0 },
    { date: '2026-12-02', outcome: 'Win', r: 2, usd: 50 },
  ];
  assert.deepEqual(sessionTotals(trades, 'usd').map(({ date, result }) => [date, result]), [['2026-12-02', 50]]);
  assert.deepEqual(sessionTotals(trades, 'r').map(({ date, result }) => [date, result]), [['2026-12-02', 2], ['2026-12-04', -1]]);
});
