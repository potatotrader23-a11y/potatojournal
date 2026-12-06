'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { allDates, inDateRange, type DateRange } from '@/lib/journal-analytics';
import {
  auditCoverage,
  DAY_MS,
  latestCompletedMarketDate,
  parseDailyDataset,
  utcDay,
  type DailyDataset,
} from '@/lib/gbpusd-daily';
import {
  atrVersion,
  calculateDailyAtr,
  defaultAtrBounds,
  enrichAtrTrades,
  lookbacks,
  rangeLabel,
  regimeOf,
  regimes,
  type AtrRecord,
  type AtrTrade,
  type Lookback,
} from '@/lib/atr-research';
import {
  researchTrades,
  type ResearchStrategy,
  type ResearchTrade,
} from '@/lib/research';
import { validateNews } from '@/lib/news-validation';
import { type NewsEvent } from '@/lib/news-research';
import {
  distribution,
  volatilityBuckets,
  volatilityMetrics,
} from '@/lib/volatility-analysis';
import { Field, inputClass, Panel, strategyLabels } from './news-ui';
import {
  Breakdown,
  chartPrimary,
  DrawdownResearch,
  fmt,
  Historical,
  NewsVolatility,
  Outcomes,
  pct,
  reliability,
} from './atr-views';
import { AtrSimulator } from './atr-simulator';
import {
  downloadResearch,
  importDaily,
  loadDaily,
  saveDaily,
} from './atr-data';

const tabs = [
  'Overview',
  'ATR Performance',
  'Volatility Regimes',
  'Historical Analysis',
  'Drawdown Research',
  'ATR Simulator',
  'News & Volatility',
  'Data Management',
] as const;
type Backtests = Parameters<typeof researchTrades>[0];

function useDataset() {
  const [dataset, setDataset] = useState<DailyDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void loadDaily(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setDataset(value);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted)
          setError(
            failure instanceof Error
              ? failure.message
              : 'The ATR data could not load.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt]);
  function retry() {
    setLoading(true);
    setError('');
    setAttempt((n) => n + 1);
  }
  return { dataset, setDataset, loading, error, retry };
}

function useNews(enabled: boolean) {
  const [events, setEvents] = useState<NewsEvent[]>([]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    async function load() {
      try {
        const stored = localStorage.getItem('potato-journal:gbpusd-news:v1');
        if (stored) {
          const result: unknown = JSON.parse(stored);
          validateNews(result);
          setEvents(result);
          return;
        }
      } catch {
        // Try the authenticated server copy when browser storage is unavailable.
      }
      try {
        const response = await fetch('/api/research/news', {
          signal: controller.signal,
        });
        if (response.ok && !controller.signal.aborted) {
          const result: unknown = (await response.json()).events;
          validateNews(result);
          if (!controller.signal.aborted) setEvents(result);
        }
      } catch {
        // The page exposes an empty state for an unavailable optional calendar.
      }
    }
    void load();
    return () => controller.abort();
  }, [enabled]);
  return events;
}

function MarketContext({
  dataset,
  records,
  trades,
  lookback,
  compact = false,
}: {
  dataset: DailyDataset;
  records: AtrRecord[];
  trades: AtrTrade[];
  lookback: Lookback;
  compact?: boolean;
}) {
  const [asOf] = useState(Date.now);
  const latest = records.at(-1);
  const rank = latest?.percentile[lookback] ?? null;
  const regime = regimeOf(rank);
  const days = (offset: number) => {
    const prior = records.at(-1 - offset)?.pips;
    return latest?.pips != null && prior ? latest.pips / prior - 1 : null;
  };
  const sample = volatilityMetrics(
    trades.filter((trade) => regime && trade.regime === regime),
  );
  const fresh =
    latest?.date ===
    latestCompletedMarketDate(Math.max(asOf, Date.parse(dataset.syncedAt)));
  const values = [
    ['Daily ATR', fmt(latest?.pips) + ' pips'],
    ['Volatility', regime ?? 'Insufficient history'],
    ['Percentile', rank === null ? '—' : fmt(rank, 0) + '%'],
    ['Similar-regime expectancy', fmt(sample.expectancy, 2) + 'R'],
    ['Similar-regime win rate', pct(sample.winRate)],
    ['Profit factor', fmt(sample.profitFactor, 2)],
    ['Historical sample', sample.count + ' · ' + reliability(sample.count)],
    ...(compact
      ? []
      : [
          ['5-session ATR change', pct(days(5))],
          ['20-session ATR change', pct(days(20))],
        ]),
  ];
  return (
    <Panel
      title="GBPUSD volatility context"
      note={
        (fresh ? 'Up to date' : 'Data may be stale') +
        ' · Latest close ' +
        (latest?.date ?? '—') +
        ' · Synced ' +
        dataset.syncedAt.slice(0, 10)
      }
    >
      <dl className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {values.map(([label, value]) => (
          <div key={label} className="rounded border border-border p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

export function AtrContext({ backtests }: { backtests: Backtests }) {
  const { dataset } = useDataset();
  const records = useMemo(
    () => (dataset ? calculateDailyAtr(dataset.candles) : []),
    [dataset],
  );
  const trades = useMemo(
    () =>
      dataset
        ? enrichAtrTrades(
            researchTrades(backtests, allDates),
            dataset,
            records,
            252,
          )
        : [],
    [backtests, dataset, records],
  );
  return dataset ? (
    <MarketContext
      dataset={dataset}
      records={records}
      trades={trades}
      lookback={252}
      compact
    />
  ) : null;
}

function DataManagement({
  dataset,
  records,
  trades,
  replace,
  touch,
  refreshBacktests,
}: {
  dataset: DailyDataset | null;
  records: AtrRecord[];
  trades: AtrTrade[];
  replace: (dataset: DailyDataset) => void;
  touch: () => void;
  refreshBacktests: () => Promise<void>;
}) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReport] = useState(false);
  const [asOf] = useState(Date.now);
  const newest = dataset?.candles.at(-1);
  const report = dataset
    ? auditCoverage(
        dataset.candles,
        dataset.from,
        latestCompletedMarketDate(Math.max(asOf, Date.parse(dataset.syncedAt))),
      )
    : null;
  async function fileImport(file: File) {
    if (
      dataset &&
      !window.confirm(
        'Replace the daily OHLC dataset saved for this browser? Your trades and backtests stay intact.',
      )
    )
      return;
    try {
      if (file.size > 3_000_000)
        throw new Error('Choose a CSV or JSON file under 3 MB.');
      const imported = importDaily(await file.text());
      replace(imported);
      setStatus(
        'Imported ' + imported.candles.length + ' completed daily candles.',
      );
    } catch (failure) {
      setStatus(failure instanceof Error ? failure.message : 'Import failed.');
    }
  }
  async function update() {
    if (!dataset || !newest) return;
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch(
        '/api/research/atr?after=' + encodeURIComponent(newest.date),
      );
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? 'Data update failed.');
      const merged = new Map(
        dataset.candles.map((candle) => [candle.date, candle]),
      );
      for (const candle of json.candles as DailyDataset['candles'])
        if (candle.date >= dataset.from) merged.set(candle.date, candle);
      const next = parseDailyDataset({
        ...dataset,
        syncedAt: json.syncedAt,
        candles: [...merged.values()],
        weekendRows: [
          ...new Set([...(dataset.weekendRows ?? []), ...json.weekendRows]),
        ],
      });
      replace(next);
      setStatus(
        'Update checked. Latest completed candle ' +
          next.candles.at(-1)?.date +
          '.',
      );
    } catch (failure) {
      setStatus(
        failure instanceof Error ? failure.message : 'Data update failed.',
      );
    } finally {
      setBusy(false);
    }
  }
  const info = dataset
    ? [
        ['Source', dataset.source.provider],
        ['Boundary', dataset.source.session],
        ['Earliest candle', dataset.candles[0]?.date],
        ['Latest completed', newest?.date],
        ['Daily candles', dataset.candles.length],
        ['ATR records', records.filter((row) => row.pips !== null).length],
        [
          'Matched trades',
          trades.filter((trade) => trade.pips !== null).length,
        ],
        [
          'Unmatched trades',
          trades.filter((trade) => trade.pips === null).length,
        ],
        ['Last sync (UTC)', dataset.syncedAt],
        ['Calculation', atrVersion],
        ['Missing weekdays', report?.missing.length],
      ]
    : [];
  return (
    <Panel
      title="ATR data management"
      note="Import gbpusd_daily_ohlc.json or the GBPUSD OHLC CSV. Browser copies are stored locally."
    >
      {!!dataset && (
        <dl className="mb-4 grid gap-3 text-sm sm:grid-cols-3">
          {info.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="max-w-md">
        <Field label="Import daily OHLC file">
          <input
            type="file"
            className={inputClass + ' py-2'}
            accept=".csv,.json"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) void fileImport(file);
            }}
          />
        </Field>
      </div>
      {dataset && (
        <div className="my-4 flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void update()}
          >
            {busy ? 'Checking…' : 'Update historical data'}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              touch();
              setStatus('ATR indicators recalculated.');
            }}
          >
            Recalculate indicators
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await refreshBacktests();
                setStatus('Trade matches refreshed from saved backtests.');
              } catch {
                setStatus(
                  'Could not refresh saved backtests. Existing matches are still available.',
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            Refresh trade enrichment
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              downloadResearch('gbpusd_daily_atr.json', {
                version: atrVersion,
                source: dataset.source,
                calculatedAt: new Date().toISOString(),
                records,
              })
            }
          >
            Export ATR data
          </Button>
          <Button variant="outline" onClick={() => setReport(!reportOpen)}>
            View validation report
          </Button>
        </div>
      )}
      {status && <output className="block text-sm">{status}</output>}
      {reportOpen && report && (
        <div className="mt-4 text-sm">
          <p>
            Weekend closing dates {report.weekends.length} · Holiday candidates{' '}
            {report.holidayGaps.join(', ') || 'None'} · Missing weekdays{' '}
            {report.missing.join(', ') || 'None'}
          </p>
          <p>
            Excluded off-session source rows {dataset?.weekendRows?.length ?? 0}
            . Volume unavailable in this export.
          </p>
        </div>
      )}
    </Panel>
  );
}

function Summary({ trades, bounds }: { trades: AtrTrade[]; bounds: number[] }) {
  const { ranges, byRegime } = volatilityBuckets(trades, bounds);
  const losses = distribution(
    trades.filter((row) => row.resultR < 0).map((row) => row.pips),
  );
  const wins = distribution(
    trades.filter((row) => row.resultR > 0).map((row) => row.pips),
  );
  const rank = (groups: AtrTrade[][]) =>
    groups
      .map((trades, index) => ({ ...volatilityMetrics(trades), index }))
      .filter((row) => row.count);
  const rangesRank = rank(ranges).sort((a, b) => b.net - a.net);
  const regimesRank = rank(byRegime).sort((a, b) => b.net - a.net);
  const describe = (
    group: (typeof rangesRank)[number] | undefined,
    label: (index: number) => string,
    expectancy = false,
  ) =>
    group
      ? label(group.index) +
        ' · ' +
        fmt(expectancy ? group.expectancy : group.net, 2) +
        'R · ' +
        group.count +
        ' trades · ' +
        reliability(group.count)
      : 'No matching trades';
  const groupLabel = (i: number) => rangeLabel(i, bounds) + ' pips';
  const values = [
    [
      'Winners · mean / median ATR',
      fmt(wins.avg) + ' / ' + fmt(wins.median) + ' pips · ' + wins.count,
    ],
    [
      'Losers · mean / median ATR',
      fmt(losses.avg) + ' / ' + fmt(losses.median) + ' pips · ' + losses.count,
    ],
    [
      'Mean ATR difference',
      wins.avg === null || losses.avg === null
        ? '—'
        : fmt(wins.avg - losses.avg) + ' pips',
    ],
    ['Top range by net R', describe(rangesRank[0], groupLabel)],
    [
      'Top range by expectancy',
      describe(
        rangesRank.toSorted(
          (a, b) => (b.expectancy ?? 0) - (a.expectancy ?? 0),
        )[0],
        groupLabel,
        true,
      ),
    ],
    ['Lowest range by net R', describe(rangesRank.at(-1), groupLabel)],
    ['Top regime by net R', describe(regimesRank[0], (i) => regimes[i])],
    ['Lowest regime by net R', describe(regimesRank.at(-1), (i) => regimes[i])],
  ];
  return (
    <Panel
      title="How did your trades perform at different ATR levels?"
      note={
        trades.filter((row) => row.pips !== null).length +
        ' matched · ' +
        trades.filter((row) => row.pips === null).length +
        ' unmatched'
      }
    >
      <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
        {values.map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function RegimeView({ trades, all }: { trades: AtrTrade[]; all: AtrTrade[] }) {
  const groups = volatilityBuckets(trades, defaultAtrBounds).byRegime;
  const chart = regimes.map((regime) => {
    const selected = all.filter((row) => row.regime === regime);
    const five = volatilityMetrics(
      selected.filter((row) => row.timeframe === '5m'),
    );
    const fifteen = volatilityMetrics(
      selected.filter((row) => row.timeframe === '15m'),
    );
    return {
      label: regime + ' (' + five.count + '/' + fifteen.count + ')',
      '5M': five.expectancy,
      '15M': fifteen.expectancy,
    };
  });
  return (
    <Panel
      title="Volatility regimes"
      note="Regimes use the percentile of pre-trade ATR versus earlier completed sessions."
    >
      <div className="mb-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {groups.map((group, i) => {
          const m = volatilityMetrics(group);
          return (
            <div
              key={regimes[i]}
              className="rounded border border-border p-3 text-xs"
            >
              <h3 className="mb-1 text-sm font-semibold">{regimes[i]}</h3>
              <p>
                {m.count} trades · {reliability(m.count)}
              </p>
              <p>
                Win rate {pct(m.winRate)} · Net R {fmt(m.net)}
              </p>
              <p>
                Expectancy {fmt(m.expectancy, 2)}R · PF {fmt(m.profitFactor, 2)}
              </p>
              <p>Drawdown {fmt(m.maxDrawdown)}R</p>
              <p>
                Avg / median ATR {fmt(m.atr.avg)} / {fmt(m.atr.median)} pips
              </p>
            </div>
          );
        })}
      </div>
      <Breakdown
        all={trades}
        rows={groups.map((group, i) => ({ label: regimes[i], trades: group }))}
      />
      <h3 className="mt-4 font-medium">5M and 15M expectancy by regime</h3>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={chart}>
            <XAxis dataKey="label" tick={{ fontSize: 10 }} />
            <YAxis unit="R" />
            <Tooltip contentStyle={{ background: 'var(--card)' }} />
            <Bar dataKey="5M" fill={chartPrimary} isAnimationActive={false} />
            <Bar dataKey="15M" fill="#9b8bea" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

export default function AtrIntelligence({
  backtests,
  loading: loadingBacktests,
  unavailable,
  live,
  refreshBacktests,
}: {
  backtests: Backtests;
  loading: boolean;
  unavailable: boolean;
  live: (ResearchTrade & { entryTimestamp?: string | null })[];
  refreshBacktests: () => Promise<void>;
}) {
  const { dataset, setDataset, loading, error, retry } = useDataset();
  const [tab, setTab] = useState<(typeof tabs)[number]>('Overview');
  const [range, setRange] = useState<DateRange>(allDates);
  const [strategy, setStrategy] = useState<ResearchStrategy>('combined');
  const [lookback, setLookback] = useState<Lookback>(252);
  const [boundsInput, setBoundsInput] = useState(defaultAtrBounds.join(', '));
  const [notice, setNotice] = useState('');
  const records = useMemo(
    () => (dataset ? calculateDailyAtr(dataset.candles) : []),
    [dataset],
  );
  const backtestRows = useMemo(
    () => researchTrades(backtests, allDates),
    [backtests],
  );
  const enriched = useMemo(
    () =>
      dataset ? enrichAtrTrades(backtestRows, dataset, records, lookback) : [],
    [backtestRows, dataset, records, lookback],
  );
  const forward = useMemo(
    () => (dataset ? enrichAtrTrades(live, dataset, records, lookback) : []),
    [live, dataset, records, lookback],
  );
  const news = useNews(
    tab === 'Historical Analysis' || tab === 'News & Volatility',
  );
  const filtered = enriched.filter((trade) => inDateRange(trade.date, range));
  const selected = filtered.filter(
    (trade) => strategy === 'combined' || trade.timeframe === strategy,
  );
  const prices = records.filter(
    (row) => row.date >= '2023-01-01' && inDateRange(row.date, range),
  );
  const inputs = boundsInput.split(',').map((value) => Number(value.trim()));
  const validBounds =
    inputs.length <= 12 &&
    inputs.every(
      (value, i) =>
        Number.isFinite(value) && value > 0 && (!i || inputs[i - 1] < value),
    );
  const bounds = validBounds ? inputs : defaultAtrBounds;
  const years = [
    ...new Set(
      records
        .filter((r) => r.date >= '2023-01-01')
        .map((r) => r.date.slice(0, 4)),
    ),
  ]
    .sort()
    .reverse();
  const latest = records.at(-1)?.date ?? '2023-01-01';
  const groups = volatilityBuckets(selected, bounds).ranges;
  const management = (
    <DataManagement
      dataset={dataset}
      records={records}
      trades={enriched}
      refreshBacktests={refreshBacktests}
      replace={(value) => {
        setDataset(value);
        setNotice(
          saveDaily(value)
            ? ''
            : 'Browser storage is unavailable. This copy will last for this session.',
        );
      }}
      touch={() => {
        if (dataset) setDataset({ ...dataset });
      }}
    />
  );
  function period(value: string) {
    if (value === 'all') setRange(allDates);
    else if (value.length === 4 && !value.startsWith('d'))
      setRange({ from: value + '-01-01', to: value + '-12-31' });
    else if (value.startsWith('d'))
      setRange({
        from: utcDay(Date.parse(latest) - Number(value.slice(1)) * DAY_MS),
        to: latest,
      });
    else if (value.startsWith('m')) {
      const cutoff = new Date(latest);
      const originalDay = cutoff.getUTCDate();
      cutoff.setUTCDate(1);
      cutoff.setUTCMonth(cutoff.getUTCMonth() - Number(value.slice(1)));
      const last = new Date(
        Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0),
      ).getUTCDate();
      cutoff.setUTCDate(Math.min(originalDay, last));
      setRange({ from: utcDay(+cutoff), to: latest });
    }
  }
  return (
    <div className="space-y-5">
      <header className="rounded-xl border border-border bg-card p-5 sm:p-7">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          ATR Intelligence
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          GBPUSD daily volatility and backtest research · Wilder ATR(14) · New
          York 17:00 close
        </p>
      </header>
      {loading && <output>Loading daily OHLC history…</output>}
      {error && (
        <div role="alert" className="text-sm">
          {error}{' '}
          <Button variant="outline" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      )}
      {notice && <output>{notice}</output>}
      {!loading && !dataset && management}
      {dataset && (
        <>
          <fieldset
            aria-label="ATR research views"
            className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-2"
          >
            {tabs.map((name) => (
              <Button
                key={name}
                size="sm"
                variant={tab === name ? 'secondary' : 'ghost'}
                aria-pressed={tab === name}
                onClick={() => setTab(name)}
              >
                {name}
              </Button>
            ))}
          </fieldset>
          {tab !== 'Data Management' && (
            <Panel
              title="Research sample"
              note="Backtests use the last completed ATR before the Manila session, limited to earlier New York trading dates. Same-day entries use save order for sequence metrics."
            >
              <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
                <Field label="Strategy">
                  <select
                    className={inputClass}
                    value={strategy}
                    onChange={(e) =>
                      setStrategy(e.target.value as ResearchStrategy)
                    }
                  >
                    {Object.entries(strategyLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="ATR percentile lookback">
                  <select
                    className={inputClass}
                    value={lookback}
                    onChange={(e) =>
                      setLookback(Number(e.target.value) as Lookback)
                    }
                  >
                    {lookbacks.map((days) => (
                      <option key={days} value={days}>
                        {days} sessions
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Period">
                  <select
                    className={inputClass}
                    onChange={(e) => {
                      period(e.target.value);
                      e.currentTarget.value = '';
                    }}
                  >
                    <option value="">Choose period</option>
                    <option value="all">All time</option>
                    <option value="d30">Last 30 days</option>
                    <option value="d90">Last 90 days</option>
                    <option value="m6">Last 6 months</option>
                    <option value="m12">Last 12 months</option>
                    {years.map((year) => (
                      <option key={year}>{year}</option>
                    ))}
                  </select>
                </Field>
                <Field label="From">
                  <input
                    type="date"
                    className={inputClass}
                    value={range.from}
                    onChange={(e) =>
                      setRange({ ...range, from: e.target.value })
                    }
                  />
                </Field>
                <Field label="Through">
                  <input
                    type="date"
                    className={inputClass}
                    value={range.to}
                    onChange={(e) => setRange({ ...range, to: e.target.value })}
                  />
                </Field>
                <Field label="Jump to month">
                  <input
                    type="month"
                    className={inputClass}
                    onChange={(e) => {
                      const month = e.currentTarget.value;
                      if (!/^\d{4}-\d{2}$/.test(month)) return;
                      const [year, number] = month.split('-').map(Number);
                      setRange({
                        from: month + '-01',
                        to: utcDay(Date.UTC(year, number, 0)),
                      });
                    }}
                  />
                </Field>
                <Field label="ATR cutoffs (pips)">
                  <input
                    className={inputClass}
                    value={boundsInput}
                    onChange={(e) => setBoundsInput(e.target.value)}
                  />
                </Field>
              </div>
              {!validBounds && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  Enter ascending positive boundaries separated by commas.
                  Default ranges are displayed until then.
                </p>
              )}
            </Panel>
          )}
          {tab === 'Data Management' ? (
            management
          ) : unavailable ? (
            <p role="alert">Saved backtests could not load.</p>
          ) : loadingBacktests ? (
            <output>Loading saved backtests…</output>
          ) : range.from && range.to && range.from > range.to ? (
            <p role="alert">Choose a start date before the end date.</p>
          ) : (
            <>
              {tab === 'Overview' && (
                <>
                  <MarketContext
                    dataset={dataset}
                    records={records}
                    trades={selected}
                    lookback={lookback}
                  />
                  <Summary trades={selected} bounds={bounds} />
                </>
              )}
              {tab === 'ATR Performance' && (
                <>
                  <Panel title="Performance by pre-trade ATR range">
                    <Breakdown
                      all={selected}
                      charts
                      rows={groups.map((trades, i) => ({
                        label: rangeLabel(i, bounds),
                        trades,
                      }))}
                    />
                  </Panel>
                  <Outcomes rows={selected} />
                </>
              )}
              {tab === 'Volatility Regimes' && (
                <RegimeView trades={selected} all={filtered} />
              )}
              {tab === 'Historical Analysis' && (
                <Historical
                  records={prices}
                  trades={selected}
                  news={news}
                  lookback={lookback}
                />
              )}
              {tab === 'Drawdown Research' && (
                <DrawdownResearch trades={selected} />
              )}
              {tab === 'ATR Simulator' && (
                <AtrSimulator
                  key={lookback + ':' + strategy}
                  profile={lookback + ':' + strategy}
                  studyTrades={enriched.filter(
                    (trade) =>
                      strategy === 'combined' || trade.timeframe === strategy,
                  )}
                  trades={selected}
                  bounds={bounds}
                  forward={forward.filter(
                    (trade) =>
                      strategy === 'combined' || trade.timeframe === strategy,
                  )}
                />
              )}
              {tab === 'News & Volatility' && (
                <NewsVolatility trades={selected} events={news} />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
