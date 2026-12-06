'use client';

import { useState } from 'react';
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
  announcementKey,
  eventFamily,
  newsFamilies,
  sessionBucket,
  sessionLabels,
  simulateNewsExclusion,
  type NewsDay,
  type NewsEvent,
  type NewsExclusions,
  type NewsFamily,
} from '@/lib/news-research';
import {
  chronologicalHoldout,
  compareStrategies,
  drawdownEpisode,
  indexByDate,
  simulationEquity,
  type ResearchStrategy,
  type ResearchTrade,
} from '@/lib/research';
import {
  count,
  Field,
  initialRules,
  inputClass,
  Metrics,
  Panel,
  strategyLabels,
} from './news-ui';

type MatchedTrade = { item: ResearchTrade; context: NewsDay };
const phases = ['before', 'during', 'after'] as const;
const items = (rows: readonly MatchedTrade[]) => rows.map(({ item }) => item);
const forStrategy = (rows: MatchedTrade[], strategy: ResearchStrategy) =>
  strategy === 'combined'
    ? rows
    : rows.filter(({ item }) => item.timeframe === strategy);
const compare = (rows: readonly MatchedTrade[]) =>
  compareStrategies(items(rows)).map(({ strategy, trades }) => ({
    label: strategyLabels[strategy],
    trades,
  }));

function AnnouncementPicker({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label="Announcement">
      <select
        value={value}
        className={inputClass}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Choose an announcement</option>
        {options.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
    </Field>
  );
}

function TimestampChoice({
  checked,
  change,
}: {
  checked: boolean;
  change: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-10 items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => change(e.target.checked)}
      />
      Official timestamps only for timing
    </label>
  );
}

function Drawdown({ matched }: { matched: MatchedTrade[] }) {
  const episode = drawdownEpisode(items(matched));
  const ids = new Set(episode?.trades.map(({ id }) => id));
  const sample = matched.filter(({ item }) => ids.has(item.id));
  return (
    <Panel
      title="News and drawdown"
      note="Trades after the equity peak through the deepest trough, grouped by news exposure."
    >
      {episode ? (
        <>
          <dl className="mb-4 grid gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Depth</dt>
              <dd>{episode.depth.toFixed(2)}R</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Peak date</dt>
              <dd>{episode.peakDate ?? 'Starting equity'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Trough date</dt>
              <dd>{episode.troughDate}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Recovered</dt>
              <dd>{episode.recoveryDate ?? 'Open at end of sample'}</dd>
            </div>
          </dl>
          <Metrics
            rows={[
              {
                label: 'Recorded news days',
                trades: items(
                  sample.filter(({ context }) => context.events.length > 0),
                ),
              },
              {
                label: 'Confirmed non-news days',
                trades: items(
                  sample.filter(
                    ({ context }) =>
                      !context.events.length &&
                      context.coverageStatus === 'verified',
                  ),
                ),
              },
              {
                label: 'No recorded news · uncertain coverage',
                trades: items(
                  sample.filter(
                    ({ context }) =>
                      !context.events.length &&
                      context.coverageStatus !== 'verified',
                  ),
                ),
              },
            ]}
          />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {matched.length
            ? 'No drawdown in the selected sample.'
            : 'No trades in the selected sample.'}
        </p>
      )}
    </Panel>
  );
}

export function NewsPerformance({
  trades,
  options,
  announcement,
  setAnnouncement,
  strategy,
  event,
}: {
  trades: MatchedTrade[];
  options: string[];
  announcement: string;
  setAnnouncement: (value: string) => void;
  strategy: ResearchStrategy;
  event?: NewsEvent;
}) {
  const [officialOnly, setOfficialOnly] = useState(true);
  const [period, setPeriod] = useState('month');
  const [population, setPopulation] = useState('news');
  const selected = forStrategy(trades, strategy);
  const news = selected.filter(({ context }) => context.events.length > 0);
  const nonNews = selected.filter(
    ({ context }) =>
      !context.events.length && context.coverageStatus === 'verified',
  );
  const uncertain = selected.filter(
    ({ context }) =>
      !context.events.length && context.coverageStatus !== 'verified',
  );
  const byPeriod = indexByDate(
    items(
      population === 'news'
        ? news
        : population === 'confirmed'
          ? nonNews
          : population === 'uncertain'
            ? uncertain
            : selected,
    ),
    ({ date }) => date.slice(0, period === 'month' ? 7 : 4),
  );
  return (
    <div className="space-y-5">
      <Panel title="Strategy comparison">
        <Metrics rows={compare(trades)} />
      </Panel>
      <Panel
        title="News days and coverage"
        note="Daily coverage and event timestamp verification are independent."
      >
        <Metrics
          rows={[
            { label: 'Recorded news days', trades: items(news) },
            { label: 'Confirmed non-news days', trades: items(nonNews) },
            {
              label: 'No recorded news · partial coverage',
              trades: items(
                uncertain.filter(
                  ({ context }) => context.coverageStatus === 'partial',
                ),
              ),
            },
            {
              label: 'No recorded news · unknown coverage',
              trades: items(
                uncertain.filter(
                  ({ context }) => context.coverageStatus === 'unknown',
                ),
              ),
            },
          ]}
        />
      </Panel>
      <Panel
        title="Announcements and session timing"
        note="Timing groups overlap when multiple releases occur on a date. The session is 15:00 inclusive to 19:00 exclusive, Manila time."
      >
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <AnnouncementPicker
            options={options}
            value={announcement}
            onChange={setAnnouncement}
          />
          <TimestampChoice checked={officialOnly} change={setOfficialOnly} />
        </div>
        <Metrics
          rows={[
            ...(event
              ? [
                  {
                    label: event.release_date + ' · ' + announcementKey(event),
                    trades: items(
                      news.filter(({ context }) =>
                        context.events.some(
                          (r) => r.event_id === event.event_id,
                        ),
                      ),
                    ),
                  },
                ]
              : []),
            ...(announcement
              ? [
                  {
                    label: announcement + ' · All dates',
                    trades: items(
                      news.filter(({ context }) =>
                        context.events.some(
                          (r) => announcementKey(r) === announcement,
                        ),
                      ),
                    ),
                  },
                ]
              : []),
            ...[...phases, 'unknown' as const].map((phase) => ({
              label: sessionLabels[phase],
              trades: items(
                news.filter(({ context }) =>
                  context.events.some(
                    (r) => sessionBucket(r, officialOnly) === phase,
                  ),
                ),
              ),
            })),
          ]}
        />
        <div className="mt-4">
          <Metrics
            rows={Object.entries(newsFamilies).map(([family, label]) => ({
              label,
              trades: items(
                news.filter(({ context }) =>
                  context.events.some((r) => eventFamily(r) === family),
                ),
              ),
            }))}
          />
        </div>
      </Panel>
      <Panel title="Monthly and yearly results">
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Field label="Group by">
            <select
              value={period}
              className={inputClass}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="month">Month</option>
              <option value="year">Year</option>
            </select>
          </Field>
          <Field label="Sample">
            <select
              value={population}
              className={inputClass}
              onChange={(e) => setPopulation(e.target.value)}
            >
              <option value="news">Recorded news days</option>
              <option value="confirmed">Confirmed non-news days</option>
              <option value="uncertain">
                No recorded news · uncertain coverage
              </option>
              <option value="all">All trades</option>
            </select>
          </Field>
        </div>
        {byPeriod.size ? (
          <Metrics
            rows={[...byPeriod]
              .reverse()
              .map(([label, trades]) => ({ label, trades }))}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            No trades for this sample.
          </p>
        )}
      </Panel>
      <Drawdown matched={selected} />
    </div>
  );
}

function Toggles<T extends string>({
  legend,
  choices,
  selected,
  change,
}: {
  legend: string;
  choices: readonly (readonly [T, string])[];
  selected: T[];
  change: (values: T[]) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 font-medium">{legend}</legend>
      {choices.map(([value, label]) => (
        <label key={value} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={selected.includes(value)}
            onChange={(e) =>
              change(
                e.target.checked
                  ? [...selected, value]
                  : selected.filter((item) => item !== value),
              )
            }
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function SimulationChart({
  selected,
  excluded,
}: {
  selected: ResearchTrade[];
  excluded: Set<string>;
}) {
  const curve = simulationEquity(selected, excluded);
  return (
    <div className="mt-5 min-w-0">
      <p className="mb-2 text-xs text-muted-foreground">
        Cumulative R by original trade position · Solid original · Dashed
        filtered
      </p>
      <div
        className="h-56"

        aria-label="Original and filtered cumulative R"
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={curve}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="position"
              tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            />
            <YAxis
              width={44}
              unit="R"
              tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--card)',
                borderColor: 'var(--border)',
              }}
            />
            <Line
              dataKey="Original"
              stroke="var(--muted-foreground)"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="Filtered"
              stroke="var(--primary)"
              strokeDasharray="5 3"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function NewsSimulator({
  trades,
  options,
  events,
  rules,
  setRules,
  strategy,
}: {
  trades: MatchedTrade[];
  options: string[];
  events: NewsEvent[];
  rules: NewsExclusions;
  setRules: (value: NewsExclusions) => void;
  strategy: ResearchStrategy;
}) {
  const [holdoutStart, setHoldoutStart] = useState('');
  const simulation = simulateNewsExclusion(trades, rules);
  const original = items(forStrategy(trades, strategy));
  const removed = forStrategy(simulation.removed, strategy);
  const ids = new Set(removed.map(({ item }) => item.id));
  const retained = forStrategy(simulation.kept, strategy);
  const uncertain = retained.filter(
    ({ context }) => context.coverageStatus !== 'verified',
  ).length;
  const event = events.find(({ event_id }) => event_id === rules.eventId);
  const split = holdoutStart
    ? chronologicalHoldout(original, holdoutStart)
    : null;
  return (
    <div className="space-y-5">
      <Panel
        title="News exclusion rules"
        note="Rules use OR matching. A qualifying release excludes all backtests on its Manila date from the simulation."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Toggles
            legend="High-impact currency"
            choices={[
              ['GBP', 'GBP days'],
              ['USD', 'USD days'],
            ]}
            selected={rules.currencies}
            change={(currencies) => setRules({ ...rules, currencies })}
          />
          <Toggles
            legend="Event families"
            choices={Object.entries(newsFamilies) as [NewsFamily, string][]}
            selected={rules.families}
            change={(families) => setRules({ ...rules, families })}
          />
          <Toggles
            legend="Release timing (Manila)"
            choices={phases.map((phase) => [phase, sessionLabels[phase]])}
            selected={rules.timing}
            change={(timing) => setRules({ ...rules, timing })}
          />
        </div>
        <div className="mt-5 flex flex-wrap items-end gap-4">
          <AnnouncementPicker
            options={options}
            value={rules.announcement}
            onChange={(announcement) => setRules({ ...rules, announcement })}
          />
          <TimestampChoice
            checked={rules.officialOnly}
            change={(officialOnly) => setRules({ ...rules, officialOnly })}
          />
        </div>
        {event && (
          <p className="mt-3 text-sm">
            {event.release_date} · {announcementKey(event)}{' '}
            <button
              className="text-primary underline"
              onClick={() => setRules({ ...rules, eventId: '' })}
            >
              Remove selected release
            </button>
          </p>
        )}
        <Button
          className="mt-4"
          size="sm"
          variant="outline"
          onClick={() => setRules(initialRules)}
        >
          Reset rules
        </Button>
      </Panel>
      <Panel
        title="Original versus filtered"
        note={
          count(removed.length) +
          ' trades excluded from ' +
          strategyLabels[strategy] +
          '. ' +
          count(uncertain) +
          ' retained trades are on dates with partial or unknown coverage.'
        }
      >
        <Metrics
          rows={[
            ...compare(simulation.original).map((row) => ({
              ...row,
              label: row.label + ' · Original',
            })),
            ...compare(simulation.kept).map((row) => ({
              ...row,
              label: row.label + ' · Filtered',
            })),
            {
              label: strategyLabels[strategy] + ' · Excluded',
              trades: items(removed),
            },
          ]}
        />
        {!!original.length && (
          <SimulationChart selected={original} excluded={ids} />
        )}
      </Panel>
      <Panel
        title="Out-of-sample check"
        note="Choose the first day of your holdout. Compare the same fixed rules across the development and holdout periods."
      >
        <div className="mb-4 max-w-xs">
          <Field label="Holdout start">
            <input
              className={inputClass}
              type="date"
              value={holdoutStart}
              onChange={(e) => setHoldoutStart(e.target.value)}
            />
          </Field>
        </div>
        {split && (
          <Metrics
            rows={[
              { label: 'Development · Original', trades: split.development },
              {
                label: 'Development · Filtered',
                trades: split.development.filter(({ id }) => !ids.has(id)),
              },
              { label: 'Holdout · Original', trades: split.holdout },
              {
                label: 'Holdout · Filtered',
                trades: split.holdout.filter(({ id }) => !ids.has(id)),
              },
            ]}
          />
        )}
      </Panel>
    </div>
  );
}
