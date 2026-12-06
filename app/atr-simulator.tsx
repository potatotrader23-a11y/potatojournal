'use client';

import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import {
  inDateRange,
  monthlyNet,
  type DateRange,
} from '@/lib/journal-analytics';
import { compareStrategies, simulateFilter } from '@/lib/research';
import {
  rangeLabel,
  rangeOf,
  regimes,
  type AtrTrade,
  type Regime,
} from '@/lib/atr-research';
import { volatilityCurve, volatilityMetrics } from '@/lib/volatility-analysis';
import { Field, inputClass, Metrics, Panel } from './news-ui';
import { chartPrimary, fmt, pct, reliability } from './atr-views';

type Filter = {
  min: string;
  max: string;
  include: Regime[];
  exclude: Regime[];
  ranges: number[];
  excludedRanges: number[];
  weekdays: number[];
};
type FrozenRule = {
  filter: Filter;
  bounds: number[];
  periods: DateRange[];
  frozenAt: string;
};
const empty: Filter = {
  min: '',
  max: '',
  include: [],
  exclude: [],
  ranges: [],
  excludedRanges: [],
  weekdays: [],
};
const presets = {
  'No ATR filter': empty,
  'Exclude very low': { ...empty, exclude: ['Very Low'] as Regime[] },
  'Exclude extreme': { ...empty, exclude: ['Extreme'] as Regime[] },
  'Normal only': { ...empty, include: ['Normal'] as Regime[] },
  'Normal and high': { ...empty, include: ['Normal', 'High'] as Regime[] },
  'Low and normal': { ...empty, include: ['Low', 'Normal'] as Regime[] },
  'Custom ATR range': { ...empty, min: '60', max: '120' },
};

function match(row: AtrTrade, filter: Filter, bounds: number[]) {
  if (
    filter.weekdays.length &&
    !filter.weekdays.includes(new Date(row.date).getUTCDay())
  )
    return false;
  const rangeActive =
    filter.min !== '' ||
    filter.max !== '' ||
    filter.ranges.length ||
    filter.excludedRanges.length;
  const regimeActive = filter.include.length || filter.exclude.length;
  if (
    (row.pips === null && rangeActive) ||
    (row.regime === null && regimeActive)
  )
    return null;
  if (row.pips !== null) {
    const group = rangeOf(row.pips, bounds);
    if (
      (filter.min !== '' && row.pips < Number(filter.min)) ||
      (filter.max !== '' && row.pips > Number(filter.max)) ||
      (filter.ranges.length && !filter.ranges.includes(group)) ||
      filter.excludedRanges.includes(group)
    )
      return false;
  }
  if (
    row.regime &&
    ((filter.include.length && !filter.include.includes(row.regime)) ||
      filter.exclude.includes(row.regime))
  )
    return false;
  return true;
}

const getSelections = (element: HTMLSelectElement) =>
  Array.from(element.selectedOptions, (option) => option.value);
const cleanPeriods = (periods: DateRange[]) =>
  periods.every(
    (p, i) =>
      p.from && p.to && p.from <= p.to && (!i || periods[i - 1].to < p.from),
  );

export function AtrSimulator({
  trades,
  bounds,
  forward,
  profile,
  studyTrades,
}: {
  trades: AtrTrade[];
  bounds: number[];
  forward: AtrTrade[];
  profile: string;
  studyTrades: AtrTrade[];
}) {
  const [filter, setFilter] = useState(empty);
  const [minimum, setMinimum] = useState(30);
  const [discover, showDiscovery] = useState(false);
  const [periods, setPeriods] = useState<DateRange[]>([
    { from: '2023-01-01', to: '2024-12-31' },
    { from: '2025-01-01', to: '2026-12-31' },
    { from: '2027-01-01', to: '2027-12-31' },
  ]);
  const [frozen, setFrozen] = useState<FrozenRule | null>(null);
  const auditKey = 'potato-journal:atr-frozen:v1:' + profile;
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      try {
        const copy = localStorage.getItem(auditKey);
        if (!active || !copy) return;
        const saved = JSON.parse(copy) as FrozenRule;
        if (
          saved.periods.length === 3 &&
          cleanPeriods(saved.periods) &&
          Number.isFinite(Date.parse(saved.frozenAt)) &&
          Array.isArray(saved.filter.include) &&
          Array.isArray(saved.filter.exclude) &&
          Array.isArray(saved.filter.ranges) &&
          Array.isArray(saved.filter.excludedRanges) &&
          Array.isArray(saved.filter.weekdays)
        ) {
          setFrozen(saved);
        }
      } catch {
        // No usable frozen research setup in this browser.
      }
    });
    return () => {
      active = false;
    };
  }, [auditKey]);
  function freeze() {
    const rule = {
      filter,
      periods,
      bounds,
      frozenAt: new Date().toISOString(),
    };
    setFrozen(rule);
    try {
      localStorage.setItem(auditKey, JSON.stringify(rule));
    } catch {
      // Freeze remains available until the research view is closed.
    }
  }
  const pending =
    filter.min !== '' &&
    filter.max !== '' &&
    Number(filter.min) > Number(filter.max);
  const available = trades.filter((row) => match(row, filter, bounds) !== null);
  const unknown = trades.length - available.length;
  const simulated = simulateFilter(
    available,
    (row) => !match(row, filter, bounds),
  );
  const removed = new Set(simulated.removed.map(({ id }) => id));
  const baseline = volatilityMetrics(available);
  const result = volatilityMetrics(simulated.kept);
  const excluded = volatilityMetrics(simulated.removed);
  const totals = (rows: AtrTrade[]) =>
    monthlyNet(rows).reduce((sum, x) => sum + x.net, 0) /
    Math.max(1, monthlyNet(available).length);
  const curve = volatilityCurve(available, removed);
  const choices = (kind: 'include' | 'exclude') => (
    <Field label={kind === 'include' ? 'Include regimes' : 'Exclude regimes'}>
      <select
        multiple
        className={inputClass}
        value={filter[kind]}
        onChange={(e) =>
          setFilter({ ...filter, [kind]: getSelections(e.target) as Regime[] })
        }
      >
        {regimes.map((value) => (
          <option key={value}>{value}</option>
        ))}
      </select>
    </Field>
  );
  const ranges = (kind: 'ranges' | 'excludedRanges') => (
    <Field
      label={kind === 'ranges' ? 'Include ATR ranges' : 'Exclude ATR ranges'}
    >
      <select
        multiple
        className={inputClass}
        value={filter[kind].map(String)}
        onChange={(e) =>
          setFilter({ ...filter, [kind]: getSelections(e.target).map(Number) })
        }
      >
        {Array.from({ length: bounds.length + 1 }, (_, i) => (
          <option key={i} value={i}>
            {rangeLabel(i, bounds)} pips
          </option>
        ))}
      </select>
    </Field>
  );
  const candidates = bounds.map((_, i) => ({
    lo: i ? bounds[i - 1] : 0,
    hi: bounds[Math.min(i + 1, bounds.length - 1)],
  }));
  const discovery = studyTrades.filter((trade) =>
    inDateRange(trade.date, periods[0]),
  );
  const discoveryScenarios = [
    ...candidates.map(({ lo, hi }) => ({
      label: lo + '–<' + hi + ' pips',
      rows: discovery.filter(
        (row) => row.pips !== null && row.pips >= lo && row.pips < hi,
      ),
    })),
    ...(['Normal only', 'Normal and high', 'Low and normal'] as const).map(
      (label) => ({
        label,
        rows: discovery.filter(
          (row) => match(row, presets[label], bounds) === true,
        ),
      }),
    ),
  ];
  return (
    <div className="space-y-5">
      <Panel
        title="Simulate ATR rules"
        note="Test one rule at a time. The result shows how much you made per trade and how many opportunities remained."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Scenario">
            <select
              className={inputClass}
              defaultValue="No ATR filter"
              onChange={(e) =>
                setFilter(presets[e.target.value as keyof typeof presets])
              }
            >
              {Object.keys(presets).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </Field>
          {(['min', 'max'] as const).map((key) => (
            <div key={key}>
              <Field
                label={
                  key === 'min' ? 'Minimum ATR (pips)' : 'Maximum ATR (pips)'
                }
              >
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  value={filter[key]}
                  onChange={(e) =>
                    setFilter({ ...filter, [key]: e.target.value })
                  }
                />
              </Field>
              <input
                type="range"
                min={0}
                max={Math.max(200, Number(filter[key]))}
                value={filter[key] || (key === 'min' ? 0 : 200)}
                className="w-full"
                aria-label={
                  key === 'min' ? 'Minimum ATR slider' : 'Maximum ATR slider'
                }
                onChange={(e) =>
                  setFilter({ ...filter, [key]: e.target.value })
                }
              />
            </div>
          ))}
        </div>
        <details className="mt-4 rounded border border-border p-3">
          <summary className="cursor-pointer text-sm font-medium">
            More filters
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {choices('include')}
            {choices('exclude')}
            {ranges('ranges')}
            {ranges('excludedRanges')}
            <Field label="Weekdays">
              <select
                multiple
                className={inputClass}
                value={filter.weekdays.map(String)}
                onChange={(e) =>
                  setFilter({
                    ...filter,
                    weekdays: getSelections(e.target).map(Number),
                  })
                }
              >
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            News-day filters require point-in-time schedule evidence. Use News
            &amp; Volatility for retrospective comparisons.
          </p>
        </details>
        {pending && (
          <p role="alert" className="mt-3 text-destructive">
            Minimum ATR exceeds the maximum.
          </p>
        )}
      </Panel>
      {!pending && (
        <Panel
          title="Original versus filtered"
          note={
            simulated.kept.length +
            ' retained · ' +
            simulated.removed.length +
            ' excluded · ' +
            unknown +
            ' without the required ATR history'
          }
        >
          <p className="mb-3 text-sm">
            Expectancy {fmt(baseline.expectancy, 2)}R →{' '}
            {fmt(result.expectancy, 2)}R · Net R {fmt(baseline.net)} →{' '}
            {fmt(result.net)} · Retained{' '}
            {pct(available.length ? result.count / available.length : null)}
          </p>
          {baseline.winRate !== null &&
            result.winRate !== null &&
            result.winRate > baseline.winRate &&
            result.net < baseline.net && (
              <p className="mb-3 text-sm text-destructive">
                Win rate increased while net R declined.
              </p>
            )}
          <Metrics
            rows={[
              { label: 'Original evaluable sample', trades: available },
              { label: 'Filtered', trades: simulated.kept },
              { label: 'Excluded', trades: simulated.removed },
            ]}
          />
          <p className="mt-3 text-sm">
            Excluded wins {excluded.wins} · Excluded losses {excluded.losses} ·
            Win streak {baseline.longestWinningStreak} →{' '}
            {result.longestWinningStreak} · Recovery factor{' '}
            {fmt(baseline.recoveryFactor, 2)} → {fmt(result.recoveryFactor, 2)}{' '}
            · Average monthly R {fmt(totals(available), 2)} →{' '}
            {fmt(totals(simulated.kept), 2)}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Net R difference {fmt(result.net - baseline.net, 2)}R{' '}
            {baseline.net
              ? '(' +
                fmt(
                  (100 * (result.net - baseline.net)) / Math.abs(baseline.net),
                  1,
                ) +
                '% of original magnitude)'
              : ''}
            . Expectancy difference{' '}
            {fmt(
              result.expectancy === null || baseline.expectancy === null
                ? null
                : result.expectancy - baseline.expectancy,
              2,
            )}
            R.
          </p>
          {!!available.length && (
            <div className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={curve}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="position" />
                  <YAxis unit="R" />
                  <Tooltip contentStyle={{ background: 'var(--card)' }} />
                  <Line
                    dataKey="Original"
                    stroke="var(--muted-foreground)"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="Filtered"
                    stroke={chartPrimary}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="Original DD"
                    stroke="#e26b7a"
                    strokeDasharray="4 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="Filtered DD"
                    stroke="#ba77cf"
                    strokeDasharray="4 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      )}
      <Panel
        title="Discovery, validation, and forward testing"
        note="Freeze the rule before evaluating later periods. Historical periods you reviewed are retrospective. Forward testing starts once future trades are collected."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {['Discovery', 'Validation', 'Forward'].map((name, i) => (
            <fieldset className="space-y-2" key={name}>
              <legend>{name}</legend>
              {(['from', 'to'] as const).map((key) => (
                <Field label={key === 'from' ? 'Start' : 'End'} key={key}>
                  <input
                    type="date"
                    className={inputClass}
                    value={periods[i][key]}
                    onChange={(e) =>
                      setPeriods(
                        periods.map((period, j) =>
                          i === j
                            ? { ...period, [key]: e.target.value }
                            : period,
                        ),
                      )
                    }
                  />
                </Field>
              ))}
            </fieldset>
          ))}
        </div>
        <Button
          className="my-4"
          variant="outline"
          disabled={!cleanPeriods(periods) || pending}
          onClick={freeze}
        >
          Freeze rule and periods
        </Button>
        {frozen &&
          (() => {
            const windows = frozen.periods.map((range, index) =>
              (index === 2 ? forward : studyTrades).filter(
                (row) =>
                  inDateRange(row.date, range) &&
                  (index !== 2 ||
                    Boolean(
                      row.entryTimestamp &&
                      row.entryTimestamp >= frozen.frozenAt,
                    )),
              ),
            );
            const keep = windows.map((window) =>
              window.filter(
                (row) => match(row, frozen.filter, frozen.bounds) === true,
              ),
            );
            const first = volatilityMetrics(keep[0]).expectancy;
            const second = volatilityMetrics(keep[1]).expectancy;
            return (
              <>
                <p className="mb-2 text-sm">
                  Rule frozen {frozen.frozenAt.slice(0, 10)} UTC. Forward
                  results use completed live trades entered after that
                  timestamp.
                </p>
                <p className="mb-3 text-sm">
                  Validation expectancy change{' '}
                  {fmt(
                    first === null || second === null ? null : second - first,
                    2,
                  )}
                  R · Retention{' '}
                  {keep
                    .map((rows, i) =>
                      pct(
                        windows[i].length
                          ? rows.length / windows[i].length
                          : null,
                      ),
                    )
                    .join(' / ')}
                </p>
                <Metrics
                  rows={['Discovery', 'Validation', 'Forward'].flatMap(
                    (label, i) => [
                      { label: label + ' · Original', trades: windows[i] },
                      { label: label + ' · Frozen rule', trades: keep[i] },
                    ],
                  )}
                />
                <div className="mt-4">
                  <Metrics
                    rows={[
                      ...new Set(
                        keep[0]
                          .concat(keep[1], keep[2])
                          .map((row) => row.date.slice(0, 4)),
                      ),
                    ]
                      .sort()
                      .map((year) => ({
                        label: year + ' · Frozen rule',
                        trades: [...keep[0], ...keep[1], ...keep[2]].filter(
                          (row) => row.date.startsWith(year),
                        ),
                      }))}
                  />
                </div>
              </>
            );
          })()}
      </Panel>
      <Panel
        title="Range exploration"
        note="This compares broad discovery-period rules. Testing multiple combinations can overfit; results do not recommend a rule."
      >
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <Field label="Minimum sample">
            <input
              type="number"
              className={inputClass}
              min={1}
              value={minimum}
              onChange={(e) => setMinimum(Math.max(1, Number(e.target.value)))}
            />
          </Field>
          <Button variant="outline" onClick={() => showDiscovery(!discover)}>
            {discover ? 'Hide scenarios' : 'Compare ranges and regimes'}
          </Button>
        </div>
        {discover && (
          <>
            <p className="mb-2 text-sm">
              {discoveryScenarios.length} combinations tested on discovery dates
              · Showing sample ≥ {minimum}
            </p>
            {discoveryScenarios.map(({ label, rows }) => {
              return rows.length >= minimum ? (
                <details
                  key={label}
                  className="mb-2 rounded border border-border p-2"
                >
                  <summary className="cursor-pointer text-sm">
                    {label} · {rows.length}/{discovery.length} trades ·{' '}
                    {reliability(rows.length)}
                  </summary>
                  <Metrics
                    rows={[
                      ...compareStrategies(rows).map(
                        ({ strategy, trades }) => ({ label: strategy, trades }),
                      ),
                      ...[
                        ...new Set(rows.map((row) => row.date.slice(0, 4))),
                      ].map((year) => ({
                        label: year,
                        trades: rows.filter((row) => row.date.startsWith(year)),
                      })),
                    ]}
                  />
                </details>
              ) : null;
            })}
          </>
        )}
      </Panel>
    </div>
  );
}
