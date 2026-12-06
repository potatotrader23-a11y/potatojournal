import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import {
  DAY_MS,
  parseDailyDataset,
  parseDailyExport,
  utcDay,
} from '@/lib/gbpusd-daily';

const privateHeaders = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  if (!hasSupabaseEnvironment())
    return Response.json(
      { error: 'Journal authentication is unavailable.' },
      { status: 503 },
    );
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return Response.json(
      { error: 'Sign in to access volatility research.' },
      { status: 401 },
    );

  const after = new URL(request.url).searchParams.get('after');
  try {
    if (after !== null) {
      const now = Date.now();
      const from = Date.parse(after);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(after) ||
        !Number.isFinite(from) ||
        utcDay(from) !== after ||
        from > now ||
        now - from > 90 * DAY_MS
      ) {
        return Response.json(
          {
            error:
              'For more than 90 days of missing data, run the desktop sync and import the updated file.',
          },
          { status: 400 },
        );
      }
      const url = new URL('https://candlreplay.com/api/export');
      url.search = new URLSearchParams({
        sym: 'GBPUSD',
        tf: '1D',
        from: String(from - 7 * DAY_MS),
        to: String(Date.parse(utcDay(now)) + DAY_MS - 1000),
      }).toString();
      const upstream = await fetch(url, {
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      if (
        !upstream.ok ||
        !upstream.headers.get('content-type')?.includes('text/csv')
      ) {
        return Response.json(
          {
            error:
              'The source is temporarily unavailable. The saved dataset is intact.',
          },
          { status: 502 },
        );
      }
      return Response.json(
        {
          ...parseDailyExport(await upstream.text(), now),
          syncedAt: new Date(now).toISOString(),
        },
        { headers: privateHeaders },
      );
    }
    const content = await readFile(
      join(homedir(), 'Downloads', 'GBPUSD_ATR_Data', 'gbpusd_daily_ohlc.json'),
      'utf8',
    );
    return Response.json(parseDailyDataset(JSON.parse(content)), {
      headers: privateHeaders,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return Response.json({ code: 'atr_file_missing' }, { status: 404 });
    }
    return Response.json(
      { error: 'The daily price data could not be validated.' },
      { status: 502 },
    );
  }
}
