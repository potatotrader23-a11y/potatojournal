import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  auditCoverage,
  DAY_MS,
  dailySource,
  latestCompletedMarketDate,
  parseDailyExport,
  utcDay,
  validateDailyCandles,
} from '../lib/gbpusd-daily.ts';

const start = '2021-10-01';
const folder = resolve(
  process.argv[2] ?? join(homedir(), 'Downloads', 'GBPUSD_ATR_Data'),
);
const datasetPath = join(folder, 'gbpusd_daily_ohlc.json');
const now = Date.now();
const expected = latestCompletedMarketDate(now);
let previous;
try {
  previous = JSON.parse(await readFile(datasetPath, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (previous) {
  if (
    previous.version !== 1 ||
    previous.from !== start ||
    Object.entries(dailySource).some(
      ([key, value]) => previous.source?.[key] !== value,
    ) ||
    !Array.isArray(previous.candles) ||
    !previous.candles.length
  ) {
    throw new Error(
      'Existing file uses an incompatible dataset. Choose a separate output directory.',
    );
  }
  validateDailyCandles(previous.candles);
}

const stored = new Map(
  previous?.candles.map((candle) => [candle.date, candle]) ?? [],
);
const latest = previous?.candles
  .map(({ date }) => date)
  .sort()
  .at(-1);
// Seven days of overlap pick up recent provider revisions without refetching history.
const from = latest
  ? Math.max(Date.parse(start) - DAY_MS, Date.parse(latest) - 7 * DAY_MS)
  : Date.parse(start) - DAY_MS;
const end = Date.parse(utcDay(now)) + DAY_MS;
const downloaded = new Set();
const weekendRows = new Set(previous?.weekendRows ?? []);
let requests = 0;
let incomplete = 0;
let revised = 0;
for (let cursor = from; cursor < end;) {
  const next = Math.min(cursor + 364 * DAY_MS, end);
  const url = new URL('https://candlreplay.com/api/export');
  url.search = new URLSearchParams({
    sym: 'GBPUSD',
    tf: '1D',
    from: String(cursor),
    to: String(next - 1000),
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (
    !response.ok ||
    !response.headers.get('content-type')?.includes('text/csv')
  ) {
    throw new Error(
      'The public daily CSV could not be retrieved (HTTP ' +
        response.status +
        '). Existing files were left intact.',
    );
  }
  const result = parseDailyExport(await response.text(), now);
  if (!result.candles.length && next - cursor > 14 * DAY_MS) {
    throw new Error(
      'The source returned an empty export for ' + utcDay(cursor) + '.',
    );
  }
  requests++;
  incomplete += result.incomplete;
  for (const opened of result.weekendRows) weekendRows.add(opened);
  for (const candle of result.candles) {
    const opened = Date.parse(candle.openedAt);
    if (opened < cursor || opened >= next || downloaded.has(candle.date)) {
      throw new Error(
        'The source returned a duplicate or out-of-range candle on ' +
          candle.date,
      );
    }
    downloaded.add(candle.date);
    if (candle.date < start) continue;
    const old = stored.get(candle.date);
    if (old && JSON.stringify(old) !== JSON.stringify(candle)) revised++;
    stored.set(candle.date, candle);
  }
  cursor = next;
  if (cursor < end) await new Promise((resume) => setTimeout(resume, 800));
}

const candles = [...stored.values()].sort((a, b) =>
  a.date.localeCompare(b.date),
);
validateDailyCandles(candles);
if (
  !candles.length ||
  candles.some(({ closedAt }) => Date.parse(closedAt) > now)
) {
  throw new Error(
    'Refusing to write an empty dataset or an incomplete candle.',
  );
}
const report = auditCoverage(candles, start, expected);
const dataset = {
  version: 1,
  source: dailySource,
  from: start,
  syncedAt: new Date(now).toISOString(),
  weekendRows: [...weekendRows].sort((a, b) => a.localeCompare(b)),
  candles,
};
const header =
  'instrument,timeframe,trading_date,opened_at_utc,closed_at_utc,open,high,low,close,volume,source';
const csv =
  [
    header,
    ...candles.map((c) =>
      [
        dailySource.instrument,
        dailySource.timeframe,
        c.date,
        c.openedAt,
        c.closedAt,
        c.open.toFixed(5),
        c.high.toFixed(5),
        c.low.toFixed(5),
        c.close.toFixed(5),
        c.volume ?? '',
        dailySource.provider,
      ].join(','),
    ),
  ].join('\n') + '\n';

const validation = [
  '# GBPUSD daily OHLC validation',
  '',
  '- Source: [Candl Replay free daily export](' +
    dailySource.url +
    '). Its [terms](https://candlreplay.com/terms/) describe public-source market data and prohibit overloading the site. Downloaded for personal research and stored locally.',
  '- Instrument: GBPUSD. Timeframe: D1. Prices are the source export as published; venue, bid/ask side and volume are unspecified in that export.',
  '- Boundary: open and close at 17:00 America/New_York. UTC timestamps switch between 21:00 and 22:00 with New York DST. Trading date is the New York closing date.',
  '- Data updated at ' +
    dataset.syncedAt +
    '. Latest elapsed weekday close: ' +
    expected +
    '.',
  '- ' +
    candles.length +
    ' completed candles from ' +
    candles[0].date +
    ' through ' +
    candles.at(-1).date +
    '. October 2021 onward provides warm-up before the January 2023 research period.',
  '- ' +
    requests +
    ' public CSV requests this run. ' +
    incomplete +
    ' incomplete rows excluded. ' +
    revised +
    ' previously saved rows revised by the provider. Zero duplicate dates or invalid completed OHLC rows passed validation.',
  '',
  '## Coverage',
  '',
  '| Year | Completed candles |',
  '|---|---:|',
  ...Object.entries(report.years).map(
    ([year, count]) => '| ' + year + ' | ' + count + ' |',
  ),
  '',
  '- Weekend closing dates excluded: ' +
    report.weekends.length +
    '. Sunday evening openings belong to Monday.',
  '- Source rows opening at the Friday close and falling on a Saturday trading label were excluded: ' +
    (dataset.weekendRows.join(', ') || 'none') +
    '. These are outside the selected five-day trading calendar.',
  '- Missing Christmas/New Year dates, treated as holiday candidates: ' +
    (report.holidayGaps.join(', ') || 'none') +
    '. This is a source-gap classification, not a claim that the whole OTC FX market was closed.',
  '- Other missing weekdays: ' +
    (report.missing.join(', ') || 'none') +
    '. Missing candles are not synthesized.',
  '',
  '## Provider checks',
  '',
  '- [Dukascopy Historical Data Export](https://www.dukascopy.com/swiss/english/marketwatch/historical/) and [dukascopy-node](https://github.com/Leo4815162342/dukascopy-node) were evaluated. The legacy endpoint was unreliable in this environment. The native D1 samples used UTC-midnight boundaries and included short Sunday bars. The raw API challenged the direct scripted client. No Dukascopy data was used in these exports.',
  '- [HistData FAQ](https://www.histdata.com/f-a-q/) documents tick and M1 data with a fixed EST timestamp convention. No tick or minute data was needed for this dataset.',
  '- The selected files come from one provider and one candle convention. Spot FX is decentralized; other feeds can differ. The export provides no volume or independent provenance for every candle.',
  '',
].join('\n');

await mkdir(folder, { recursive: true });
for (const [path, text] of [
  [datasetPath, JSON.stringify(dataset) + '\n'],
  [join(folder, 'gbpusd_daily_ohlc.csv'), csv],
  [join(folder, 'data_validation_report.md'), validation],
]) {
  const temporary = path + '.' + randomUUID() + '.tmp';
  await writeFile(temporary, text, 'utf8');
  await rename(temporary, path);
}
console.log(
  JSON.stringify({
    folder,
    requests,
    incomplete,
    revised,
    first: candles[0].date,
    last: candles.at(-1).date,
    count: candles.length,
    years: report.years,
    holidayGaps: report.holidayGaps,
    missing: report.missing,
    weekendRows: dataset.weekendRows.length,
  }),
);
