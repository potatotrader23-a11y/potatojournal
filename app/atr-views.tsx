'use client';

import { useState } from 'react';
import {
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { inDateRange, type DateRange } from '@/lib/journal-analytics';
import { indexByDate } from '@/lib/research';
import {
  regimeOf,
  regimes,
  type AtrRecord,
  type AtrTrade,
  type Lookback,
} from '@/lib/atr-research';
import {
  correlation,
  distribution,
  expectancyInterval,
  historicalVolatility,
  losingRuns,
  volatilityDrawdowns,
  volatilityMetrics,
} from '@/lib/volatility-analysis';
import {
  eventFamily,
  newsCalendar,
  newsFamilies,
  sessionBucket,
  sessionLabels,
  type NewsEvent,
} from '@/lib/news-research';
import { cell, Field, inputClass, Panel } from './news-ui';

export const fmt = (number: number | null | undefined, digits = 1) =>
  number == null ? '—' : number === Infinity ? '∞' : number.toFixed(digits);
export const pct = (number: number | null) =>
  number === null ? '—' : fmt(number * 100) + '%';
export const chartPrimary = 'var(--primary)';
const chartGrid = 'var(--border)';
const muted = 'var(--muted-foreground)';
const good = '#16a56d';
const bad = '#e26b7a';
const tooltipStyle = {
  background: 'var(--card)',
  borderColor: 'var(--border)',
  color: 'var(--foreground)',
};

export function reliability(count: number) {
  return count === 0
    ? 'No trades'
    : count < 10
      ? 'Very limited sample'
      : count < 30
        ? 'Limited sample'
        : count < 50
          ? 'Preliminary evidence'
          : 'Larger sample';
}

type Row = { label: string; trades: readonly AtrTrade[] };

export function Breakdown({
  rows,
  all,
  charts = false,
}: {
  rows: Row[];
  all: readonly AtrTrade[];
  charts?: boolean;
}) {
  const [sort, setSort] = useState('label');
  const [metric, setMetric] = useState('expectancy');
  const total = volatilityMetrics(all);
  const entries = rows.map(({ label, trades }) => ({
    label,
    ...volatilityMetrics(trades),
  }));
  const sorted =
    sort === 'label'
      ? entries
      : entries.toSorted(
          (a, b) =>
            (Number(b[sort as 'net' | 'expectancy' | 'count']) || 0) -
            (Number(a[sort as 'net' | 'expectancy' | 'count']) || 0),
        );
  const values = entries.map((row) => ({
    label: row.label + ' (' + row.count + ')',
    count: row.count,
    net: row.net,
    expectancy: row.expectancy,
    winRate: row.winRate === null ? null : 100 * row.winRate,
    profitFactor: row.profitFactor === Infinity ? null : row.profitFactor,
  }));
  const headings = [
    'ATR group',
    'Trades',
    'Wins',
    'Losses',
    'BE',
    'Win rate',
    'Gross +R',
    'Gross −R',
    'Net R',
    'Avg win R',
    'Avg loss R',
    'Expectancy',
    'Profit factor',
    'Max DD R',
    'Loss streak',
    'Win streak',
    '% trades',
    '% total net R',
    'Avg ATR',
    'Median ATR',
  ];
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-4">
        <Field label="Sort table">
          <select
            className={inputClass}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="label">Category</option>
            <option value="count">Sample size</option>
            <option value="net">Net R</option>
            <option value="expectancy">Expectancy</option>
          </select>
        </Field>
        {charts && (
          <Field label="Chart metric">
            <select
              className={inputClass}
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
            >
              <option value="expectancy">Expectancy</option>
              <option value="net">Net R</option>
              <option value="winRate">Win rate</option>
              <option value="profitFactor">Profit factor</option>
              <option value="count">Trade frequency</option>
            </select>
          </Field>
        )}
      </div>
      {charts && (
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={values}>
              <CartesianGrid vertical={false} stroke={chartGrid} />
              <XAxis dataKey="label" tick={{ fill: muted, fontSize: 10 }} />
              <YAxis tick={{ fill: muted, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar
                dataKey={metric}
                fill={chartPrimary}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              {headings.map((heading) => (
                <th scope="col" key={heading} className={cell}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr key={row.label} className="border-t border-border">
                <th scope="row" className={cell}>
                  {row.label}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {reliability(row.count)}
                  </span>
                </th>
                {[
                  row.count,
                  row.wins,
                  row.losses,
                  row.breakevens,
                  pct(row.winRate),
                  fmt(row.grossProfit),
                  fmt(row.grossLoss),
                  fmt(row.net),
                  fmt(row.averageWin, 2),
                  fmt(row.averageLoss, 2),
                  fmt(row.expectancy, 2),
                  fmt(row.profitFactor, 2),
                  fmt(row.maxDrawdown),
                  row.longestLosingStreak,
                  row.longestWinningStreak,
                  pct(total.count ? row.count / total.count : null),
                  pct(total.net ? row.net / total.net : null),
                  fmt(row.atr.avg),
                  fmt(row.atr.median),
                ].map((value, i) => (
                  <td key={i} className={cell}>
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Outcomes({ rows }: { rows: AtrTrade[] }) {
  const winners = rows.filter((row) => row.resultR > 0 && row.pips !== null);
  const losses = rows.filter((row) => row.resultR < 0 && row.pips !== null);
  const interval = expectancyInterval(rows);
  const groups = [
    ['Winning trades', winners],
    ['Losing trades', losses],
  ] as const;
  const prices = distribution(rows.map((row) => row.pips));
  const domain = Math.max(1, (prices.max ?? 1) - (prices.min ?? 0));
  const asPercent = (value: number) =>
    (100 * (value - (prices.min ?? 0))) / domain;
  const start = Math.floor((prices.min ?? 0) / 10) * 10;
  const binWidth = Math.max(10, Math.ceil(domain / 120) * 10);
  const histogram = Array.from(
    { length: Math.floor(((prices.max ?? start) - start) / binWidth) + 1 },
    (_, i) => {
      const lo = start + i * binWidth;
      const inside = (row: AtrTrade) =>
        row.pips !== null && row.pips >= lo && row.pips < lo + binWidth;
      return {
        range: lo + '–<' + (lo + binWidth),
        Wins: winners.filter(inside).length,
        Losses: losses.filter(inside).length,
      };
    },
  );
  return (
    <Panel
      title="Winner and loser volatility"
      note="ATR is measured before the trade. These descriptive associations cannot establish causation."
    >
      {groups.map(([name, group]) => {
        const d = distribution(group.map((row) => row.pips));
        return (
          <div key={name} className="mb-4">
            <p className="text-sm">
              <strong>{name}</strong> · {d.count} · Mean {fmt(d.avg)} pips ·
              Median {fmt(d.median)} · SD {fmt(d.sd)} · IQR{' '}
              {d.upper !== null && d.lower !== null
                ? fmt(d.upper - d.lower)
                : '—'}
            </p>
            {d.min !== null &&
              d.max !== null &&
              d.lower !== null &&
              d.upper !== null &&
              d.median !== null && (
                <div
                  className="relative mt-2 h-7 rounded bg-muted/30"
                  aria-label={name + ' box plot on a common ATR scale'}
                >
                  <span
                    className="absolute top-3 h-0.5 bg-muted-foreground"
                    style={{
                      left: asPercent(d.min) + '%',
                      width: asPercent(d.max) - asPercent(d.min) + '%',
                    }}
                  />
                  <span
                    className="absolute top-1 h-5 rounded-sm border border-primary bg-primary/20"
                    style={{
                      left: asPercent(d.lower) + '%',
                      width: asPercent(d.upper) - asPercent(d.lower) + '%',
                    }}
                  />
                  <span
                    className="absolute top-0 h-7 w-0.5 bg-primary"
                    style={{ left: asPercent(d.median) + '%' }}
                  />
                </div>
              )}
          </div>
        );
      })}
      <p className="mb-3 text-sm text-muted-foreground">
        ATR vs win correlation{' '}
        {fmt(
          correlation(rows, (row) => Number(row.resultR > 0)),
          2,
        )}{' '}
        · ATR vs R correlation{' '}
        {fmt(
          correlation(rows, (row) => row.resultR),
          2,
        )}{' '}
        · 95% date-clustered expectancy interval{' '}
        {interval
          ? fmt(interval[0], 2) + ' to ' + fmt(interval[1], 2) + 'R'
          : 'Unavailable'}
      </p>
      {!!(winners.length || losses.length) && (
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={histogram}>
                <CartesianGrid stroke={chartGrid} vertical={false} />
                <XAxis
                  dataKey="range"
                  name="ATR bin (pips)"
                  tick={{ fontSize: 10, fill: muted }}
                />
                <YAxis
                  allowDecimals={false}
                  name="Trades"
                  tick={{ fontSize: 10, fill: muted }}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="Wins" fill={good} isAnimationActive={false} />
                <Bar dataKey="Losses" fill={bad} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ScatterChart>
                <CartesianGrid stroke={chartGrid} />
                <XAxis
                  type="number"
                  dataKey="pips"
                  name="Pre-trade ATR"
                  unit=" pips"
                  domain={['dataMin', 'dataMax']}
                />
                <YAxis
                  type="number"
                  dataKey="resultR"
                  name="Outcome"
                  unit="R"
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Scatter
                  name="Wins"
                  data={winners}
                  fill={good}
                  isAnimationActive={false}
                />
                <Scatter
                  name="Losses"
                  data={losses}
                  fill={bad}
                  isAnimationActive={false}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </Panel>
  );
}

export function Historical({
  records,
  trades,
  news,
  lookback,
}: {
  records: AtrRecord[];
  trades: AtrTrade[];
  news: NewsEvent[];
  lookback: Lookback;
}) {
  const [month, setMonth] = useState('');
  const [shade, setShade] = useState(true);
  const [showNews, setShowNews] = useState(false);
  const groupedTrades = indexByDate(trades, (trade) => trade.date);
  const dayFor = newsCalendar(news);
  const points = historicalVolatility(
    records,
    groupedTrades,
    lookback,
    (date) => showNews && dayFor(date).events.length > 0,
  );
  const bands: { start: string; end: string; regime: string | null }[] = [];
  if (shade)
    for (const point of points) {
      const last = bands.at(-1);
      if (last && last.regime === point.regime) last.end = point.date;
      else
        bands.push({
          start: point.date,
          end: point.date,
          regime: point.regime,
        });
    }
  const months = indexByDate(records, (record) => record.date.slice(0, 7));
  const monthly = [...months].map(([key, bars]) => ({
    key,
    market: distribution(bars.map((bar) => bar.pips)),
    result: volatilityMetrics(
      trades.filter((trade) => trade.date.startsWith(key)),
    ),
    dominant: [...regimes].sort(
      (a, b) =>
        bars.filter((bar) => regimeOf(bar.percentile[lookback]) === b).length -
        bars.filter((bar) => regimeOf(bar.percentile[lookback]) === a).length,
    )[0],
  }));
  const maxAtr = Math.max(1, ...monthly.map((row) => row.market.avg ?? 0));
  const maxAbsR = Math.max(
    1,
    ...monthly.map((row) => Math.abs(row.result.net)),
  );
  const chart = (volatility: boolean) => (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={points} syncId="atr-history">
          <CartesianGrid stroke={chartGrid} vertical={false} />
          <XAxis
            dataKey="date"
            minTickGap={35}
            tick={{ fill: muted, fontSize: 10 }}
          />
          <YAxis
            domain={['auto', 'auto']}
            allowDataOverflow={false}
            tick={{ fill: muted, fontSize: 11 }}
          />
          <Tooltip contentStyle={tooltipStyle} />
          {volatility ? (
            <>
              {bands.map(
                (band) =>
                  band.regime &&
                  band.start !== band.end && (
                    <ReferenceArea
                      key={band.start}
                      x1={band.start}
                      x2={band.end}
                      fill={
                        band.regime === 'Extreme'
                          ? bad
                          : band.regime === 'Very Low'
                            ? muted
                            : chartPrimary
                      }
                      fillOpacity={0.08}
                      strokeOpacity={0}
                    />
                  ),
              )}
              <Line
                dataKey="atr"
                name="Daily ATR (pips)"
                stroke={chartPrimary}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                dataKey="average"
                name="ATR 20-day average"
                stroke={muted}
                dot={false}
                isAnimationActive={false}
              />
              <Scatter
                dataKey="win"
                name="Win · pre-trade ATR"
                fill={good}
                isAnimationActive={false}
              />
              <Scatter
                dataKey="loss"
                name="Loss · pre-trade ATR"
                fill={bad}
                isAnimationActive={false}
              />
              <Scatter
                dataKey="flat"
                name="Breakeven · pre-trade ATR"
                fill={muted}
                isAnimationActive={false}
              />
              {showNews && (
                <Scatter
                  dataKey="news"
                  name="Recorded news"
                  fill="#b184eb"
                  isAnimationActive={false}
                />
              )}
            </>
          ) : (
            <>
              <Line
                dataKey="equity"
                name="Cumulative R"
                stroke={chartPrimary}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                dataKey="drawdown"
                name="Drawdown R"
                stroke={bad}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                dataKey="expectancy"
                name="Rolling expectancy (20 trades)"
                stroke={good}
                dot={false}
                isAnimationActive={false}
              />
            </>
          )}
          <Brush dataKey="date" height={25} stroke={muted} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
  return (
    <div className="space-y-5">
      <Panel
        title="Daily volatility and strategy equity"
        note="ATR line is retrospective. Trade markers use pre-trade ATR. Drag either brush to zoom."
      >
        <div className="mb-3 flex flex-wrap gap-4 text-sm">
          <label>
            <input
              type="checkbox"
              checked={shade}
              onChange={(e) => setShade(e.target.checked)}
            />{' '}
            Regime shading
          </label>
          <label>
            <input
              type="checkbox"
              disabled={!news.length}
              checked={showNews}
              onChange={(e) => setShowNews(e.target.checked)}
            />{' '}
            News markers
          </label>
        </div>
        {points.length ? (
          <>
            {chart(true)}
            {chart(false)}
          </>
        ) : (
          <p>No daily candles in this date range.</p>
        )}
      </Panel>
      <Panel
        title="Monthly volatility and returns"
        note="Market ATR uses all observed sessions. Trade ATR uses only matched strategy entries. Select a month to inspect its trades."
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                {[
                  'Month',
                  'Market avg',
                  'Market median',
                  'Min',
                  'Max',
                  'Trade avg ATR',
                  'Trades',
                  'Win rate',
                  'Net R',
                  'Expectancy',
                  'Profit factor',
                  'Max DD',
                  'Dominant regime',
                ].map((x) => (
                  <th scope="col" key={x} className={cell}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {monthly.toReversed().map(({ key, market, result, dominant }) => (
                <tr key={key} className="border-t">
                  <th className={cell} scope="row">
                    <button
                      className="text-primary underline"
                      onClick={() => setMonth(key)}
                    >
                      {key}
                    </button>
                  </th>
                  {[
                    fmt(market.avg),
                    fmt(market.median),
                    fmt(market.min),
                    fmt(market.max),
                    fmt(result.atr.avg),
                    result.count,
                    pct(result.winRate),
                    fmt(result.net),
                    fmt(result.expectancy, 2),
                    fmt(result.profitFactor, 2),
                    fmt(result.maxDrawdown),
                    dominant,
                  ].map((v, i) => {
                    const value =
                      i === 0
                        ? (market.avg ?? 0) / maxAtr
                        : i === 6
                          ? (result.winRate ?? 0)
                          : i === 7
                            ? Math.abs(result.net) / maxAbsR
                            : 0;
                    const color =
                      i === 7 ? (result.net > 0 ? good : bad) : chartPrimary;
                    return (
                      <td
                        key={i}
                        className={cell}
                        style={
                          value > 0
                            ? {
                                backgroundColor:
                                  'color-mix(in oklab, ' +
                                  color +
                                  ' ' +
                                  Math.round(6 + 22 * value) +
                                  '%, transparent)',
                              }
                            : undefined
                        }
                      >
                        {v}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {month && (
          <ul className="mt-4 text-sm">
            {(groupedTrades.size
              ? trades.filter((trade) => trade.date.startsWith(month))
              : []
            ).map((trade) => (
              <li key={trade.id}>
                {trade.date} · {trade.timeframe} · {fmt(trade.resultR)}R ·{' '}
                {fmt(trade.pips)} pips
              </li>
            ))}
          </ul>
        )}
        {!!monthly.length && (
          <div className="mt-5 h-52">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ScatterChart>
                <CartesianGrid stroke={chartGrid} />
                <XAxis
                  type="number"
                  dataKey="atr"
                  name="Market ATR"
                  unit=" pips"
                />
                <YAxis type="number" dataKey="net" name="Net R" />
                <Tooltip contentStyle={tooltipStyle} />
                <Scatter
                  data={monthly
                    .filter((row) => row.market.avg !== null)
                    .map((row) => ({
                      month: row.key,
                      atr: row.market.avg,
                      net: row.result.net,
                    }))}
                  fill={chartPrimary}
                  isAnimationActive={false}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
        <h3 className="mt-4 font-semibold">Year-over-year volatility</h3>
        <ul className="text-sm">
          {[...indexByDate(records, (record) => record.date.slice(0, 4))].map(
            ([year, bars]) => (
              <li key={year}>
                {year} · {fmt(distribution(bars.map((bar) => bar.pips)).avg)}{' '}
                pips average · {bars.length} candles
              </li>
            ),
          )}
        </ul>
      </Panel>
    </div>
  );
}

export function DrawdownResearch({ trades }: { trades: AtrTrade[] }) {
  const [first, setFirst] = useState<DateRange>({ from: '', to: '' });
  const [second, setSecond] = useState<DateRange>({ from: '', to: '' });
  const episodes = volatilityDrawdowns(trades);
  const runs = losingRuns(trades);
  const span = (start: string, end: string) =>
    Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  const dominant = (rows: AtrTrade[]) => {
    const counts = indexByDate(
      rows.filter((row) => row.regime),
      (row) => row.regime ?? '',
    );
    return (
      [...counts].sort((a, b) => b[1].length - a[1].length)[0]?.[0] ?? 'Unknown'
    );
  };
  const periods = (['profitable', 'unprofitable'] as const).map((label) => ({
    label,
    trades: [...indexByDate(trades, (row) => row.date.slice(0, 7)).values()]
      .filter((month) =>
        label === 'profitable'
          ? volatilityMetrics(month).net > 0
          : volatilityMetrics(month).net < 0,
      )
      .flat(),
  }));
  return (
    <div className="space-y-5">
      <Panel
        title="Drawdown and recovery"
        note="ATR averages are from sampled trades. Drawdown starts with the first trade below the prior equity peak."
      >
        {!episodes.length && <p>No drawdown in this sample.</p>}
        {episodes.map((episode, i) => (
          <details
            key={i}
            className="mb-2 rounded border border-border p-3 text-sm"
          >
            <summary className="cursor-pointer font-medium">
              {episode.start} → {episode.trough} · {fmt(episode.depth)}R deep ·{' '}
              {episode.decline.length} trades
            </summary>
            <p className="my-2">
              Decline {span(episode.start, episode.trough)} days · Recovery{' '}
              {episode.recovered
                ? span(episode.trough, episode.recovered) +
                  ' days · ' +
                  episode.recovered
                : 'Open at end of sample'}{' '}
              · Dominant regime {dominant(episode.decline)}
            </p>
            <p>
              Average pre-trade ATR before{' '}
              {fmt(distribution(episode.before.map((row) => row.pips)).avg)}{' '}
              pips · During{' '}
              {fmt(distribution(episode.decline.map((row) => row.pips)).avg)} ·
              Recovery{' '}
              {fmt(distribution(episode.recovery.map((row) => row.pips)).avg)}
            </p>
            <p className="mt-2 text-muted-foreground">
              Regime sequence{' '}
              {episode.decline
                .map((row, n) =>
                  n && episode.decline[n - 1].regime === row.regime
                    ? null
                    : (row.regime ?? 'Unknown'),
                )
                .filter(Boolean)
                .join(' → ')}
            </p>
          </details>
        ))}
      </Panel>
      <Panel title="Consecutive losing trades">
        {!runs.length && (
          <p>No streaks of two or more losses in this sample.</p>
        )}
        {runs.map((run) => {
          const a = distribution(run.map((row) => row.pips));
          return (
            <p
              key={run[0].id}
              className="mb-2 rounded border border-border p-3 text-sm"
            >
              <strong>
                {run.length} losses · {run[0].date} to {run.at(-1)?.date} ·{' '}
                {fmt(volatilityMetrics(run).net)}R
              </strong>
              <br />
              ATR avg {fmt(a.avg)} · median {fmt(a.median)} · min {fmt(a.min)} ·
              max {fmt(a.max)} pips ·{' '}
              {regimes
                .map(
                  (regime) =>
                    regime +
                    ' ' +
                    run.filter((row) => row.regime === regime).length,
                )
                .join(' / ')}
            </p>
          );
        })}
      </Panel>
      <Panel title="Compare periods">
        <div className="mb-3 grid gap-3 sm:grid-cols-4">
          {[
            { name: 'A', dates: first, set: setFirst },
            { name: 'B', dates: second, set: setSecond },
          ].flatMap(({ name, dates, set }) =>
            (['from', 'to'] as const).map((key) => (
              <Field label={'Period ' + name + ' ' + key} key={name + key}>
                <input
                  className={inputClass}
                  type="date"
                  value={dates[key]}
                  onChange={(e) => set({ ...dates, [key]: e.target.value })}
                />
              </Field>
            )),
          )}
        </div>
        <Breakdown
          all={trades}
          rows={[
            ...periods.map(({ label, trades }) => ({
              label: label + ' months',
              trades,
            })),
            ...[first, second].flatMap((range, i) =>
              range.from && range.to
                ? [
                    {
                      label: 'Period ' + (i ? 'B' : 'A'),
                      trades: trades.filter((row) =>
                        inDateRange(row.date, range),
                      ),
                    },
                  ]
                : [],
            ),
          ]}
        />
      </Panel>
    </div>
  );
}

export function NewsVolatility({
  trades,
  events,
}: {
  trades: AtrTrade[];
  events: NewsEvent[];
}) {
  const [regime, setRegime] = useState('');
  const [includeSnapshot, setIncludeSnapshot] = useState(false);
  const dayFor = newsCalendar(events);
  if (!events.length)
    return (
      <Panel title="News & Volatility">
        <p>Import the full economic calendar in News Intelligence first.</p>
      </Panel>
    );
  const matched = trades
    .filter((trade) => !regime || regime === trade.regime)
    .map((trade) => ({ trade, context: dayFor(trade.date) }));
  const group = (
    predicate: (item: (typeof matched)[number]['context']) => boolean,
  ) =>
    matched
      .filter(({ context }) => predicate(context))
      .map(({ trade }) => trade);
  return (
    <Panel
      title="News & Volatility"
      note="Retrospective Manila-date cohorts. Published results and after-session releases are never treated as known at trade entry. Coverage gaps remain a separate cohort."
    >
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <Field label="Regime">
          <select
            className={inputClass}
            value={regime}
            onChange={(e) => setRegime(e.target.value)}
          >
            <option value="">All regimes</option>
            {regimes.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </Field>
        <label className="text-sm">
          <input
            type="checkbox"
            checked={includeSnapshot}
            onChange={(e) => setIncludeSnapshot(e.target.checked)}
          />{' '}
          Include unverified snapshot times in timing groups
        </label>
      </div>
      <Breakdown
        all={trades}
        rows={[
          { label: 'Recorded news', trades: group((x) => !!x.events.length) },
          {
            label: 'Confirmed non-news',
            trades: group(
              (x) => !x.events.length && x.coverageStatus === 'verified',
            ),
          },
          {
            label: 'Uncertain coverage',
            trades: group(
              (x) => !x.events.length && x.coverageStatus !== 'verified',
            ),
          },
          ...(['GBP', 'USD'] as const).map((c) => ({
            label: c + ' news',
            trades: group((x) =>
              x.events.some((event) => event.currency === c),
            ),
          })),
          ...Object.entries(newsFamilies).map(([family, label]) => ({
            label,
            trades: group((x) =>
              x.events.some((event) => eventFamily(event) === family),
            ),
          })),
          ...(['before', 'during', 'after', 'unknown'] as const).map(
            (bucket) => ({
              label: sessionLabels[bucket],
              trades: group((x) =>
                x.events.some(
                  (event) => sessionBucket(event, !includeSnapshot) === bucket,
                ),
              ),
            }),
          ),
        ]}
      />
    </Panel>
  );
}
