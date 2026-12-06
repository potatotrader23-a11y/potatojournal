import { readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import {
  atrVersion,
  calculateDailyAtr,
  regimeOf,
} from '../lib/atr-research.ts';
import { validateDailyCandles } from '../lib/gbpusd-daily.ts';

const folder = resolve(
  process.argv[2] ?? join(homedir(), 'Downloads', 'GBPUSD_ATR_Data'),
);
const dataset = JSON.parse(
  await readFile(join(folder, 'gbpusd_daily_ohlc.json'), 'utf8'),
);
validateDailyCandles(dataset.candles);
const now = new Date();
if (dataset.candles.some(({ closedAt }) => Date.parse(closedAt) > +now)) {
  throw new Error('The dataset contains candles that have not completed.');
}
const all = calculateDailyAtr(dataset.candles);
const rows = all.filter((candle) => candle.date >= '2023-01-01');
if (!rows.length || rows[0].percentile[252] === null) {
  throw new Error(
    'The initial research date lacks a complete ATR percentile warm-up.',
  );
}
const metadata = {
  source: dataset.source,
  syncedAt: dataset.syncedAt,
  calculatedAt: now.toISOString(),
  version: atrVersion,
};
const header =
  'trading_date,closed_at_utc,true_range,atr_14,atr_pips,atr_change_percent,atr_sma20_pips,percentile_60,percentile_120,percentile_252,regime_252,calculated_at_utc,source';
const csv =
  [
    header,
    ...rows.map((row) =>
      [
        row.date,
        row.closedAt,
        row.trueRange,
        row.atr,
        row.pips,
        row.change,
        row.movingAverage,
        row.percentile[60],
        row.percentile[120],
        row.percentile[252],
        regimeOf(row.percentile[252]),
        metadata.calculatedAt,
        dataset.source.provider,
      ].join(','),
    ),
  ].join('\n') + '\n';
for (const [name, content] of [
  ['gbpusd_daily_atr.csv', csv],
  [
    'gbpusd_daily_atr.json',
    JSON.stringify({ ...metadata, records: rows }) + '\n',
  ],
]) {
  const path = join(folder, name);
  const temporary = path + '.' + randomUUID() + '.tmp';
  await writeFile(temporary, content);
  await rename(temporary, path);
}
console.log(
  JSON.stringify({
    first: rows[0].date,
    last: rows.at(-1).date,
    rows: rows.length,
    latestAtrPips: rows.at(-1).pips,
  }),
);
