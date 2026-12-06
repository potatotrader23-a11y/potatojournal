import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { recordedResultR } from '../lib/backtests.ts';
import {
  eventFamily,
  newsCalendar,
  sessionBucket,
  simulateNewsExclusion,
} from '../lib/news-research.ts';
import { validateNews } from '../lib/news-validation.ts';
import {
  chronologicalHoldout,
  drawdownEpisode,
  matchByDate,
  performanceSummary,
  researchTrades,
} from '../lib/research.ts';

const base = {
  event_id: '1',
  event_name: 'CPI y/y',
  currency: 'GBP',
  impact_level: 'high',
  event_category: 'Inflation',
  release_date: '2025-01-15',
  market_release_date: '2025-01-15',
  release_timestamp_utc: '2025-01-15T07:00:00Z',
  release_timestamp_asia_manila: '2025-01-15T15:00:00+08:00',
  release_timestamp_europe_london: '2025-01-15T07:00:00+00:00',
  timestamp_status: 'official_confirmed',
  minutes_relative_to_trading_session_start: 0,
  within_trading_session: true,
  data_source: 'ONS',
  source_url: 'https://www.ons.gov.uk/',
  timestamp_source_url: 'https://www.ons.gov.uk/',
  actual_value: '2.5%',
  forecast_value: null,
  previous_value: null,
  snapshot_date: null,
  snapshot_timestamp: null,
  impact_basis: 'Snapshot rating',
};
const unknown = {
  ...base,
  event_id: '2',
  release_date: '2025-01-16',
  market_release_date: '2025-01-16',
  release_timestamp_utc: null,
  release_timestamp_asia_manila: null,
  release_timestamp_europe_london: null,
  within_trading_session: null,
  minutes_relative_to_trading_session_start: null,
  timestamp_status: 'unknown_or_tentative',
};
const rules = {
  announcement: '',
  eventId: '',
  currencies: [],
  families: [],
  timing: [],
  officialOnly: true,
};

test('Manila date matching handles FOMC rolling over from the U.S. market date', () => {
  const fomc = {
    ...base,
    currency: 'USD',
    event_name: 'FOMC Statement',
    release_date: '2025-03-20',
    market_release_date: '2025-03-19',
    release_timestamp_utc: '2025-03-19T18:00:00Z',
    release_timestamp_asia_manila: '2025-03-20T02:00:00+08:00',
    release_timestamp_europe_london: '2025-03-19T18:00:00+00:00',
    minutes_relative_to_trading_session_start: -780,
    within_trading_session: false,
  };
  validateNews([fomc]);
  const dateFor = newsCalendar([fomc]);
  assert.equal(dateFor('2025-03-19').events.length, 0);
  assert.deepEqual(dateFor('2025-03-20').events, [fomc]);
  assert.equal(eventFamily(fomc), 'fomc');
  assert.equal(
    eventFamily({ ...fomc, event_name: 'FOMC Meeting Minutes' }),
    null,
  );
});

test('empty dates stay partial or unknown unless explicitly audited', () => {
  const coverage = {
    snapshotFrom: '2023-01-01',
    snapshotThrough: '2025-04-07',
    supplementalThrough: '2026-12-06',
    verifiedDays: [
      { date: '2025-01-17', evidence: 'Test audit' },
      { date: '2025-01-18', evidence: ' ' },
    ],
  };
  const dayFor = newsCalendar([base], coverage);
  assert.equal(dayFor('2025-01-15').coverageStatus, 'partial');
  assert.equal(dayFor('2025-01-17').coverageStatus, 'verified');
  assert.equal(dayFor('2025-01-18').coverageStatus, 'partial');
  assert.equal(dayFor('2025-11-27').coverageStatus, 'partial');
  assert.equal(dayFor('2026-12-07').coverageStatus, 'unknown');
});

test('session boundaries, status and combined exclusion rules preserve unknown release times', () => {
  const snapshot = {
    ...base,
    event_id: '3',
    release_date: '2025-01-20',
    timestamp_status: 'snapshot_unverified',
  };
  assert.equal(
    sessionBucket({ ...base, minutes_relative_to_trading_session_start: -1 }),
    'before',
  );
  assert.equal(sessionBucket(base), 'during');
  assert.equal(
    sessionBucket({ ...base, minutes_relative_to_trading_session_start: 239 }),
    'during',
  );
  assert.equal(
    sessionBucket({ ...base, minutes_relative_to_trading_session_start: 240 }),
    'after',
  );
  assert.equal(sessionBucket(unknown, false), 'unknown');
  const joined = matchByDate(
    [base.release_date, unknown.release_date, snapshot.release_date],
    (date) => date,
    newsCalendar([base, unknown, snapshot]),
  );
  const timing = { ...rules, timing: ['during'] };
  assert.deepEqual(
    simulateNewsExclusion(joined, timing).removed.map(({ item }) => item),
    [base.release_date],
  );
  assert.deepEqual(
    simulateNewsExclusion(joined, {
      ...timing,
      officialOnly: false,
    }).removed.map(({ item }) => item),
    [base.release_date, snapshot.release_date],
  );
  assert.equal(
    simulateNewsExclusion(joined, {
      ...timing,
      currencies: ['GBP'],
      families: ['cpi'],
    }).removed.length,
    3,
  );
  assert.equal(
    simulateNewsExclusion(joined, { ...rules, eventId: '2' }).removed[0].item,
    unknown.release_date,
  );
  assert.equal(joined.length, 3);
});

test('actual stored outcomes, chronological order, holdout, streak and drawdown', () => {
  const outcomes = [2, -1, -1, 0, 3, -1];
  const rows = outcomes
    .map((researchResultR, i) => ({
      id: String(i),
      backtestDate: '2025-01-' + (10 + i),
      createdAt: '',
      timeframe: i % 2 ? '5m' : '15m',
      researchResultR,
    }))
    .reverse();
  const trades = researchTrades(
    [...rows, { ...rows[0], id: 'missing', researchResultR: null }],
    { from: '', to: '' },
  );
  assert.deepEqual(
    trades.map((trade) => trade.resultR),
    outcomes,
  );
  const stats = performanceSummary(trades);
  assert.equal(stats.count, 6);
  assert.equal(stats.wins, 2);
  assert.equal(stats.losses, 3);
  assert.equal(stats.net, 2);
  assert.equal(stats.expectancy, 2 / 6);
  assert.equal(stats.winRate, 2 / 6);
  assert.equal(stats.profitFactor, 5 / 3);
  assert.equal(stats.maxDrawdown, 2);
  assert.equal(stats.longestLosingStreak, 2);
  assert.equal(drawdownEpisode(trades).troughDate, '2025-01-12');
  assert.equal(drawdownEpisode(trades).recoveryDate, '2025-01-14');
  assert.equal(chronologicalHoldout(trades, '2025-01-13').holdout.length, 3);
  assert.equal(recordedResultR({ resultR: '0' }), 0);
  assert.equal(recordedResultR({ resultR: '' }), null);
  assert.equal(recordedResultR({ resultR: null }), null);
});

test('import rejects duplicate occurrences, missing provenance and false DST offsets', () => {
  assert.doesNotThrow(() => validateNews([base, unknown]));
  assert.throws(
    () => validateNews([base, { ...base, event_id: 'duplicate' }]),
    /duplicate/,
  );
  assert.throws(
    () => validateNews([{ ...base, timestamp_source_url: null }]),
    /release time/,
  );
  assert.throws(
    () =>
      validateNews([
        {
          ...base,
          release_timestamp_europe_london: '2025-01-15T08:00:00+01:00',
        },
      ]),
    /release time/,
  );
  assert.throws(
    () => validateNews([{ ...unknown, within_trading_session: false }]),
    /remain null/,
  );
});

const imported = new URL('../data/research/gbpusd-news.json', import.meta.url);
let data;
try {
  data = JSON.parse(readFileSync(imported, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
test(
  'imported historical snapshot preserves coverage and session counts',
  { skip: !data },
  () => {
    validateNews(data);
    assert.equal(data.length, 1607);
    assert.equal(
      data.filter((event) => event.release_timestamp_utc === null).length,
      185,
    );
    assert.equal(
      data.filter((event) => sessionBucket(event, false) === 'during').length,
      108,
    );
    assert.equal(
      data.filter((event) => sessionBucket(event) === 'during').length,
      67,
    );
  },
);
