import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  auditCoverage,
  latestCompletedMarketDate,
  parseDailyExport,
  validateDailyCandles,
} from '../lib/gbpusd-daily.ts';

const head = 'time,open,high,low,close\n';
const valid = '1.25,1.27,1.24,1.26';
const asOf = Date.parse('2026-12-06T12:00:00Z');
const bar = (open) => open + ',' + valid;

test('New York closing labels follow winter and summer offsets', () => {
  const { candles } = parseDailyExport(
    head + bar('2024-03-07 22:00') + '\n' + bar('2024-03-10 21:00'),
    asOf,
  );
  assert.deepEqual(
    candles.map(({ date, closedAt }) => [date, closedAt]),
    [
      ['2024-03-08', '2024-03-08T22:00:00.000Z'],
      ['2024-03-11', '2024-03-11T21:00:00.000Z'],
    ],
  );
  assert.throws(
    () => parseDailyExport(head + bar('2024-03-10 22:00'), asOf),
    /boundary/,
  );
  assert.throws(
    () => parseDailyExport(head + bar('2024-03-30 00:00'), asOf),
    /boundary/,
  );
});

test('active bar is excluded and counts as complete only at the close', () => {
  const csv = head + bar('2026-12-03 22:00');
  assert.deepEqual(parseDailyExport(csv, Date.parse('2026-12-04T21:59:59Z')), {
    candles: [],
    incomplete: 1,
    weekendRows: [],
  });
  assert.equal(
    parseDailyExport(csv, Date.parse('2026-12-04T22:00:00Z')).candles.length,
    1,
  );
  assert.equal(latestCompletedMarketDate(asOf), '2026-12-04');
  assert.equal(
    latestCompletedMarketDate(Date.parse('2026-06-09T20:59:00Z')),
    '2026-06-08',
  );
});

test('quoted Friday-close tail and Sunday reopening are treated differently', () => {
  const result = parseDailyExport(
    head + bar('2024-02-09 22:00') + '\n' + bar('2024-02-11 22:00'),
    asOf,
  );
  assert.deepEqual(result.weekendRows, ['2024-02-09T22:00:00.000Z']);
  assert.deepEqual(
    result.candles.map((candle) => candle.date),
    ['2024-02-12'],
  );
});

test('malformed dates, duplicate records, invalid prices and wrong source shapes are rejected', () => {
  assert.throws(
    () => parseDailyExport('time,close\n2025-01-01,1.25', asOf),
    /header/,
  );
  assert.throws(
    () => parseDailyExport(head + bar('2024-02-30 22:00'), asOf),
    /opening timestamp/,
  );
  assert.throws(
    () =>
      parseDailyExport(
        head + bar('2026-12-03 22:00') + '\n' + bar('2026-12-03 22:00'),
        asOf,
      ),
    /Duplicate/,
  );
  assert.throws(
    () => parseDailyExport(head + '2026-12-03 22:00,1.25,1.23,1.24,1.26', asOf),
    /Invalid OHLC/,
  );
  const {
    candles: [candle],
  } = parseDailyExport(head + bar('2026-12-03 22:00'), asOf);
  assert.throws(
    () => validateDailyCandles([{ ...candle, volume: -1 }]),
    /volume/,
  );
  assert.equal(candle.volume, null);
});

test('coverage separates weekends, holiday candidates and other missing weekdays', () => {
  const { candles } = parseDailyExport(head + bar('2023-12-21 22:00'), asOf);
  const report = auditCoverage(candles, '2023-12-22', '2023-12-27');
  assert.deepEqual(report.weekends, ['2023-12-23', '2023-12-24']);
  assert.deepEqual(report.holidayGaps, ['2023-12-25']);
  assert.deepEqual(report.missing, ['2023-12-26', '2023-12-27']);
  assert.deepEqual(report.years, { 2023: 1 });
});
