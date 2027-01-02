'use client';

import Image from 'next/image';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pause,
  RotateCcw,
} from 'lucide-react';
import { landmarksReached } from '@/lib/city';
import {
  journalSetups,
  sessionTotals,
  type CausewayRecord,
  type JournalBalance,
} from '@/lib/causeway';
import {
  allDates,
  inDateRange,
  performanceStats,
  type DateRange,
} from '@/lib/journal-analytics';
import CausewayRoad from './causeway-road';
import { SessionLine } from './coast/session';
import { CoastCount, useCoastReveal } from './coast/motion';
import { CoastIcon } from './coast/icons';
import { CoastVehicle } from './coast/art';
import { CoastSunrise } from './coast/sunrise';
import { CoastWeather } from './coast/weather';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { CausewayBalanceForm } from './causeway-forms';
import WorkspaceDateFilter from './workspace-date-filter';

type Source = 'live' | 'backtests';
type Period = 'Month' | 'Quarter' | 'Year' | 'All time' | 'Custom';
type TradeFilter = 'All' | 'Winners' | 'Losers';
const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const monthName = new Intl.DateTimeFormat('en', {
  month: 'long',
  timeZone: 'UTC',
});
const dateName = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const monthTitle = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dayDate = (date: string) => new Date(date + 'T00:00:00Z');
const utcDate = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month, day));
const stringDate = (date: Date) => date.toISOString().slice(0, 10);
const fmtDate = (date: string) => dateName.format(dayDate(date));
const formatR = (result: number) =>
  result.toFixed(2).replace(/0$/, '').replace(/\.0$/, '') + 'R';
const signedR = (value: number) => (value > 0 ? '+' : '') + formatR(value);
const signedUsd = (value: number) =>
  (value > 0 ? '+' : '') + currency.format(value);
const tone = (value: number) =>
  value > 0 ? 'positive' : value < 0 ? 'negative' : 'neutral';
const periods: Period[] = ['Month', 'Quarter', 'Year', 'All time'];

function periodBounds(period: Period, anchor: string): DateRange {
  const date = dayDate(anchor);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const quarter = Math.floor(month / 3) * 3;
  if (period === 'All time' || period === 'Custom') return allDates;
  const start = period === 'Year' ? 0 : period === 'Quarter' ? quarter : month;
  const offset = period === 'Year' ? 12 : period === 'Quarter' ? 3 : 1;
  return {
    from: stringDate(new Date(Date.UTC(year, start, 1))),
    to: stringDate(new Date(Date.UTC(year, start + offset, 0))),
  };
}

function PerformanceBand({
  records,
  breakdown,
  live,
  openRisk,
  cap,
  cash,
  openCount,
}: {
  records: CausewayRecord[];
  breakdown: ReturnType<typeof sessionTotals>;
  live: boolean;
  openRisk: number | null;
  cap: number | null;
  cash: boolean;
  openCount: number;
}) {
  const closed = records.filter((record) => record.outcome !== null);
  const wins = closed.filter((record) => record.outcome === 'Win').length;
  const factor = performanceStats(
    closed.map((record) => (cash ? (record.usd ?? 0) : record.r)),
  );
  const grossWin = closed.reduce(
    (sum, record) => sum + Math.max(0, cash ? (record.usd ?? 0) : record.r),
    0,
  );
  const grossLoss = closed.reduce(
    (sum, record) => sum + Math.max(0, -(cash ? (record.usd ?? 0) : record.r)),
    0,
  );
  const magnitude = Math.max(grossWin, grossLoss, 1);
  const wonDays = breakdown.filter((day) => day.result > 0).length;
  const ratio = closed.length ? wins / closed.length : 0;
  const signs = breakdown.slice(-25);
  const riskFraction = live
    ? (openRisk ?? 0) / (cap ?? Math.max(1, openRisk ?? 1))
    : factor.maxDrawdown /
      Math.max(1, Math.abs(factor.net) + factor.maxDrawdown);
  return (
    <section className="causeway-band" aria-label="Key figures">
      <div className="causeway-stat">
        <header>
          <span>Trades won</span>
          <strong>
            <CoastCount>
              {closed.length ? Math.round(ratio * 100) + '%' : '—'}
            </CoastCount>
          </strong>
        </header>
        <div className="causeway-ticks" aria-hidden="true">
          {Array.from({ length: 32 }, (_, i) => (
            <i
              key={i}
              data-tone={i < Math.round(32 * ratio) ? 'positive' : 'neutral'}
              style={{ ['--i' as string]: i }}
            />
          ))}
        </div>
        <small>
          {closed.length
            ? wins + ' of ' + closed.length + ' closed trades'
            : 'No closed trades in this period'}
        </small>
      </div>
      <div className="causeway-stat">
        <header>
          <span>Profit factor</span>
          <strong>
            <CoastCount>
              {factor.profitFactor === null
                ? '—'
                : Number.isFinite(factor.profitFactor)
                  ? factor.profitFactor.toFixed(2)
                  : '∞'}
            </CoastCount>
          </strong>
        </header>
        <div className="causeway-factor" aria-hidden="true">
          <i
            data-tone="positive"
            style={{ width: (grossWin / magnitude) * 100 + '%' }}
          />
          <i
            data-tone="negative"
            style={{ width: (grossLoss / magnitude) * 100 + '%' }}
          />
        </div>
        <small>
          {(cash ? currency.format(grossWin) : formatR(grossWin)) +
            ' won · ' +
            (cash ? currency.format(grossLoss) : formatR(grossLoss)) +
            ' lost'}
        </small>
      </div>
      <div className="causeway-stat">
        <header>
          <span>Green days</span>
          <strong>
            <CoastCount>
              {breakdown.length ? wonDays + ' of ' + breakdown.length : '—'}
            </CoastCount>
          </strong>
        </header>
        <div className="causeway-days" aria-hidden="true">
          {signs.map(({ date, result }, i) => (
            <i
              key={date}
              data-tone={tone(result)}
              style={{ ['--i' as string]: i }}
            />
          ))}
        </div>
        <small>
          {breakdown.length > signs.length
            ? 'Latest ' + signs.length + ' active days'
            : 'Trading days, in order'}
        </small>
      </div>
      <div className="causeway-gauge-stat">
        <div className="causeway-gauge" aria-hidden="true">
          <svg viewBox="0 0 100 64">
            <path
              d="M8 53a42 42 0 0 1 84 0"
              stroke="#5c4588"
              fill="none"
              strokeWidth="8"
            />
            <path
              d="M8 53a42 42 0 0 1 84 0"
              pathLength="100"
              stroke="#ffcd70"
              fill="none"
              strokeWidth="8"
              strokeDasharray={Math.min(100, riskFraction * 100) + ' 100'}
              className="coast-gauge-fill"
            />
            <path
              className="coast-needle coast-only"
              d="M47.500 53L50 17L52.500 53Z"
              fill="#fff4ee"
              style={{
                ['--turn' as string]:
                  Math.min(1, Math.max(0, riskFraction)) * 180 - 90 + 'deg',
              }}
            />
            <circle cx="50" cy="53" r="3.5" fill="#fff1d9" />
          </svg>
        </div>
        <div>
          <span>{live ? 'Open risk' : 'Max drawdown'}</span>
          <strong>
            {live
              ? openRisk === null
                ? '—'
                : openRisk.toFixed(1) + '%'
              : closed.length
                ? formatR(factor.maxDrawdown)
                : '—'}
          </strong>
          <small>
            {live
              ? openRisk === null
                ? openCount
                  ? 'Needs balance and trade sizing'
                  : 'No open positions'
                : cap === null
                  ? openCount + ' open positions'
                  : 'Your cap is ' + cap + '%'
              : 'Peak to trough'}
          </small>
        </div>
      </div>
    </section>
  );
}

function Comparison({
  trades,
  backtests,
  range,
  openBacktests,
  coast,
}: {
  coast: boolean;
  trades: CausewayRecord[];
  backtests: CausewayRecord[];
  range: DateRange;
  openBacktests: () => void;
}) {
  const groups = [
    trades.filter(
      (record) => record.outcome !== null && inDateRange(record.date, range),
    ),
    backtests.filter(
      (record) => record.timeframe === '5m' && inDateRange(record.date, range),
    ),
    backtests.filter(
      (record) => record.timeframe === '15m' && inDateRange(record.date, range),
    ),
  ];
  const setups = journalSetups.filter((setup) =>
    groups.some((records) => records.some((record) => record.setup === setup)),
  );
  const rows = [null, ...setups].map((setup) => ({
    label: setup ?? 'All trades',
    figures: groups.map((records) => {
      const sample = setup
        ? records.filter((record) => record.setup === setup)
        : records;
      return {
        count: sample.length,
        average: performanceStats(sample.map((record) => record.r)).expectancy,
      };
    }),
  }));
  const limit = Math.max(
    1,
    ...rows.flatMap(({ figures }) =>
      figures.map(({ average }) => Math.abs(average ?? 0)),
    ),
  );
  return (
    <section
      className="causeway-section"
      id="causeway-backtests"
      data-coast-reveal=""
    >
      <div className="causeway-heading">
        <div>
          <h2>Live vs. backtests</h2>
          <p>
            Average R per closed trade
            {setups.length
              ? ', grouped by setup where recorded.'
              : coast
                ? '.'
                : '. Tag trades and backtests to compare individual setups.'}
          </p>
        </div>
        <button
          className="causeway-text-button"
          type="button"
          onClick={openBacktests}
        >
          Open backtests <ArrowUpRight size={15} />
        </button>
      </div>
      <div className="causeway-compare">
        {rows.map(({ label, figures }) => (
          <div className="causeway-comparison-row" key={label}>
            <h3>{label}</h3>
            <div>
              {figures.map(({ average, count }, index) => (
                <div
                  className="causeway-bar-row"
                  key={index}
                  data-series={index}
                >
                  <span>{['Live', '5m backtest', '15m backtest'][index]}</span>
                  <div className="causeway-bar-track" aria-hidden="true">
                    {average !== null && (
                      <i
                        style={{
                          width: (Math.abs(average) / limit) * 50 + '%',
                          [average < 0 ? 'right' : 'left']: '50%',
                        }}
                      />
                    )}
                    {coast && average !== null && (
                      <svg
                        className="coast-lane-vehicle"
                        viewBox="-64 -70 128 86"
                        aria-hidden="true"
                        style={{ left: 50 + (average / limit) * 50 + '%' }}
                      >
                        <CoastVehicle
                          name={
                            index === 0 ? 'car' : index === 1 ? 'boat' : 'sail'
                          }
                        />
                      </svg>
                    )}
                  </div>
                  <strong>{average === null ? '—' : signedR(average)}</strong>
                  <small>
                    {count} {count === 1 ? 'trade' : 'trades'}
                  </small>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function CausewayCalendar({
  records,
  anchor,
  unit,
  onPick,
  showScreenshot,
  coast,
}: {
  coast: boolean;
  showScreenshot: (image: { url: string; label: string }) => void;
  records: CausewayRecord[];
  anchor: string;
  unit: 'r' | 'usd';
  onPick: (record: CausewayRecord) => void;
}) {
  const [month, setMonth] = useState(anchor.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(null);
  const date = dayDate(month + '-01');
  const year = date.getUTCFullYear();
  const monthIndex = date.getUTCMonth();
  const start = utcDate(year, monthIndex, 1 - ((date.getUTCDay() + 6) % 7));
  const monthDays = sessionTotals(
    records.filter((record) => record.date.startsWith(month)),
    unit,
  );
  const daily = new Map(monthDays.map((day) => [day.date, day]));
  const weekends = monthDays.some(({ date: day }) =>
    [0, 6].includes(dayDate(day).getUTCDay()),
  );
  const names = weekends
    ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const weeks = Array.from(
    {
      length: Math.ceil(
        (((date.getUTCDay() + 6) % 7) +
          utcDate(year, monthIndex + 1, 0).getUTCDate()) /
          7,
      ),
    },
    (_, w) =>
      names.map((_, x) =>
        stringDate(new Date(+start + (w * 7 + x) * 86400000)),
      ),
  );
  const fmt = unit === 'usd' ? signedUsd : signedR;
  const picked = selected ? daily.get(selected) : undefined;
  function shift(amount: number) {
    setMonth(
      stringDate(new Date(Date.UTC(year, monthIndex + amount, 1))).slice(0, 7),
    );
    setSelected(null);
  }
  return (
    <section
      className="causeway-section"
      id="causeway-calendar"
      data-coast-reveal=""
    >
      <div className="causeway-heading">
        <div>
          <h2>{monthName.format(date)}, day by day</h2>
          <p>
            {monthDays.length
              ? 'Best day ' +
                fmt(Math.max(...monthDays.map(({ result }) => result))) +
                ' · Worst day ' +
                fmt(Math.min(...monthDays.map(({ result }) => result)))
              : 'No closed trades in this month.'}
          </p>
        </div>
        <div className="causeway-switches">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => shift(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <span>{monthTitle.format(date)}</span>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => shift(1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="causeway-calendar-wrap">
        {coast && <CoastSunrise />}
        <table className="causeway-calendar">
          <thead>
            <tr>
              {names.map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
              <th scope="col">Week</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => {
              const active = week.filter((day) => daily.has(day));
              const net = active.reduce(
                (sum, day) => sum + (daily.get(day)?.result ?? 0),
                0,
              );
              return (
                <tr key={week[0]}>
                  {week.map((day) => {
                    const result = daily.get(day);
                    return (
                      <td key={day} data-outside={!day.startsWith(month)}>
                        {result ? (
                          <button
                            type="button"
                            aria-label={
                              fmtDate(day) + ' · ' + fmt(result.result)
                            }
                            aria-pressed={selected === day}
                            onClick={() => setSelected(day)}
                            data-tone={tone(result.result)}
                            data-coast-net={result.result}
                          >
                            <span>{Number(day.slice(-2))}</span>
                            <CoastWeather value={result.result} />
                            <strong>{fmt(result.result)}</strong>
                          </button>
                        ) : (
                          <span>{Number(day.slice(-2))}</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="causeway-week" data-tone={tone(net)}>
                    {active.length ? fmt(net) : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {picked && !coast && (
        <div className="causeway-day-review">
          <h3>{fmtDate(picked.date)}</h3>
          {picked.entries.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="causeway-text-button"
              onClick={() => onPick(entry)}
            >
              {entry.setup ?? entry.timeframe + ' trade'}
              <span>{signedR(entry.r)}</span>
            </button>
          ))}
        </div>
      )}
      {coast && picked && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}
        >
          <DialogContent className="coast-day-review max-h-[88dvh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>{fmtDate(picked.date)}</DialogTitle>
              <DialogDescription>
                {picked.entries.length}{' '}
                {picked.entries.length === 1 ? 'entry' : 'entries'} ·{' '}
                {fmt(picked.result)} total
              </DialogDescription>
            </DialogHeader>
            {picked.entries.map((entry) => (
              <article key={entry.id}>
                <button
                  type="button"
                  className="causeway-text-button"
                  onClick={() => {
                    setSelected(null);
                    onPick(entry);
                  }}
                >
                  {entry.setup ?? entry.timeframe + ' trade'} ·{' '}
                  {signedR(entry.r)}
                </button>
                {entry.images?.map((image) => (
                  <button
                    type="button"
                    className="coast-day-image"
                    key={image.label}
                    aria-label={'Open ' + image.label}
                    onClick={() => showScreenshot(image)}
                  >
                    <Image
                      src={image.url}
                      alt={image.label}
                      width={768}
                      height={432}
                      unoptimized
                    />
                  </button>
                ))}
                {!entry.images?.length && <p>No screenshot saved</p>}
              </article>
            ))}
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}

export default function CausewayDashboard({
  userEmail,
  coast = false,
  trades,
  backtests,
  source,
  setSource,
  today,
  loading,
  failed,
  initialBalance,
  openBacktests,
  openJournal,
  openTrade,
  completeTrade,
  showScreenshot,
  saved,
  notice,
  message,
  ready = false,
}: {
  /** Trades and backtests are both loaded, so the city can count them. */
  ready?: boolean;
  /** One line that matters today, if there is one. */
  notice?: ReactNode;
  /** The note in the water under the bridge. */
  message?: ReactNode;
  userEmail: string;
  coast?: boolean;
  trades: CausewayRecord[];
  backtests: CausewayRecord[];
  source: Source;
  setSource: (next: Source) => void;
  today: string;
  loading: boolean;
  failed: boolean;
  initialBalance: JournalBalance;
  openBacktests: () => void;
  openJournal: () => void;
  openTrade: () => void;
  completeTrade: (id: string) => void;
  showScreenshot: (image: { url: string; label: string }) => void;
  saved: () => Promise<void>;
}) {
  const [period, setPeriod] = useState<Period>('Month');
  const [custom, setCustom] = useState<DateRange>(allDates);
  const [filter, setFilter] = useState<TradeFilter>('All');
  const [selected, setSelected] = useState<string | null>(null);
  const [replay, setReplay] = useState(0);
  const page = useRef<HTMLDivElement>(null);
  useCoastReveal(page);
  const pauseReplay = useCallback(() => setReplay(0), []);
  const [balance, setBalance] = useState(initialBalance);
  const [editingBalance, setEditingBalance] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [savingSetup, setSavingSetup] = useState(false);
  const saves = trades.length + backtests.length;
  const landmarks = useMemo(
    () => landmarksReached(trades, backtests),
    [trades, backtests],
  );
  const live = source === 'live';
  const all = live ? trades : backtests;
  const anchor =
    all
      .map(({ date }) => date)
      .sort()
      .at(-1) ?? today;
  const range = period === 'Custom' ? custom : periodBounds(period, anchor);
  const records = all.filter(({ date }) => inDateRange(date, range));
  const afterBalance = trades.filter(
    (entry) => entry.outcome !== null && entry.date >= balance.startDate,
  );
  const canUseUsd =
    live &&
    balance.startingBalance !== null &&
    !!balance.startDate &&
    !!afterBalance.length &&
    (!range.to || range.to >= balance.startDate) &&
    afterBalance.every(({ usd }) => usd != null);
  const unit = canUseUsd ? 'usd' : 'r';
  const chartRecords = canUseUsd
    ? records.filter((entry) => entry.date >= balance.startDate)
    : records;
  const breakdown = sessionTotals(chartRecords, unit);
  const starting =
    (canUseUsd ? (balance.startingBalance ?? 0) : 0) +
    all.reduce((sum, record) => {
      if (
        record.outcome === null ||
        !range.from ||
        record.date >= range.from ||
        (canUseUsd && record.date < balance.startDate)
      )
        return sum;
      return sum + (canUseUsd ? (record.usd ?? 0) : record.r);
    }, 0);
  const dailyR =
    unit === 'usd' && coast
      ? new Map(
          sessionTotals(chartRecords, 'r').map(({ date, result }) => [
            date,
            result,
          ]),
        )
      : null;
  const days: {
    date: string;
    result: number;
    total: number;
    weatherR: number;
  }[] = [];
  for (const { date, result } of breakdown) {
    days.push({
      date,
      result,
      total: (days.at(-1)?.total ?? starting) + result,
      weatherR: dailyR?.get(date) ?? result,
    });
  }
  const equity = days.at(-1)?.total ?? starting;
  const periodNet = Math.round((equity - starting) * 100) / 100;
  const dollars = unit === 'usd';
  const fmt = dollars ? (value: number) => currency.format(value) : formatR;
  const fmtChange = dollars ? signedUsd : signedR;
  const periodName =
    period === 'Month'
      ? monthName.format(dayDate(anchor))
      : period === 'Quarter'
        ? 'This quarter'
        : period === 'Year'
          ? anchor.slice(0, 4)
          : period === 'Custom'
            ? 'This period'
            : 'All-time equity';
  const title = loading
    ? 'Loading your journal'
    : failed
      ? 'Journal unavailable'
      : !days.length
        ? live
          ? 'Your next trade starts here'
          : 'Your backtests start here'
        : periodNet === 0
          ? periodName + ' is flat'
          : periodName +
            ' is ' +
            (periodNet > 0 ? 'up ' : 'down ') +
            fmt(Math.abs(periodNet));
  const open = trades.filter(({ outcome }) => outcome === null);
  const currentBalance = canUseUsd
    ? (balance.startingBalance ?? 0) +
      afterBalance.reduce((sum, { usd }) => sum + (usd ?? 0), 0)
    : null;
  const openRisk =
    currentBalance &&
    currentBalance > 0 &&
    open.every(({ stopPips, lots }) => stopPips && lots)
      ? (open.reduce(
          (sum, { stopPips, lots }) => sum + (stopPips ?? 0) * (lots ?? 0) * 10,
          0,
        ) /
          currentBalance) *
        100
      : null;
  const visible = records
    .filter(
      ({ outcome }) =>
        filter === 'All' || outcome === (filter === 'Winners' ? 'Win' : 'Loss'),
    )
    .toSorted(
      (a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time),
    )
    .slice(0, 8);
  // Backtests are logged in R alone, so their column would only hold dashes.
  const showPips = live || visible.some(({ pips }) => pips != null);
  const detail =
    selected === null
      ? visible[0]
      : (all.find(({ id }) => id === selected) ?? visible[0]);
  const years = useMemo(
    () =>
      [...new Set(all.map(({ date }) => date.slice(0, 4)))].sort().reverse(),
    [all],
  );
  const sourceKey = [source, range.from, range.to, unit].join(':');

  async function tagTrade(setup: string) {
    if (!detail || savingSetup) return;
    setSavingSetup(true);
    setSetupError('');
    try {
      const form = new FormData();
      form.set('intent', 'setup');
      form.set('setup', setup);
      const response = await fetch('/api/trades/' + detail.id, {
        method: 'PATCH',
        body: form,
      });
      if (!response.ok) throw new Error('Could not save setup');
      await saved();
    } catch {
      setSetupError('Could not save the setup. Try again.');
    } finally {
      setSavingSetup(false);
    }
  }

  function review(entry: CausewayRecord) {
    setSelected(entry.id);
    document
      .getElementById('causeway-trades')
      ?.scrollIntoView({ block: 'start' });
  }

  return (
    <div className="causeway-dashboard" ref={page}>
      <section className="causeway-hero">
        <div className="causeway-hero-copy">
          <h1>{coast ? <CoastCount>{title}</CoastCount> : title}</h1>
          <p>
            {loading || failed
              ? 'GBPUSD · London session'
              : days.length
                ? dollars
                  ? currency.format(equity) +
                    ' estimated balance from recorded trades.'
                  : fmt(equity) +
                    ' cumulative · ' +
                    (live
                      ? 'GBPUSD live journal'
                      : 'GBPUSD 5m and 15m backtests')
                : live
                  ? 'Log or complete a trade to see it on your equity bridge.'
                  : 'Save a backtest to start plotting this period.'}
          </p>
          {coast && <SessionLine />}
          <div
            className="causeway-switches causeway-periods"
            aria-label="Equity date range"
          >
            {periods.map((item) => (
              <button
                type="button"
                key={item}
                aria-pressed={period === item}
                onClick={() => {
                  setPeriod(item);
                  setSelected(null);
                  setReplay(0);
                }}
              >
                {item}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                setReplay((current) => (coast && current ? 0 : current + 1))
              }
              disabled={!days.length}
            >
              {coast && replay ? (
                <>
                  <Pause size={14} aria-hidden="true" /> Pause
                </>
              ) : (
                <>
                  <CoastIcon name="Replay" fallback={<RotateCcw size={14} />} />{' '}
                  Replay
                </>
              )}
            </button>
          </div>
        </div>
        <CausewayRoad
          key={sourceKey}
          days={loading || failed ? [] : days}
          starting={starting}
          format={fmt}
          formatChange={fmtChange}
          replay={replay}
          onReplayEnd={pauseReplay}
          coast={coast}
          inR={!canUseUsd}
          waiting={!loading && !failed && !days.length}
          cityLights={ready ? saves : null}
          landmarks={landmarks}
        />
        <div className="causeway-road-footer">
          <span>{fmt(starting)} at the start</span>
          {days.length > 0 && (
            <span>Move along the bridge to explore each trading day.</span>
          )}
          {coast && ready && saves > 0 && (
            <span data-lights="">
              {saves.toLocaleString('en')} {saves === 1 ? 'light' : 'lights'}{' '}
              on: your trades and backtests
            </span>
          )}
        </div>
        {message}
      </section>
      <div className="causeway-band-wrap">
        <div className="causeway-overview-controls">
          <div className="causeway-switches" aria-label="Results source">
            <button
              type="button"
              aria-pressed={live}
              onClick={() => {
                setSource('live');
                setSelected(null);
                setReplay(0);
              }}
            >
              Live trading
            </button>
            <button
              type="button"
              aria-pressed={!live}
              onClick={() => {
                setSource('backtests');
                setSelected(null);
                setReplay(0);
              }}
            >
              Backtesting
            </button>
          </div>
          <div className="causeway-band-actions">
            <WorkspaceDateFilter
              value={range}
              today={today}
              years={years}
              earliest={years.at(-1) ? years.at(-1) + '-01-01' : undefined}
              latest={anchor}
              formatDate={fmtDate}
              onChange={(next) => {
                setCustom(next);
                setPeriod(next.from || next.to ? 'Custom' : 'All time');
                setReplay(0);
                setSelected(null);
              }}
            />
            <button
              type="button"
              className="causeway-text-button"
              onClick={() => setEditingBalance(true)}
            >
              <CoastIcon name="Balance settings" /> Balance settings
            </button>
          </div>
        </div>
        <PerformanceBand
          key={sourceKey + period + range.from + range.to}
          records={chartRecords}
          breakdown={breakdown}
          live={live}
          openRisk={openRisk}
          openCount={open.length}
          cap={balance.riskCap}
          cash={dollars}
        />
      </div>
      <div className="causeway-content">
        {notice}
        <section
          id="causeway-trades"
          className="causeway-section"
          data-coast-reveal=""
        >
          <div className="causeway-heading">
            <div>
              <h2>{live ? 'Latest trades' : 'Latest backtests'}</h2>
              <p>GBPUSD · London session</p>
            </div>
            <div
              className="causeway-switches"
              aria-label="Filter latest trades"
            >
              {(['All', 'Winners', 'Losers'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={filter === option}
                  onClick={() => {
                    setFilter(option);
                    setSelected(null);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          {visible.length ? (
            <div className="causeway-trade-layout">
              <div className="causeway-table-scroll">
                <table className="causeway-trade-table">
                  <thead>
                    <tr>
                      <th scope="col">{coast ? 'Trade' : 'Setup'}</th>
                      <th scope="col">Opened</th>
                      {showPips && <th scope="col">Pips</th>}
                      <th scope="col">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((trade) => (
                      <tr
                        key={trade.id}
                        data-coast-row={trade.id}
                        data-selected={trade.id === detail?.id}
                      >
                        <th scope="row">
                          <button
                            type="button"
                            aria-label={
                              (trade.setup ?? trade.timeframe + ' trade') +
                              ' · ' +
                              fmtDate(trade.date)
                            }
                            aria-pressed={trade.id === detail?.id}
                            onClick={() => {
                              setSelected(trade.id);
                              setSetupError('');
                            }}
                          >
                            <span
                              className="coast-row-ship coast-only"
                              data-timeframe={trade.timeframe}
                              aria-hidden="true"
                            >
                              <CoastIcon
                                name={
                                  trade.timeframe === '5m'
                                    ? '5m backtest'
                                    : '15m backtest'
                                }
                              />
                            </span>
                            <strong>
                              {trade.setup ??
                                (live
                                  ? coast
                                    ? trade.timeframe + ' live trade'
                                    : 'Untagged trade'
                                  : trade.timeframe + ' backtest')}
                            </strong>
                            <small>
                              {[
                                trade.direction,
                                trade.timeframe,
                                trade.lots != null
                                  ? trade.lots + ' lots'
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </small>
                          </button>
                        </th>
                        <td>
                          {fmtDate(trade.date)}
                          {trade.time ? <small>{trade.time}</small> : null}
                        </td>
                        {showPips && (
                          <td>
                            {trade.pips == null ? '—' : trade.pips.toFixed(1)}
                          </td>
                        )}
                        <td data-tone={tone(trade.r)}>
                          {trade.outcome === null ? 'Open' : signedR(trade.r)}
                          {trade.usd != null && trade.outcome !== null && (
                            <small>{signedUsd(trade.usd)}</small>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {detail && (
                <aside className="causeway-inspector" aria-label="Trade review">
                  <div className="causeway-inspector-heading">
                    <h3>
                      {detail.setup ??
                        (live ? 'Trade review' : 'Backtest review')}
                    </h3>
                    <strong data-tone={tone(detail.r)}>
                      {detail.outcome === null ? 'Open' : signedR(detail.r)}
                    </strong>
                  </div>
                  <p>
                    {fmtDate(detail.date)} · {detail.timeframe}
                    {detail.time ? ' · ' + detail.time : ''}
                  </p>
                  {detail.images.length ? (
                    <div className="causeway-inspector-images">
                      {detail.images.map((image) => (
                        <button
                          key={image.label}
                          type="button"
                          onClick={() => showScreenshot(image)}
                          aria-label={'Open ' + image.label}
                        >
                          <Image
                            src={image.url}
                            alt={image.label}
                            fill
                            unoptimized
                            sizes="(max-width: 800px) 100vw, 360px"
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="causeway-photo-empty">No screenshot saved</p>
                  )}
                  {detail.notes && (
                    <p className="causeway-review-notes">{detail.notes}</p>
                  )}
                  {live && !coast && (
                    <label>
                      Setup
                      <select
                        value={detail.setup ?? ''}
                        onChange={(event) => void tagTrade(event.target.value)}
                        disabled={savingSetup}
                      >
                        <option value="">Untagged</option>
                        {journalSetups.map((setup) => (
                          <option key={setup}>{setup}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {setupError && (
                    <p role="alert" className="causeway-negative">
                      {setupError}
                    </p>
                  )}
                  {live && detail.outcome === null && (
                    <button
                      type="button"
                      className="causeway-primary"
                      onClick={() => completeTrade(detail.id)}
                    >
                      Complete trade
                    </button>
                  )}
                </aside>
              )}
            </div>
          ) : (
            <div className="causeway-empty">
              <p>
                {loading
                  ? 'Loading trades…'
                  : failed
                    ? 'Could not load this history.'
                    : 'No matching trades in this period.'}
              </p>
              {live && !loading && !failed && (
                <button
                  className="causeway-text-button"
                  type="button"
                  onClick={openTrade}
                >
                  Log a trade <ArrowUpRight size={15} />
                </button>
              )}
            </div>
          )}
          {records.length > visible.length && (
            <button
              type="button"
              className="causeway-text-button causeway-history-link"
              onClick={live ? openJournal : openBacktests}
            >
              {live ? 'Open trade history' : 'Open all backtests'}{' '}
              <ArrowUpRight size={15} />
            </button>
          )}
        </section>
        <Comparison
          coast={coast}
          trades={trades}
          backtests={backtests}
          range={range}
          openBacktests={openBacktests}
        />
        <CausewayCalendar
          key={sourceKey}
          records={all}
          anchor={range.to && range.to < anchor ? range.to : anchor}
          unit={unit}
          onPick={review}
          coast={coast}
          showScreenshot={showScreenshot}
        />
        <footer>
          <span>
            <CalendarDays size={15} /> Dates and times are shown in London time.
          </span>
          <a href="#workspace-content">
            Back to top <ArrowDown size={14} />
          </a>
        </footer>
      </div>
      {editingBalance && (
        <CausewayBalanceForm
          key={userEmail}
          initial={balance}
          close={() => setEditingBalance(false)}
          update={setBalance}
        />
      )}
    </div>
  );
}
