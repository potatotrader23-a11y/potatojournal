import assert from 'node:assert/strict';
import test from 'node:test';
import { backupCsv } from '../lib/backup.ts';
import { coastSkyAt } from '../lib/coast-sky.ts';
import {
  deferDelete,
  hiddenEntries,
  settleDeletes,
} from '../lib/deferred-delete.ts';
import { milestonePoints, milestoneReached } from '../lib/milestones.ts';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function mockDelete(t, ok = true) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, options.method, options.keepalive]);
    return { ok };
  });
  return calls;
}

test('undo keeps the entry and never contacts the server', async (t) => {
  const calls = mockDelete(t);
  const undo = deferDelete(
    { ids: ['a'], url: '/api/trades/a', done() {}, failed() {} },
    20,
  );
  assert.deepEqual([...hiddenEntries()], ['a']);
  assert.equal(undo(), true);
  assert.equal(hiddenEntries().size, 0);
  await wait(40);
  assert.equal(calls.length, 0);
  assert.equal(undo(), false, 'undo works once');
});

test('a delete is sent once after the wait, and undo is then refused', async (t) => {
  const calls = mockDelete(t);
  let done = 0;
  const undo = deferDelete(
    { ids: ['b'], url: '/api/backtests/b', done: () => done++, failed() {} },
    10,
  );
  await wait(40);
  assert.deepEqual(calls, [['/api/backtests/b', 'DELETE', false]]);
  assert.equal(done, 1);
  assert.equal(hiddenEntries().size, 0);
  assert.equal(undo(), false);
});

test('saving sends waiting deletes first and only once', async (t) => {
  const calls = mockDelete(t);
  deferDelete(
    { ids: ['c'], url: '/api/backtests?timeframe=5m', done() {}, failed() {} },
    30,
  );
  await Promise.all([settleDeletes(), settleDeletes()]);
  await wait(50);
  assert.equal(calls.length, 1);
});

test('a refused delete shows the entry again', async (t) => {
  mockDelete(t, false);
  let failed = 0;
  deferDelete(
    { ids: ['d'], url: '/api/trades/d', done() {}, failed: () => failed++ },
    5,
  );
  await wait(25);
  assert.equal(failed, 1);
  assert.equal(hiddenEntries().size, 0);
});

test('leaving the page sends waiting deletes with keepalive', async (t) => {
  const calls = mockDelete(t);
  deferDelete(
    { ids: ['e'], url: '/api/trades/e', done() {}, failed() {} },
    500,
  );
  await settleDeletes(true);
  assert.deepEqual(calls, [['/api/trades/e', 'DELETE', true]]);
});

test('the backup holds every entry, in date order, and keeps notes as text', () => {
  const csv = backupCsv(
    [
      {
        id: 'bt',
        instrument: 'GBPUSD',
        timeframe: '5m',
        resultR: -1,
        backtestDate: '2026-02-01',
        createdAt: '2026-02-01T10:00:00Z',
        imageUrl: null,
        variables: {},
      },
    ],
    [
      {
        id: 'lt',
        instrument: 'GBPUSD',
        timeframe: '15m',
        tradeDate: '2026-01-05',
        tradeTime: '09:30',
        direction: 'Buy',
        lotSize: null,
        resultR: 0,
        maePips: null,
        notes: '=SUM(A1), "late"\nentry',
        imageUrl: 'x',
        postImageUrl: null,
        outcome: null,
        completedAt: null,
        createdAt: '2026-01-05T09:30:00Z',
      },
    ],
  );
  assert.ok(csv.startsWith('\uFEFFType,'));
  assert.ok(csv.indexOf('Live trade') < csv.indexOf('Backtest,GBPUSD'));
  assert.ok(csv.includes(`"'=SUM(A1), ""late""\nentry"`));
  assert.ok(csv.includes('Backtest,GBPUSD,5m,2026-02-01,,,Loss,-1,'));
  assert.ok(csv.includes('Buy,Open,,'), 'an open trade has no result');
});

test('milestones count only the first time a total passes each 50R', () => {
  assert.equal(milestoneReached(49.99), 0);
  assert.equal(milestoneReached(50), 50);
  assert.equal(milestoneReached(-120), 0);
  assert.deepEqual(milestonePoints([0, 48, 51, 47, 52, 103]), [
    { index: 2, value: 50 },
    { index: 5, value: 100 },
  ]);
  assert.deepEqual(milestonePoints([166, 179, 199]), []);
});

test('the sky is always valid and is darkest at night', () => {
  for (let hour = 0; hour <= 24; hour += 0.25) {
    const { sky, sea, sun, cloud, lift, moon, dark, drive } = coastSkyAt(hour);
    assert.equal(sky.length, 5);
    for (const color of [...sky, ...sea, sun, cloud])
      assert.match(color, /^#[0-9a-f]{6}$/);
    assert.ok(lift >= -1 && lift <= 1 && moon >= 0 && moon <= 1);
    assert.ok(dark >= 0 && dark + drive <= 1.001);
  }
  assert.ok(coastSkyAt(1).dark > 0.9 && coastSkyAt(12).dark === 0);
  assert.deepEqual(coastSkyAt(18.5), coastSkyAt(null));
});
