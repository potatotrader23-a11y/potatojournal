// Loopback-only fixture for the real application's browser regression checks.
// No database connection, environment variables, credentials, or network writes.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

const user = {
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'review@example.test',
  app_metadata: { provider: 'email' },
  user_metadata: {},
  created_at: '2025-01-01T00:00:00Z',
};
const backtests = Array.from({ length: 24 }, (_, index) => {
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
const records = { backtests, trades };
const objects = new Map();
const accessToken = () => {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, role: user.role, exp: Math.floor(Date.now() / 1000) + 7200 })}.local-fixture`;
};

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1:3048');
  response.setHeader('Access-Control-Allow-Origin', 'http://localhost:3047');
  response.setHeader('Access-Control-Allow-Headers', '*');
  response.setHeader(
    'Access-Control-Allow-Methods',
    'GET, HEAD, POST, PATCH, DELETE, OPTIONS',
  );
  const send = (body, status = 200) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(body === null ? '' : JSON.stringify(body));
  };
  if (request.method === 'OPTIONS') return send(null, 204);
  if (url.pathname === '/__coast_fixture')
    return send({ fixture: 'potato-journal-coast' });
  if (url.pathname === '/auth/v1/token')
    return send({
      access_token: accessToken(),
      token_type: 'bearer',
      expires_in: 7200,
      refresh_token: 'local-fixture',
      user,
    });
  if (url.pathname === '/auth/v1/user') return send(user);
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
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const bytes = Buffer.concat(chunks);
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
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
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
}).listen(3048, '127.0.0.1', () => {
  console.log('Loopback review backend listening on 127.0.0.1:3048');
});
