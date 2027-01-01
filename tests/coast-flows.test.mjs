import assert from 'node:assert/strict';
import test from 'node:test';
import { createServerClient } from '@supabase/ssr';
import { inDateRange, performanceStats } from '../lib/journal-analytics.ts';
import { sessionTotals } from '../lib/causeway.ts';

const fixtureBackend = 'http://127.0.0.1:3048';
const fixtureApp = 'http://localhost:3047';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==',
  'base64',
);

function chartFile(name) {
  return new File([png], name, { type: 'image/png' });
}

async function verifyChart(url) {
  assert.ok(url);
  const photo = await fetch(url);
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), png);
}

test('calendar and equity include both month endpoints and combine trades on the same day', () => {
  const rows = [
    { date: '2026-01-31', r: 2, outcome: 'Win' },
    { date: '2026-02-01', r: 3, outcome: 'Win' },
    { date: '2026-02-01', r: -1, outcome: 'Loss' },
    { date: '2026-02-28', r: -1, outcome: 'Loss' },
    { date: '2026-03-01', r: 2, outcome: 'Win' },
  ];
  const range = { from: '2026-02-01', to: '2026-02-28' };
  const monthly = rows.filter(({ date }) => inDateRange(date, range));
  assert.deepEqual(
    sessionTotals(monthly, 'r').map(({ date, result }) => [date, result]),
    [
      ['2026-02-01', 2],
      ['2026-02-28', -1],
    ],
  );
  assert.equal(performanceStats(monthly.map(({ r }) => r)).net, 1);
});

test(
  'coast mutation workflow through the unchanged journal API',
  {
    skip: process.env.POTATO_RUN_COAST_FIXTURE_TEST !== '1',
  },
  async (t) => {
    const meta = await fetch(fixtureBackend + '/__coast_fixture');
    assert.deepEqual(await meta.json(), { fixture: 'potato-journal-coast' });

    const cookies = new Map();
    const supabase = createServerClient(
      fixtureBackend,
      'isolated-coast-test-fixture',
      {
        cookies: {
          getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
          setAll: (items) => {
            for (const { name, value } of items) cookies.set(name, value);
          },
        },
      },
    );
    const authentication = await supabase.auth.signInWithPassword({
      email: 'review@example.test',
      password: 'coast-fixture-only',
    });
    assert.equal(authentication.error, null);
    assert.equal(authentication.data.user.email, 'review@example.test');

    const request = async (path, method = 'GET', fields) => {
      const body = fields ? new FormData() : undefined;
      for (const [key, value] of Object.entries(fields ?? {}))
        body.set(key, value);
      const response = await fetch(fixtureApp + '/api/' + path, {
        method,
        ...(body ? { body } : {}),
        headers: {
          Cookie: [...cookies]
            .map(([name, value]) => name + '=' + value)
            .join('; '),
        },
      });
      return { status: response.status, data: await response.json() };
    };
    const list = async (path) => {
      const response = await request(path);
      assert.equal(response.status, 200);
      assert.ok(Array.isArray(response.data));
      return response.data;
    };

    await t.test(
      'rejects invalid results, adds and edits real API rows, and deletes one or one timeframe',
      async () => {
        const initial = await list('backtests');
        const olderFifteen = initial
          .filter(({ timeframe }) => timeframe === '15m')
          .map(({ id }) => id)
          .sort();
        const fields = {
          timeframe: '5m',
          resultR: '2',
          variables: '{}',
          backtestDate: '2026-02-28',
        };
        const invalid = await request('backtests', 'POST', {
          ...fields,
          resultR: '3',
        });
        assert.equal(invalid.status, 400);
        assert.equal((await list('backtests')).length, initial.length);
        const toReject = new File(['bad'], 'fixture.txt', {
          type: 'text/plain',
        });
        assert.equal(
          (await request('backtests', 'POST', { ...fields, image: toReject }))
            .status,
          400,
        );
        const added = await request('backtests', 'POST', {
          ...fields,
          image: chartFile('backtest.png'),
        });
        assert.equal(added.status, 200);
        const id = added.data.id;
        const addedRow = (await list('backtests')).find((row) => row.id === id);
        assert.equal(addedRow.backtestDate, '2026-02-28');
        assert.equal(addedRow.resultR, 2);
        await verifyChart(addedRow.imageUrl);
        const replaced = await request('backtests/' + id, 'PATCH', {
          ...fields,
          image: chartFile('replaced-backtest.png'),
        });
        assert.equal(replaced.status, 200);
        const replacement = (await list('backtests')).find(
          (row) => row.id === id,
        );
        await verifyChart(replacement.imageUrl);
        assert.equal((await fetch(addedRow.imageUrl)).status, 404);
        const edited = await request('backtests/' + id, 'PATCH', {
          ...fields,
          resultR: '-1',
          backtestDate: '2026-02-01',
          removeImage: 'true',
        });
        assert.equal(edited.status, 200);
        const updated = (await list('backtests')).find((row) => row.id === id);
        assert.equal(updated.backtestDate, '2026-02-01');
        assert.equal(updated.resultR, -1);
        assert.equal(updated.imageUrl, null);
        assert.equal((await fetch(replacement.imageUrl)).status, 404);
        assert.equal((await request('backtests/' + id, 'DELETE')).status, 200);
        assert.equal(
          (await list('backtests')).some((row) => row.id === id),
          false,
        );
        assert.equal(
          (await request('backtests?timeframe=5m', 'DELETE')).status,
          200,
        );
        const remaining = await list('backtests');
        assert.equal((await request('backtests/' + id, 'DELETE')).status, 404);
        assert.equal(
          remaining.some(({ timeframe }) => timeframe === '5m'),
          false,
        );
        assert.deepEqual(
          remaining
            .filter(({ timeframe }) => timeframe === '15m')
            .map(({ id }) => id)
            .sort(),
          olderFifteen,
        );
      },
    );

    await t.test(
      'logs an open trade, requires valid closure data, edits the result, and returns to empty after delete',
      async () => {
        const before = await list('trades');
        assert.equal(before.length, 0);
        const created = await request('trades', 'POST', {
          tradeDate: '2026-02-01',
          tradeTime: '09:30',
          timeframe: '15m',
          direction: 'Buy',
          notes: 'Loopback test only',
          image: chartFile('entry.png'),
        });
        assert.equal(created.status, 200);
        const path = 'trades/' + created.data.id;
        const [open] = await list('trades');
        assert.equal(open.outcome, null);
        await verifyChart(open.imageUrl);
        assert.equal(
          (await request(path, 'PATCH', { resultR: '3', maePips: '-1' }))
            .status,
          400,
        );
        assert.equal((await list('trades'))[0].outcome, null);
        assert.equal(
          (
            await request(path, 'PATCH', {
              resultR: '-1',
              notes: 'Closed in fixture',
              postImage: chartFile('close.png'),
            })
          ).status,
          200,
        );
        const [closed] = await list('trades');
        assert.equal(closed.outcome, 'Loss');
        await verifyChart(closed.postImageUrl);
        assert.equal(
          (
            await request(path, 'PATCH', {
              resultR: '3',
              maePips: '4.5',
              notes: 'Corrected in fixture',
              followedPlan: 'yes',
              postImage: chartFile('corrected-close.png'),
            })
          ).status,
          200,
        );
        const [edited] = await list('trades');
        assert.equal(edited.outcome, 'Win');
        assert.equal(edited.maePips, 4.5);
        assert.equal(edited.followedPlan, true);
        assert.equal(edited.notes, 'Corrected in fixture');
        await verifyChart(edited.imageUrl);
        await verifyChart(edited.postImageUrl);
        assert.equal((await fetch(closed.postImageUrl)).status, 404);
        assert.equal((await request(path, 'DELETE')).status, 200);
        assert.deepEqual(await list('trades'), []);
        assert.equal((await fetch(edited.imageUrl)).status, 404);
        assert.equal((await fetch(edited.postImageUrl)).status, 404);
        assert.equal((await request(path, 'DELETE')).status, 404);
      },
    );
  },
);
