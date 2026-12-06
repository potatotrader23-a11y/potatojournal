'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { allDates, type DateRange } from '@/lib/journal-analytics';
import {
  announcementKey,
  acquiredCoverage,
  coverageLabels,
  newsCalendar,
  timestampLabels,
  type NewsEvent,
  type NewsCoverage,
  type NewsDay,
} from '@/lib/news-research';
import {
  matchByDate,
  researchTrades,
  type ResearchStrategy,
} from '@/lib/research';
import { validateNews } from '@/lib/news-validation';
import { NewsPerformance, NewsSimulator } from './news-performance';
import {
  cell,
  count,
  Field,
  initialRules,
  inputClass,
  Panel,
  strategyLabels,
} from './news-ui';

const tabs = [
  'Overview',
  'Calendar',
  'Event database',
  'Performance',
  'Exclusion simulator',
] as const;
type Tab = (typeof tabs)[number];
const localNewsKey = 'potato-journal:gbpusd-news:v1';

function parseNewsExport(text: string): NewsEvent[] {
  const events: unknown = JSON.parse(text);
  validateNews(events);
  return events.sort((a, b) => a.release_date.localeCompare(b.release_date));
}
type NewsData = { events: NewsEvent[]; coverage: NewsCoverage };
export type EventActions = {
  analyze: (event: NewsEvent) => void;
  exclude: (event: NewsEvent) => void;
};
const localTime = (value: string | null) => value?.slice(11, 16) ?? 'Unknown';

function Summary({ events, coverage }: NewsData) {
  const gbp = events.filter((event) => event.currency === 'GBP').length;
  const inside = events.filter(
    (event) => event.within_trading_session === true,
  ).length;
  const outside = events.filter(
    (event) => event.within_trading_session === false,
  ).length;
  const verified = events.filter(
    (event) => event.timestamp_status === 'official_confirmed',
  ).length;
  const unknown = events.length - inside - outside;
  const cards = [
    ['Historical high-impact events', count(events.length)],
    ['GBP / USD', count(gbp) + ' / ' + count(events.length - gbp)],
    [
      'In session / outside / unknown',
      count(inside) + ' / ' + count(outside) + ' / ' + count(unknown),
    ],
    [
      'Official / snapshot / unknown',
      count(verified) +
        ' / ' +
        count(events.length - verified - unknown) +
        ' / ' +
        count(unknown),
    ],
  ];
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-border bg-card p-5"
          >
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 font-mono text-xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <Panel title="Historical coverage">
        <dl className="grid gap-4 text-sm md:grid-cols-3">
          <div>
            <dt className="font-semibold">Verified coverage</dt>
            <dd className="text-muted-foreground">
              {coverage.verifiedDays.length} dates audited for complete
              high-impact coverage. This evidence is required to confirm a
              non-news day.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Partial coverage</dt>
            <dd className="text-muted-foreground">
              Snapshot from {coverage.snapshotFrom} through{' '}
              {coverage.snapshotThrough}. Selected official releases extend
              coverage through {coverage.supplementalThrough}. Speeches and
              private-sector releases have gaps.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Unknown coverage</dt>
            <dd className="text-muted-foreground">
              Dates outside the documented acquisition periods with no event
              evidence.
            </dd>
          </div>
        </dl>
      </Panel>
    </div>
  );
}

function EventDetail({
  event,
  analyze,
  exclude,
}: EventActions & { event: NewsEvent }) {
  const fields = [
    ['Market date', event.market_release_date],
    ['Manila', event.release_timestamp_asia_manila],
    ['London', event.release_timestamp_europe_london],
    ['UTC', event.release_timestamp_utc],
    ['Actual', event.actual_value],
    ['Forecast', event.forecast_value],
    ['Previous', event.previous_value],
    ['Source', event.data_source],
    ['Snapshot time', event.snapshot_timestamp],
    ['Impact basis', event.impact_basis],
  ];
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-4">
      <h3 className="font-semibold">{announcementKey(event)}</h3>
      <p className="text-sm text-muted-foreground">
        {event.event_category} · {timestampLabels[event.timestamp_status]}
      </p>
      <dl className="my-3 grid gap-2 text-sm sm:grid-cols-2 xl:grid-cols-3">
        {fields.map(([name, value]) => (
          <div key={name}>
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="break-words">{value ?? 'Unknown'}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Button size="sm" variant="outline" onClick={() => analyze(event)}>
          Analyze event
        </Button>
        <Button size="sm" variant="outline" onClick={() => exclude(event)}>
          Exclude this release
        </Button>
        <a
          className="text-primary underline"
          href={event.source_url}
          target="_blank"
          rel="noreferrer"
        >
          Original source
        </a>
        {event.timestamp_source_url && (
          <a
            className="text-primary underline"
            href={event.timestamp_source_url}
            target="_blank"
            rel="noreferrer"
          >
            Timestamp source
          </a>
        )}
      </div>
    </div>
  );
}

function calendarDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day));
}

function Calendar({
  events,
  dayFor,
  ...actions
}: EventActions & { events: NewsEvent[]; dayFor: (date: string) => NewsDay }) {
  const [selected, setSelected] = useState(
    events.at(-1)?.release_date ?? '2023-01-01',
  );
  const month = selected.slice(0, 7);
  const [year, monthNumber] = month.split('-').map(Number);
  const offset = (calendarDate(year, monthNumber - 1, 1).getUTCDay() + 6) % 7;
  const days = calendarDate(year, monthNumber, 0).getUTCDate();
  const selectedDay = dayFor(selected);
  function shift(direction: number) {
    const next = calendarDate(year, monthNumber - 1 + direction, 1);
    setSelected(next.toISOString().slice(0, 10));
  }
  return (
    <div className="space-y-5">
      <Panel
        title="Economic event calendar"
        note="Dates and release times use Asia/Manila. Select a day to inspect its coverage and releases."
      >
        <div className="mb-4 flex flex-wrap items-end gap-2">
          <Button
            variant="outline"
            aria-label="Previous month"
            onClick={() => shift(-1)}
          >
            ‹
          </Button>
          <Field label="Month">
            <input
              className={inputClass}
              type="month"
              min="1900-01"
              max="2099-12"
              value={month}
              onChange={(e) => {
                if (/^\d{4}-\d{2}$/.test(e.target.value))
                  setSelected(e.target.value + '-01');
              }}
            />
          </Field>
          <Button
            variant="outline"
            aria-label="Next month"
            onClick={() => shift(1)}
          >
            ›
          </Button>
        </div>
        <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-border">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
            <div key={label} className="bg-muted/30 p-2 text-center text-xs">
              {label}
            </div>
          ))}
          {Array.from({ length: offset + days }, (_, i) => {
            if (i < offset)
              return (
                <div
                  key={i}
                  className="border-r border-t border-border bg-muted/20"
                />
              );
            const number = i - offset + 1;
            const date = month + '-' + String(number).padStart(2, '0');
            const day = dayFor(date);
            return (
              <button
                key={date}
                aria-pressed={date === selected}
                aria-label={
                  date +
                  ', ' +
                  day.events.length +
                  ' events, ' +
                  coverageLabels[day.coverageStatus]
                }
                onClick={() => setSelected(date)}
                className={
                  'min-h-14 border-r border-t border-border p-1 text-left text-xs hover:bg-muted/40 sm:min-h-20 sm:p-2 ' +
                  (date === selected
                    ? 'bg-primary/15 ring-1 ring-inset ring-primary'
                    : '')
                }
              >
                <span className="block font-semibold">{number}</span>
                {!!day.events.length && (
                  <span className="text-primary">
                    {day.events.length}
                    <span className="hidden sm:inline"> events</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Panel>
      <Panel title={selected} note={coverageLabels[selectedDay.coverageStatus]}>
        <div className="space-y-3">
          {selectedDay.events.map((event) => (
            <EventDetail key={event.event_id} event={event} {...actions} />
          ))}
          {!selectedDay.events.length && (
            <p className="text-sm text-muted-foreground">
              {selectedDay.coverageStatus === 'verified'
                ? 'Confirmed non-news day.'
                : 'No news is recorded for this date.'}
            </p>
          )}
        </div>
      </Panel>
    </div>
  );
}

function Database({
  events,
  ...actions
}: EventActions & { events: NewsEvent[] }) {
  const [query, setQuery] = useState('');
  const [currency, setCurrency] = useState('');
  const [verification, setVerification] = useState('');
  const [page, setPage] = useState(0);
  const [opened, setOpened] = useState('');
  const rows = events
    .filter(
      (event) =>
        (!currency || event.currency === currency) &&
        (!verification || event.timestamp_status === verification) &&
        [
          event.event_name,
          event.event_category,
          event.data_source,
          event.release_date,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .reverse();
  const lastPage = Math.max(0, Math.ceil(rows.length / 15) - 1);
  const open = rows.find((event) => event.event_id === opened);
  return (
    <Panel
      title="Economic event database"
      note="Search the calendar and inspect release values, sources and timestamps."
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <Field label="Search events">
          <input
            type="search"
            className={inputClass}
            placeholder="Name, date, category or source"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </Field>
        <Field label="Currency">
          <select
            className={inputClass}
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All currencies</option>
            <option>GBP</option>
            <option>USD</option>
          </select>
        </Field>
        <Field label="Timestamp verification">
          <select
            className={inputClass}
            value={verification}
            onChange={(e) => {
              setVerification(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All timestamps</option>
            {Object.entries(timestampLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div
        className="overflow-x-auto rounded-md border border-border"
        aria-label="Economic event search results"
      >
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/40">
            <tr>
              {['Date', 'Manila time', 'Currency', 'Event', 'Verification'].map(
                (name) => (
                  <th scope="col" className={cell} key={name}>
                    {name}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * 15, (page + 1) * 15).map((event) => (
              <tr key={event.event_id} className="border-b last:border-b-0">
                <td className={cell}>{event.release_date}</td>
                <td className={cell}>
                  {localTime(event.release_timestamp_asia_manila)}
                </td>
                <td className={cell}>{event.currency}</td>
                <td className={cell}>
                  <button
                    className="text-left font-medium text-primary hover:underline"
                    aria-expanded={opened === event.event_id}
                    onClick={() =>
                      setOpened(opened === event.event_id ? '' : event.event_id)
                    }
                  >
                    {event.event_name}
                  </button>
                </td>
                <td className={cell}>
                  {timestampLabels[event.timestamp_status]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="my-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span aria-live="polite">
          {count(rows.length)} events · Page {page + 1} of {lastPage + 1}
        </span>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page === lastPage}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
      {open && <EventDetail event={open} {...actions} />}
    </Panel>
  );
}

export default function NewsIntelligence({
  backtests,
  loading,
  unavailable,
}: {
  backtests: Parameters<typeof researchTrades>[0];
  loading: boolean;
  unavailable: boolean;
}) {
  const [tab, setTab] = useState<Tab>('Overview');
  const [data, setData] = useState<NewsData | null>(null);
  const [error, setError] = useState('');
  const [needsImport, setNeedsImport] = useState(false);
  const [browserCopy, setBrowserCopy] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [importing, setImporting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [range, setRange] = useState<DateRange>(allDates);
  const [strategy, setStrategy] = useState<ResearchStrategy>('combined');
  const [announcement, setAnnouncement] = useState('');
  const [eventId, setEventId] = useState('');
  const [rules, setRules] = useState(initialRules);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/research/news', {
          signal: controller.signal,
        });
        const body = await response.json();
        if (controller.signal.aborted) return;
        if (body.code === 'news_file_missing') {
          setNeedsImport(true);
          let stored: string | null = null;
          try {
            stored = localStorage.getItem(localNewsKey);
          } catch {
            // Storage can be disabled while the current session can still import.
          }
          if (stored) {
            setData({
              events: parseNewsExport(stored),
              coverage: acquiredCoverage,
            });
            setBrowserCopy(true);
          }
          return;
        }
        if (!response.ok)
          throw new Error(
            body.error ?? 'Could not load the economic calendar.',
          );
        setData(body as NewsData);
      } catch (failure) {
        if (!controller.signal.aborted)
          setError(
            failure instanceof Error
              ? failure.message
              : 'Could not load the economic calendar.',
          );
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);
  async function importFile(file: File) {
    setImporting(true);
    setError('');
    setStorageNotice('');
    try {
      if (file.size > 3_000_000)
        throw new Error('Choose the full GBPUSD JSON export under 3 MB.');
      const events = parseNewsExport(await file.text());
      if (
        events.length !== 1607 ||
        events.filter((event) => event.within_trading_session === true)
          .length !== 108
      ) {
        throw new Error(
          'Choose gbpusd_high_impact_2023_present.json, the full 1,607-event export.',
        );
      }
      try {
        localStorage.setItem(localNewsKey, JSON.stringify(events));
      } catch {
        setStorageNotice(
          'Browser storage is unavailable. The import will last until you leave or reload this page.',
        );
      }
      setData({ events, coverage: acquiredCoverage });
      setBrowserCopy(true);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not read this file.',
      );
    } finally {
      setImporting(false);
    }
  }
  const calendar = useMemo(
    () => newsCalendar(data?.events ?? [], data?.coverage),
    [data],
  );
  const options = useMemo(
    () => [...new Set(data?.events.map(announcementKey))].sort(),
    [data],
  );
  const trades = useMemo(
    () =>
      matchByDate(
        researchTrades(backtests, range),
        (item) => item.date,
        calendar,
      ),
    [backtests, range, calendar],
  );
  const researchTab = tab === 'Performance' || tab === 'Exclusion simulator';
  const badRange = range.from && range.to && range.from > range.to;
  const actions: EventActions = {
    analyze: (event) => {
      setAnnouncement(announcementKey(event));
      setEventId(event.event_id);
      setTab('Performance');
    },
    exclude: (event) => {
      setRules((previous) => ({ ...previous, eventId: event.event_id }));
      setTab('Exclusion simulator');
    },
  };
  return (
    <div className="space-y-5">
      <header className="rounded-xl border border-border bg-card p-5 sm:p-7">
        <p className="mb-2 text-sm text-primary">GBPUSD research</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          News Intelligence
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Historical economic releases and their overlap with your 5M and 15M
          backtests.
        </p>
      </header>
      {needsImport && !data ? (
        <Panel
          title="Import historical news"
          note="Choose gbpusd_high_impact_2023_present.json from Downloads/GBPUSD_News_Data. The file remains in this browser."
        >
          <div className="max-w-xl">
            <Field label="GBPUSD news JSON">
              <input
                type="file"
                accept=".json,application/json"
                disabled={importing}
                className={inputClass + ' py-2'}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (file) void importFile(file);
                }}
              />
            </Field>
            {error && (
              <p className="mt-2 text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            {importing && <output>Validating historical events…</output>}
          </div>
        </Panel>
      ) : error ? (
        <Panel title="Economic news unavailable">
          <p role="alert">{error}</p>
          <Button
            className="mt-3"
            variant="outline"
            onClick={() => {
              setError('');
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </Button>
        </Panel>
      ) : !data ? (
        <output>Loading historical economic releases…</output>
      ) : (
        <>
          {browserCopy && tab === 'Overview' && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <p>
                {storageNotice || 'Historical dataset saved in this browser.'}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  try {
                    localStorage.removeItem(localNewsKey);
                  } catch {
                    // The browser may have disabled persistent storage.
                  }
                  setData(null);
                  setBrowserCopy(false);
                  setStorageNotice('');
                  setTab('Overview');
                }}
              >
                Remove browser copy
              </Button>
            </div>
          )}
          <fieldset
            className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-2"

            aria-label="News research views"
          >
            {tabs.map((name) => (
              <Button
                key={name}
                variant={tab === name ? 'secondary' : 'ghost'}
                aria-pressed={tab === name}
                size="sm"
                onClick={() => setTab(name)}
              >
                {name}
              </Button>
            ))}
          </fieldset>
          {tab === 'Overview' && <Summary {...data} />}
          {tab === 'Calendar' && (
            <Calendar events={data.events} dayFor={calendar} {...actions} />
          )}
          {tab === 'Event database' && (
            <Database events={data.events} {...actions} />
          )}
          {researchTab && (
            <>
              <Panel
                title="Backtest sample"
                note="Backtests are matched by Manila date. Reliable entry times are unavailable. For same-day trades, drawdown and streaks follow the order entries were saved."
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Strategy">
                    <select
                      className={inputClass}
                      value={strategy}
                      onChange={(e) =>
                        setStrategy(e.target.value as ResearchStrategy)
                      }
                    >
                      {Object.entries(strategyLabels).map(([value, label]) => (
                        <option value={value} key={value}>
                          {label}
                        </option>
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
                      onChange={(e) =>
                        setRange({ ...range, to: e.target.value })
                      }
                    />
                  </Field>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  A small sample is fewer than 30 trades. Entries without a
                  recorded R result are excluded.
                </p>
              </Panel>
              {unavailable ? (
                <p role="alert">
                  Backtest history could not be loaded. Retry using the
                  workspace banner.
                </p>
              ) : loading ? (
                <output>Loading saved backtests…</output>
              ) : badRange ? (
                <p role="alert">
                  Choose a start date on or before the end date.
                </p>
              ) : tab === 'Performance' ? (
                <NewsPerformance
                  trades={trades}
                  options={options}
                  announcement={announcement}
                  setAnnouncement={(name) => {
                    setAnnouncement(name);
                    setEventId('');
                  }}
                  event={data.events.find(
                    (event) => event.event_id === eventId,
                  )}
                  strategy={strategy}
                />
              ) : (
                <NewsSimulator
                  trades={trades}
                  options={options}
                  events={data.events}
                  rules={rules}
                  setRules={setRules}
                  strategy={strategy}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
