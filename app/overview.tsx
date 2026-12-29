'use client';

import Image from 'next/image';
import { ChevronDown } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { DayPicker } from 'react-day-picker';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  allDates,
  inDateRange,
  monthlyNet,
  periodRange,
  performanceStats,
  type DateRange,
} from '@/lib/journal-analytics';
import OverviewEquity from './overview-equity';
import './overview.css';

export type OverviewEntry = {
  id: string;
  date: string;
  resultR: number;
  won: boolean;
  timeframe: string;
  images: { url: string; label: string }[];
};

type Preview = OverviewEntry['images'][number];
type Source = 'live' | 'backtests';
const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function tone(value: number) {
  return value > 0 ? 'profit' : value < 0 ? 'loss' : 'flat';
}

function dateFromText(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const utc = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(+utc) || !utc.toISOString().startsWith(value))
    return undefined;
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

function dateText(date: Date | undefined) {
  if (!date) return '';
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function OverviewDateFilter({
  value,
  onChange,
  earliest,
  latest,
  today,
  formatDate,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
  earliest?: string;
  latest?: string;
  today: string;
  formatDate: (date: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [month, setMonth] = useState(() => dateFromText(latest ?? today)!);
  const from = dateFromText(draft.from);
  const to = dateFromText(draft.to);
  const invalid = Boolean(
    (draft.from && !from) ||
    (draft.to && !to) ||
    (draft.to && draft.from > draft.to),
  );
  const label =
    value.from && value.to
      ? value.from === value.to
        ? formatDate(value.from)
        : formatDate(value.from) + ' – ' + formatDate(value.to)
      : value.from
        ? 'From ' + formatDate(value.from)
        : value.to
          ? 'Through ' + formatDate(value.to)
          : 'All time';
  const presets = [
    { label: 'All time', range: allDates },
    { label: '1 month', range: periodRange(today, '1m') },
    { label: '3 months', range: periodRange(today, '3m') },
    { label: '6 months', range: periodRange(today, '6m') },
    { label: 'This year', range: periodRange(today, 'ytd') },
  ];
  function apply(range: DateRange) {
    onChange(range);
    setOpen(false);
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraft(value);
          setMonth(dateFromText(value.to || value.from || latest || today)!);
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger
        className="overview-date-trigger"
        aria-label={'Date range, ' + label}
      >
        <span>{label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="overview-date-popover"
      >
        <PopoverTitle>Date range</PopoverTitle>
        <div className="overview-date-presets" aria-label="Date presets">
          {presets.map(({ label: preset, range }) => (
            <button
              key={preset}
              type="button"
              aria-pressed={range.from === value.from && range.to === value.to}
              onClick={() => apply(range)}
            >
              {preset}
            </button>
          ))}
        </div>
        <div className="overview-date-fields">
          <label>
            From
            <input
              type="text"
              autoComplete="off"
              placeholder="YYYY-MM-DD"
              value={draft.from}
              onChange={(event) =>
                setDraft({ ...draft, from: event.target.value })
              }
            />
          </label>
          <label>
            Through
            <input
              type="text"
              autoComplete="off"
              placeholder="YYYY-MM-DD"
              value={draft.to}
              onChange={(event) =>
                setDraft({ ...draft, to: event.target.value })
              }
            />
          </label>
        </div>
        <DayPicker
          className="overview-calendar"
          mode="range"
          month={month}
          onMonthChange={setMonth}
          captionLayout="dropdown"
          startMonth={
            new Date(Math.min(2023, Number((earliest ?? today).slice(0, 4))), 0)
          }
          endMonth={
            new Date(
              Math.max(
                Number(today.slice(0, 4)),
                Number((latest ?? today).slice(0, 4)),
              ),
              11,
            )
          }
          selected={from ? { from, to } : undefined}
          onSelect={(range) =>
            setDraft({ from: dateText(range?.from), to: dateText(range?.to) })
          }
        />
        {invalid && (
          <p className="overview-date-error" role="alert">
            Use YYYY-MM-DD and put the earlier date first.
          </p>
        )}
        <button
          type="button"
          className="overview-action"
          disabled={invalid}
          onClick={() => apply(draft)}
        >
          Apply dates
        </button>
      </PopoverContent>
    </Popover>
  );
}

function TradeStrip({
  entries,
  isLive,
  formatDate,
  formatR,
}: {
  entries: OverviewEntry[];
  isLive: boolean;
  formatDate: (date: string) => string;
  formatR: (result: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [keyboard, setKeyboard] = useState<number | null>(null);
  const [focus, setFocus] = useState(0);
  const [anchor, setAnchor] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLFieldSetElement>(null);
  const selected = hover ?? keyboard ?? picked;
  const entry = selected === null ? undefined : entries[selected];
  const image = entry?.images[0];
  const scale = Math.max(1, ...entries.map(({ resultR }) => Math.abs(resultR)));
  function positionPreview(target: HTMLButtonElement) {
    const bounds = container.current?.getBoundingClientRect();
    if (!bounds) return;
    const item = target.getBoundingClientRect();
    setAnchor(item.left - bounds.left + item.width / 2);
  }
  function show(index: number, target: HTMLButtonElement, pin = false) {
    positionPreview(target);
    if (pin) {
      setPicked((previous) => (previous === index ? null : index));
      setHover(null);
    } else {
      setHover(index);
    }
  }
  function travel(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'Escape') {
      setPicked(null);
      setHover(null);
      setKeyboard(null);
      return;
    }
    const next = (
      {
        ArrowLeft: Math.max(0, index - 1),
        ArrowRight: Math.min(entries.length - 1, index + 1),
        Home: 0,
        End: entries.length - 1,
      } as Record<string, number>
    )[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = track.current?.children[next] as
      | HTMLButtonElement
      | undefined;
    target?.focus();
  }
  return (
    <section
      className="overview-section"
      aria-labelledby="overview-strip-title"
    >
      <header className="overview-section-heading">
        <h2 id="overview-strip-title">Trade history</h2>
        <span>
          {entries.length} {isLive ? 'closed trades' : 'backtests'}
        </span>
      </header>
      <div ref={container} className="overview-strip">
        {entry && (
          <div
            className="overview-strip-preview"
            role="tooltip"
            id="overview-trade-tooltip"
            style={{
              left:
                'clamp(var(--preview-half), ' +
                anchor +
                'px, 100% - var(--preview-half))',
            }}
          >
            <div className="overview-strip-preview-label">
              <time dateTime={entry.date}>{formatDate(entry.date)}</time>
              <span data-result={tone(entry.resultR)}>
                {formatR(entry.resultR)}
              </span>
            </div>
            {image ? (
              <div className="overview-chart-photo">
                <Image
                  src={image.url}
                  alt={image.label}
                  fill
                  unoptimized
                  sizes="270px"
                />
              </div>
            ) : (
              <p>No screenshot saved.</p>
            )}
          </div>
        )}
        <div
          className="overview-strip-scroll"
          onScroll={(event) => {
            if (selected === null) return;
            const bar = track.current?.children[selected] as
              | HTMLButtonElement
              | undefined;
            if (!bar) return;
            const area = event.currentTarget.getBoundingClientRect();
            const bounds = bar.getBoundingClientRect();
            if (
              keyboard === selected ||
              (bounds.right > area.left && bounds.left < area.right)
            ) {
              positionPreview(bar);
            } else {
              setPicked(null);
              setHover(null);
            }
          }}
        >
          <fieldset
            ref={track}
            aria-label="Trade results in date order. Use the left and right arrow keys to inspect."
            className="overview-strip-track"
            style={{
              gridTemplateColumns:
                'repeat(' + entries.length + ', minmax(0, 1fr))',
              minWidth: entries.length * 3,
            }}
          >
            {entries.map(({ id, resultR, date, timeframe }, index) => (
              <button
                key={id}
                type="button"
                className="overview-strip-bar"
                data-result={tone(resultR)}
                data-selected={selected === index}
                tabIndex={focus === index ? 0 : -1}
                aria-label={
                  formatDate(date) + ', ' + timeframe + ', ' + formatR(resultR)
                }
                aria-describedby={
                  selected === index ? 'overview-trade-tooltip' : undefined
                }
                onPointerEnter={(event) => {
                  if (event.pointerType !== 'touch')
                    show(index, event.currentTarget);
                }}
                onPointerLeave={() => setHover(null)}
                onBlur={(event) => {
                  if (!track.current?.contains(event.relatedTarget)) {
                    setPicked(null);
                    setHover(null);
                    setKeyboard(null);
                  }
                }}
                onFocus={(event) => {
                  setFocus(index);
                  if (event.currentTarget.matches(':focus-visible')) {
                    positionPreview(event.currentTarget);
                    setKeyboard(index);
                  }
                }}
                onClick={(event) => show(index, event.currentTarget, true)}
                onKeyDown={(event) => travel(event, index)}
              >
                <span
                  style={{
                    height:
                      (resultR ? 6 + (22 * Math.abs(resultR)) / scale : 2) +
                      'px',
                  }}
                />
              </button>
            ))}
          </fieldset>
        </div>
        <p className="overview-strip-touch">
          Swipe for more trades. Tap a bar to inspect it.
        </p>
      </div>
    </section>
  );
}

function MonthlyHeatmap({
  entries,
  formatR,
}: {
  entries: OverviewEntry[];
  formatR: (result: number) => string;
}) {
  const results = monthlyNet(entries);
  const byMonth = new Map(results.map(({ month, net }) => [month, net]));
  const maximum = Math.max(1, ...results.map(({ net }) => Math.abs(net)));
  const first = Number(entries[0].date.slice(0, 4));
  const last = Number(entries[entries.length - 1].date.slice(0, 4));
  const years = Array.from(
    { length: last - first + 1 },
    (_, index) => last - index,
  );
  return (
    <section
      className="overview-section"
      aria-labelledby="overview-month-title"
    >
      <header className="overview-section-heading">
        <h2 id="overview-month-title">Monthly results</h2>
        <span>Net R by month</span>
      </header>
      <section
        className="overview-heatmap-scroll"
        aria-label="Monthly results table, scroll for more months"
      >
        <table
          className="overview-heatmap"
          aria-labelledby="overview-month-title"
        >
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Year</span>
              </th>
              {months.map((month) => (
                <th scope="col" key={month}>
                  {month}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <tr key={year}>
                <th scope="row">{year}</th>
                {months.map((month, index) => {
                  const net = byMonth.get(
                    year + '-' + String(index + 1).padStart(2, '0'),
                  );
                  return (
                    <td key={month}>
                      <span
                        className="overview-month-cell"
                        data-result={tone(net ?? 0)}
                        data-empty={net === undefined}
                        title={
                          month +
                          ' ' +
                          year +
                          ' · ' +
                          (net === undefined ? 'No trades' : formatR(net))
                        }
                        style={
                          net
                            ? {
                                backgroundColor:
                                  'color-mix(in srgb, currentColor ' +
                                  (8 + (14 * Math.abs(net)) / maximum) +
                                  '%, transparent)',
                              }
                            : undefined
                        }
                      >
                        {net === undefined ? '—' : formatR(net)}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}

export default function Overview({
  trades,
  backtests,
  openTrades,
  source,
  onSourceChange,
  loading,
  failed,
  today,
  formatDate,
  formatR,
  onOpenJournal,
  onOpenBacktests,
  onStartBacktest,
  onLogTrade,
  onScreenshot,
}: {
  trades: OverviewEntry[];
  backtests: OverviewEntry[];
  openTrades: number;
  source: Source;
  onSourceChange: (source: Source) => void;
  loading: boolean;
  failed: boolean;
  today: string;
  formatDate: (date: string) => string;
  formatR: (result: number, digits?: number) => string;
  onOpenJournal: () => void;
  onOpenBacktests: () => void;
  onStartBacktest: () => void;
  onLogTrade: () => void;
  onScreenshot: (preview: Preview) => void;
}) {
  const [range, setRange] = useState<DateRange>(allDates);
  const isLive = source === 'live';
  const records = isLive ? trades : backtests;
  const entries = useMemo(
    () => records.filter(({ date }) => inDateRange(date, range)),
    [records, range],
  );
  const stats = performanceStats(entries.map(({ resultR }) => resultR));
  const winRate = entries.length
    ? (entries.filter(({ won }) => won).length / entries.length) * 100
    : 0;
  const hasRange = Boolean(range.from || range.to);
  const hasResults = !loading && !failed && entries.length > 0;
  const filterKey = [source, range.from, range.to].join(':');

  useEffect(() => {
    const title = document.title;
    document.title = 'Overview · Potato Journal';
    return () => {
      document.title = title;
    };
  }, []);

  return (
    <div className="overview-page" aria-busy={loading}>
      <h1 className="sr-only">Overview</h1>
      <div className="overview-toolbar">
        <fieldset className="overview-sources" aria-label="Performance source">
          <button
            type="button"
            aria-pressed={isLive}
            onClick={() => onSourceChange('live')}
          >
            Live trading
          </button>
          <button
            type="button"
            aria-pressed={!isLive}
            onClick={() => onSourceChange('backtests')}
          >
            Backtesting
          </button>
        </fieldset>
        <div className="overview-tools">
          <OverviewDateFilter
            value={range}
            onChange={setRange}
            today={today}
            formatDate={formatDate}
            earliest={records[0]?.date}
            latest={records.at(-1)?.date}
          />
          <button
            type="button"
            className="overview-action"
            onClick={onLogTrade}
          >
            Add trade
          </button>
        </div>
      </div>
      <section
        className="overview-main"
        aria-label={isLive ? 'Live performance' : 'Backtest performance'}
      >
        <p className="overview-net-label">Net R</p>
        <p className="overview-net">{hasResults ? formatR(stats.net) : '—'}</p>
        <dl className="overview-metrics">
          <div>
            <dt>Win rate</dt>
            <dd>{hasResults ? winRate.toFixed(1) + '%' : '—'}</dd>
          </div>
          <div>
            <dt>Expectancy</dt>
            <dd>{hasResults ? formatR(stats.expectancy ?? 0, 2) : '—'}</dd>
          </div>
          <div>
            <dt>Max drawdown</dt>
            <dd>{hasResults ? stats.maxDrawdown.toFixed(1) + 'R' : '—'}</dd>
          </div>
        </dl>
        {hasResults ? (
          <OverviewEquity
            key={filterKey}
            entries={entries}
            formatDate={formatDate}
            formatR={formatR}
          />
        ) : (
          <div className="overview-empty">
            <h2 aria-live="polite">
              {loading
                ? 'Loading performance…'
                : failed
                  ? 'Performance unavailable'
                  : hasRange
                    ? 'No trades in this date range'
                    : isLive
                      ? 'No closed trades yet'
                      : 'No backtests yet'}
            </h2>
            {!loading &&
              !failed &&
              (hasRange ? (
                <button
                  type="button"
                  className="overview-link"
                  onClick={() => setRange(allDates)}
                >
                  Show all time
                </button>
              ) : (
                <>
                  <p>
                    {isLive
                      ? 'Close a live trade to start your equity curve.'
                      : 'Save a 5m or 15m result to start your equity curve.'}
                  </p>
                  <button
                    type="button"
                    className="overview-link"
                    onClick={isLive ? onOpenJournal : onStartBacktest}
                  >
                    {isLive ? 'Open journal' : 'Log a backtest'}
                  </button>
                </>
              ))}
          </div>
        )}
      </section>
      {hasResults && (
        <>
          <TradeStrip
            key={filterKey}
            entries={entries}
            isLive={isLive}
            formatDate={formatDate}
            formatR={formatR}
          />
          <MonthlyHeatmap entries={entries} formatR={formatR} />
          <section
            className="overview-section overview-recent"
            aria-labelledby="overview-recent-title"
          >
            <header className="overview-section-heading">
              <h2 id="overview-recent-title">
                {isLive ? 'Recent trades' : 'Recent backtests'}
              </h2>
              <button
                type="button"
                className="overview-link"
                onClick={isLive ? onOpenJournal : onOpenBacktests}
              >
                {isLive ? 'Open journal' : 'Open combined backtest'}
              </button>
            </header>
            <ul className="overview-recent-grid">
              {entries
                .slice(-5)
                .reverse()
                .map((entry) => (
                  <li key={entry.id}>
                    <div className="overview-recent-meta">
                      <div>
                        <time dateTime={entry.date}>
                          {formatDate(entry.date)}
                        </time>
                        <span>{entry.timeframe}</span>
                      </div>
                      <strong data-result={tone(entry.resultR)}>
                        {formatR(entry.resultR)}
                      </strong>
                    </div>
                    {entry.images.length ? (
                      <div className="overview-recent-images">
                        {entry.images.map(({ url, label }) => (
                          <button
                            type="button"
                            key={label}
                            className="overview-chart-photo"
                            aria-label={
                              'Enlarge ' + label + ', ' + formatDate(entry.date)
                            }
                            onClick={() => onScreenshot({ url, label })}
                          >
                            <Image
                              src={url}
                              alt={label}
                              fill
                              unoptimized
                              sizes="(min-width: 1024px) 45vw, 100vw"
                            />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="overview-no-photo">
                        No screenshot saved.
                      </div>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        </>
      )}
      <footer className="overview-footer">
        {isLive && openTrades > 0 && (
          <button
            type="button"
            className="overview-link"
            onClick={onOpenJournal}
          >
            {openTrades} {openTrades === 1 ? 'open trade' : 'open trades'}
          </button>
        )}
      </footer>
    </div>
  );
}
