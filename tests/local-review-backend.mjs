// Loopback-only fixture for the real application's browser regression checks.
// No database connection, environment variables, credentials, or network writes.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const port = Number(process.env.POTATO_COAST_FIXTURE_PORT || 3048);
const appPort = port - 1;

const user = {
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'review@example.test',
  app_metadata: { provider: 'email' },
  user_metadata: {},
  created_at: '2025-01-01T00:00:00Z',
};
const baselineBacktests = () =>
  Array.from({ length: 24 }, (_, index) => {
    const day = String((index % 12) + 1).padStart(2, '0');
    const month = index < 12 ? '06' : '11';
    const timeframe = index % 2 ? '15m' : '5m';
    return {
      id: randomUUID(),
      user_id: user.id,
      instrument: 'GBPUSD',
      timeframe,
      backtest_date: `2026-${month}-${day}`,
      created_at: `2026-${month}-${day}T10:00:00Z`,
      variables: {},
      results: { resultR: index % 3 ? (timeframe === '5m' ? 2 : 3) : -1 },
      image_path: null,
    };
  });
const trades = [];
// Finance passcode per key, and the tokens that have given it.
const passcodes = new Map();
const unlocked = new Map();
const records = { backtests: baselineBacktests(), trades };
const finance = { finance_debts: [], finance_bills: [], finance_entries: [] };
// The other apps: one row per item, and game files in pieces.
const apps = { os_items: [], os_files: [] };
const objects = new Map();
const faults = new Map();
const readBytes = async (request) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
};
const readJson = async (request) =>
  JSON.parse((await readBytes(request)).toString() || '{}');
const accessToken = () => {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, role: user.role, exp: Math.floor(Date.now() / 1000) + 7200 })}.local-fixture`;
};

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1:' + port);
  response.setHeader(
    'Access-Control-Allow-Origin',
    'http://localhost:' + appPort,
  );
  response.setHeader('Access-Control-Allow-Headers', '*');
  response.setHeader(
    'Access-Control-Allow-Methods',
    'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
  );
  const send = (body, status = 200) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(body === null ? '' : JSON.stringify(body));
  };
  if (request.method === 'OPTIONS') return send(null, 204);
  if (url.pathname === '/__coast_fixture')
    return send({ fixture: 'potato-journal-coast' });
  if (
    url.pathname === '/__coast_fixture/control' &&
    request.method === 'POST'
  ) {
    const control = await readJson(request);
    if (control.reset) {
      records.backtests.splice(
        0,
        records.backtests.length,
        ...(control.empty ? [] : baselineBacktests()),
      );
      records.trades.length = 0;
      for (const rows of Object.values(finance)) rows.length = 0;
      for (const rows of Object.values(apps)) rows.length = 0;
      passcodes.clear();
      unlocked.clear();
      user.user_metadata = {};
      faults.clear();
      objects.clear();
    }
    if (control.clearFaults) faults.clear();
    if (control.expire) unlocked.clear();
    if (control.endWait)
      for (const saved of passcodes.values()) saved.until = 0;
    for (const fault of control.faults ?? []) {
      const key = fault.method + ' ' + fault.path;
      faults.set(key, fault);
    }
    return send({
      ok: true,
      counts: {
        backtests: records.backtests.length,
        trades: records.trades.length,
        debts: finance.finance_debts.length,
        bills: finance.finance_bills.length,
        entries: finance.finance_entries.length,
        images: objects.size,
      },
    });
  }
  const faultKey = request.method + ' ' + url.pathname;
  const fault = faults.get(faultKey);
  if (fault) {
    if (!fault.repeat) faults.delete(faultKey);
    if (fault.delay) await delay(fault.delay);
    if (fault.status) {
      const code = fault.code ?? 'fixture_failure';
      return send(
        { message: 'Isolated test failure', code, error_code: code },
        fault.status,
      );
    }
  }
  if (url.pathname === '/auth/v1/token')
    return send({
      access_token: accessToken(),
      token_type: 'bearer',
      expires_in: 7200,
      refresh_token: 'local-fixture',
      user,
    });
  if (url.pathname === '/auth/v1/user') {
    if (request.method === 'PUT') {
      const body = await readJson(request);
      if (body.data) Object.assign(user.user_metadata, body.data);
    }
    return send(user);
  }
  if (url.pathname === '/auth/v1/recover') return send({});
  if (url.pathname === '/auth/v1/signup') return send(user);
  if (url.pathname === '/auth/v1/logout') return send(null, 204);

  const storage =
    /^\/storage\/v1\/object\/(?:((?:sign))\/)?(trade-images|backtest-images)(?:\/(.+))?$/.exec(
      url.pathname,
    );
  if (storage) {
    const [, signing, bucket, path] = storage;
    const key = bucket + '/' + path;
    if (request.method === 'GET' && signing) {
      const object = objects.get(key);
      if (!object) return send({ message: 'No fixture image' }, 404);
      response.writeHead(200, { 'Content-Type': object.type });
      response.end(object.data);
      return;
    }
    if (request.method === 'POST' && signing) {
      if (!objects.has(key)) return send({ message: 'No fixture image' }, 404);
      return send({
        signedURL: '/object/sign/' + key + '?token=local-fixture',
      });
    }
    const bytes = await readBytes(request);
    if (request.method === 'POST' && path) {
      const contentType =
        request.headers['content-type'] ?? 'application/octet-stream';
      let data = bytes;
      let type = contentType;
      if (contentType.startsWith('multipart/form-data')) {
        const form = await new Request(url, {
          method: 'POST',
          headers: { 'Content-Type': contentType },
          body: bytes,
        }).formData();
        const file = [...form.values()].find((field) => field instanceof File);
        if (!file) return send({ message: 'No fixture file part' }, 400);
        data = Buffer.from(await file.arrayBuffer());
        type = file.type;
      }
      objects.set(key, { type, data });
      return send({ Key: key });
    }
    if (request.method === 'DELETE') {
      const body = JSON.parse(bytes.toString() || '{}');
      for (const prefix of body.prefixes ?? [])
        objects.delete(bucket + '/' + prefix);
      return send([]);
    }
  }
  const owner = request.headers['x-finance-key'];
  const open =
    Boolean(owner) &&
    (!passcodes.has(owner) ||
      unlocked.get(request.headers['x-finance-unlock']) === owner);
  if (url.pathname === '/rest/v1/rpc/finance_begin') return send(null, 204);
  if (url.pathname === '/rest/v1/rpc/finance_state')
    return send({ set: passcodes.has(owner), open });
  const passcodeCall = /^\/rest\/v1\/rpc\/finance_(unlock|set_passcode)$/.exec(
    url.pathname,
  );
  if (passcodeCall) {
    const { code, current_code: current } = await readJson(request);
    const saved = passcodes.get(owner);
    const choosing = passcodeCall[1] === 'set_passcode';
    if (!saved && !choosing) return send({ status: 'new' });
    if (saved) {
      const seconds = Math.ceil((saved.until - Date.now()) / 1000);
      if (seconds > 0) return send({ status: 'wait', seconds });
      if ((choosing ? current : code) !== saved.code) {
        saved.misses += 1;
        if (saved.misses < 5)
          return send({ status: 'wrong', left: 5 - saved.misses });
        saved.until = Date.now() + 60_000;
        return send({ status: 'wait', seconds: 60 });
      }
      saved.misses = 0;
    }
    if (choosing) {
      for (const [token, person] of unlocked)
        if (person === owner) unlocked.delete(token);
      passcodes.set(owner, { code, misses: 0, until: 0 });
    }
    const token = (randomUUID() + randomUUID()).replaceAll('-', '');
    unlocked.set(token, owner);
    return send({ status: 'open', token });
  }
  const table = url.pathname.replace('/rest/v1/', '');
  if (Object.hasOwn(finance, table)) {
    const rows = finance[table];
    const matches = rows.filter(
      (row) =>
        open &&
        row.owner === owner &&
        (!url.searchParams.has('id') ||
          url.searchParams.get('id') === `eq.${row.id}`),
    );
    if (!open && request.method === 'POST')
      return send({ message: 'The passcode is needed', code: '42501' }, 401);
    if (request.method === 'GET') {
      const from = Number(url.searchParams.get('offset') ?? 0);
      const count = Number(url.searchParams.get('limit') ?? 1000);
      return send(matches.slice(from, from + count));
    }
    if (request.method === 'DELETE') {
      for (const row of matches) {
        rows.splice(rows.indexOf(row), 1);
        for (const entry of finance.finance_entries) {
          if (entry.debt_id === row.id) entry.debt_id = null;
          if (entry.bill_id === row.id) entry.bill_id = null;
        }
      }
      return send(matches.map((row) => ({ id: row.id })));
    }
    const body = await readJson(request);
    // The same rule as the real table: a bill is paid once a month.
    const id = matches[0]?.id ?? body.id;
    if (
      body.bill_id &&
      rows.some(
        (row) =>
          row.id !== id &&
          row.bill_id === body.bill_id &&
          row.entry_date.slice(0, 7) === body.entry_date.slice(0, 7),
      ) &&
      (request.method === 'POST' || matches.length)
    )
      return send({ message: 'duplicate key', code: '23505' }, 409);
    if (request.method === 'PATCH') {
      for (const row of matches) Object.assign(row, body);
      return send(matches.map((row) => ({ id: row.id })));
    }
    rows.push({ created_at: new Date().toISOString(), ...body, owner });
    return send(null, 201);
  }
  if (Object.hasOwn(apps, table)) {
    if (!owner) return send({ message: 'A key is needed', code: '42501' }, 401);
    const fits = (row) =>
      row.owner === owner &&
      ['kind', 'id', 'file', 'part'].every((key) =>
        url.searchParams.getAll(key).every((rule) => {
          const [, how, value] = /^(eq|neq|like)\.(.*)$/.exec(rule);
          const own = String(row[key]);
          if (how === 'eq') return own === value;
          if (how === 'neq') return own !== value;
          return own.startsWith(value.replace(/[%*]$/, ''));
        }),
      );
    const rows = apps[table];
    if (request.method === 'POST') {
      const body = await readJson(request);
      const keys = table === 'os_items' ? ['kind', 'id'] : ['file', 'part'];
      const old = rows.find(
        (row) =>
          row.owner === owner && keys.every((key) => row[key] === body[key]),
      );
      if (old) Object.assign(old, body);
      else rows.push({ ...body, owner });
      return send(null, 201);
    }
    const found = rows.filter(fits);
    if (request.method === 'DELETE') {
      for (const row of found) rows.splice(rows.indexOf(row), 1);
      return send(null, 204);
    }
    if (request.headers.accept?.includes('pgrst.object'))
      return send(found[0] ?? null);
    const from = Number(url.searchParams.get('offset') ?? 0);
    const count = Number(url.searchParams.get('limit') ?? 1000);
    found.sort(
      (a, b) =>
        String(a.kind).localeCompare(String(b.kind)) ||
        String(b.id).localeCompare(String(a.id)),
    );
    return send(found.slice(from, from + count));
  }
  const match = /^\/rest\/v1\/(backtests|trades)$/.exec(url.pathname);
  if (!match) return send({ message: 'Unsupported fixture endpoint' }, 404);
  const rows = records[match[1]];
  const filters = ['id', 'user_id', 'timeframe'].filter((key) =>
    url.searchParams.has(key),
  );
  const selected = rows.filter((row) =>
    filters.every((key) => url.searchParams.get(key) === `eq.${row[key]}`),
  );
  if (request.method === 'GET') {
    const sorted = selected.toSorted((a, b) =>
      String(b.trade_date ?? b.backtest_date).localeCompare(
        String(a.trade_date ?? a.backtest_date),
      ),
    );
    return send(
      request.headers.accept?.includes('object+json')
        ? (sorted[0] ?? null)
        : sorted,
    );
  }
  if (request.method === 'DELETE') {
    selected.forEach((row) => rows.splice(rows.indexOf(row), 1));
    return send(null, 204);
  }
  const body = await readJson(request);
  if (request.method === 'PATCH')
    selected.forEach((row) => Object.assign(row, body));
  if (request.method === 'POST')
    rows.push({
      outcome: null,
      mae_pips: null,
      completed_at: null,
      created_at: new Date().toISOString(),
      ...body,
    });
  return send(null, 204);
}).listen(port, '127.0.0.1', () => {
  console.log('Loopback review backend listening on 127.0.0.1:' + port);
});
