import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  atrMatcher,
  calculateDailyAtr,
  enrichAtrTrades,
  lookbacks,
  rangeOf,
  regimeOf,
} from '../lib/atr-research.ts';
import {
  DAY_MS,
  dailySource,
  parseDailyExport,
  utcDay,
} from '../lib/gbpusd-daily.ts';

function sequence(count) {
  const rows = [];
  for (let ms = Date.parse('2024-02-01'); rows.length < count; ms += DAY_MS) {
    if ([0, 6].includes(new Date(ms).getUTCDay())) continue;
    const day = utcDay(ms - DAY_MS);
    const clock = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/New_York',
      hour: '2-digit',
      hourCycle: 'h23',
    });
    const hour =
      clock.format(Date.parse(day + 'T21:00:00Z')) === '17' ? '21' : '22';
    rows.push(day + ' ' + hour + ':00,1.25,1.26,1.24,1.25');
  }
  return parseDailyExport(
    'time,open,high,low,close\n' + rows.join('\n'),
    Infinity,
  ).candles;
}

test('Wilder ATR seeds 14 previous-close true ranges, captures gaps, and converts pips', () => {
  const candles = sequence(16);
  candles[15] = {
    ...candles[15],
    open: 1.29,
    high: 1.3,
    low: 1.28,
    close: 1.29,
  };
  const rows = calculateDailyAtr(candles);
  assert.equal(rows[0].trueRange, null);
  assert.equal(rows[13].atr, null);
  assert(Math.abs(rows[14].pips - 200) < 1e-9);
  assert(Math.abs(rows[15].trueRange - 0.05) < 1e-12);
  assert(Math.abs(rows[15].atr - (0.02 * 13 + 0.05) / 14) < 1e-12);
});

test('rolling percentiles only use preceding available ATRs and handle ties', () => {
  const candles = sequence(300);
  const rows = calculateDailyAtr(candles);
  for (const lookback of lookbacks) {
    assert.equal(rows[13 + lookback].percentile[lookback], null);
    assert.equal(rows[14 + lookback].percentile[lookback], 50);
  }
  const changedFuture = candles.map((candle, i) =>
    i >= 280 ? { ...candle, high: 1.5 } : candle,
  );
  assert.deepEqual(
    calculateDailyAtr(changedFuture).slice(0, 280),
    rows.slice(0, 280),
  );
  assert.equal(calculateDailyAtr(changedFuture)[280].percentile[252], 100);
  assert.equal(regimeOf(19.99), 'Very Low');
  assert.equal(regimeOf(20), 'Low');
  assert.equal(regimeOf(80), 'Extreme');
  assert.equal(rangeOf(40, [40, 60]), 1);
  assert.equal(rangeOf(60, [40, 60]), 2);
});

test('date-only and exact-time matching cannot use the trade day’s future close', () => {
  const candles = sequence(40);
  const metadata = {
    version: 1,
    source: dailySource,
    from: candles[0].date,
    syncedAt: candles.at(-1).closedAt,
    candles,
  };
  const rows = calculateDailyAtr(candles);
  const find = atrMatcher(metadata, rows);
  const prior = rows[19];
  const next = rows[20];
  assert.equal(find(next.date).candle.date, prior.date);
  assert.equal(find(next.date, next.closedAt).candle.date, prior.date);
  assert.equal(
    find(next.date, new Date(Date.parse(next.closedAt) + 1).toISOString())
      .candle.date,
    next.date,
  );
  assert.equal(find('2030-01-01'), null);
  const changed = calculateDailyAtr(
    candles.map((candle, i) => (i >= 20 ? { ...candle, high: 1.6 } : candle)),
  );
  assert.deepEqual(atrMatcher(metadata, changed)(next.date), find(next.date));
});

test('unexplained weekday gaps break the ATR chain', () => {
  const candles = sequence(40);
  const afterGap = candles.filter((_, i) => i !== 20);
  const rows = calculateDailyAtr(afterGap);
  assert.equal(rows[20].atr, null);
  assert.equal(rows[33].atr, null);
  assert.notEqual(rows[34].atr, null);
});

test('read-only enrichment preserves outcomes, same-date trades and unmatched records', () => {
  const candles = sequence(360);
  const metadata = {
    version: 1,
    source: dailySource,
    from: candles[0].date,
    syncedAt: candles.at(-1).closedAt,
    candles,
  };
  const date = candles.at(-1).date;
  const trades = [
    { id: 'a', timeframe: '5m', date, createdAt: '', resultR: 2 },
    { id: 'b', timeframe: '15m', date, createdAt: '', resultR: -1 },
    {
      id: 'c',
      timeframe: '15m',
      date: '2020-01-01',
      createdAt: '',
      resultR: 3,
    },
  ];
  const rows = enrichAtrTrades(
    trades,
    metadata,
    calculateDailyAtr(candles),
    252,
  );
  assert.deepEqual(
    rows.map(({ id, resultR }) => ({ id, resultR })),
    trades.map(({ id, resultR }) => ({ id, resultR })),
  );
  assert.equal(rows[0].referenceDate, rows[1].referenceDate);
  assert.equal(rows[0].pips, rows[1].pips);
  assert.equal(rows[0].match, 'date');
  assert.equal(rows[2].availability, 'unavailable');
  assert.equal(rows[2].pips, null);
  assert.equal(trades[0].pips, undefined);
});
