'use client';

import {
  Fragment,
  type SyntheticEvent,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react';
import Image from 'next/image';
import {
  Activity,
  BarChart3,
  BookOpenCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  GitCompareArrows,
  LayoutDashboard,
  ImagePlus,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { backtestReward, type BacktestTimeframe } from '@/lib/backtests';
import { riskPathCount, simulateBacktestRisk } from '@/lib/backtest-risk';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

type View =
  | 'overview'
  | 'backtesting'
  | 'backtesting-15m'
  | 'backtesting-combined'
  | 'monte-carlo'
  | 'futures'
  | 'journal';
type AccountType = 'Personal' | 'Forex' | 'Prop firm';
type TradingAccount = {
  id: string;
  name: string;
  type: AccountType;
  platform: string;
  currency: string;
  balance: number;
  startingBalance: number;
  riskPercent: number;
  dailyLossPercent: number;
  maxLossPercent: number;
  pnl: number;
  equity: number[];
};
type SavedBacktest = {
  id: string;
  instrument: 'GBPUSD' | 'ES1!';
  timeframe: BacktestTimeframe;
  resultR: number;
  backtestDate: string;
  imageUrl: string | null;
  createdAt: string;
};
type SavedTrade = {
  id: string;
  instrument: 'GBPUSD';
  session: 'London';
  timeframe: '5m' | '15m';
  tradeDate: string;
  tradeTime: string;
  direction: 'Buy' | 'Sell';
  entryPrice: number | null;
  stopLoss: number | null;
  lotSize: number | null;
  exitPrice: number | null;
  resultR: number;
  maePips: number | null;
  notes: string;
  imageUrl: string | null;
  postImageUrl: string | null;
  outcome: 'Win' | 'Loss' | 'Breakeven' | null;
  completedAt: string | null;
  createdAt: string;
};
type BacktestTab =
  | 'log'
  | 'calendar'
  | 'analytics'
  | 'weekdays'
  | 'heatmap'
  | 'history'
  | 'risk-sizing';
type CombinedBacktestTab =
  | 'calendar'
  | 'analytics'
  | 'heatmap'
  | 'drawdown'
  | 'risk-sizing';
type JournalTab = 'trades' | 'calendar' | 'analytics';
const manilaToday = () =>
  new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
const nextCalendarDate = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};
const londonToday = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const londonTime = () =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
const availableYears = (dates: string[]) =>
  [...new Set(dates.map((date) => date.slice(0, 4)))]
    .filter((year) => /^\d{4}$/.test(year))
    .sort((a, b) => b.localeCompare(a));
const isInYear = (date: string, year: string) =>
  year === 'all' || date.startsWith(`${year}-`);
async function fetchBacktests() {
  const response = await fetch('/api/backtests', { cache: 'no-store' });
  if (!response.ok) throw new Error('Unable to load backtests');
  return (await response.json()) as SavedBacktest[];
}
async function fetchTrades() {
  const response = await fetch('/api/trades');
  if (!response.ok) throw new Error('Unable to load trades');
  return (await response.json()) as SavedTrade[];
}

const nav: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'journal', label: 'Journal', icon: BookOpenCheck },
  { id: 'backtesting', label: '5m Backtest', icon: FlaskConical },
  { id: 'backtesting-15m', label: '15m Backtest', icon: GitCompareArrows },
  {
    id: 'backtesting-combined',
    label: 'Combined Backtest',
    icon: BarChart3,
  },
  { id: 'monte-carlo', label: 'Monte Carlo', icon: Sparkles },
  { id: 'futures', label: 'Futures', icon: TrendingUp },
];
const money = (value: number, currency = 'USD') =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);

export default function TradingDashboard({ userEmail }: { userEmail: string }) {
  const [view, setView] = useState<View>('overview');
  const [backtests, setBacktests] = useState<SavedBacktest[]>([]);
  const forexBacktests = useMemo(
    () => backtests.filter((backtest) => backtest.instrument === 'GBPUSD'),
    [backtests],
  );
  const [backtestsLoading, setBacktestsLoading] = useState(true);
  const [trades, setTrades] = useState<SavedTrade[]>([]);
  const [tradesLoading, setTradesLoading] = useState(true);
  const [light, setLight] = useState(false);
  const toggleTheme = () => {
    setLight((current) => {
      const next = !current;
      document.documentElement.classList.toggle('dark', !next);
      return next;
    });
  };
  const signOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign('/login');
  };
  const refreshLiveJournal = async () => {
    setTrades(await fetchTrades());
  };
  useEffect(() => {
    void fetchBacktests()
      .then(setBacktests)
      .catch(() => setBacktests([]))
      .finally(() => setBacktestsLoading(false));
    void fetchTrades()
      .then(setTrades)
      .catch(() => setTrades([]))
      .finally(() => setTradesLoading(false));
  }, []);
  return (
    <main className="app-canvas min-h-screen bg-background text-foreground transition-colors duration-300">
      <DesktopSidebar view={view} onView={setView} />
      <section className="lg:pl-[232px]">
        <header className="sticky top-0 z-30 flex h-16 items-center border-b border-border bg-background/86 px-4 backdrop-blur-xl sm:px-6">
          <Sheet>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-lg"
                  className="mr-2 lg:hidden"
                  aria-label="Open navigation"
                />
              }
            >
              <Menu />
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px] bg-popover">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <Logo /> Potato Journal
                </SheetTitle>
              </SheetHeader>
              <div className="space-y-1 px-3">
                {nav.map((item) => (
                  <Button
                    key={item.id}
                    variant={view === item.id ? 'secondary' : 'ghost'}
                    className="h-11 w-full justify-start gap-3"
                    onClick={() => setView(item.id)}
                  >
                    <item.icon />
                    {item.label}
                  </Button>
                ))}
                <div className="mt-5 border-t border-border pt-4">
                  <p className="truncate px-3 text-xs text-muted-foreground">
                    {userEmail}
                  </p>
                  <Button
                    variant="ghost"
                    className="mt-1 h-10 w-full justify-start gap-3"
                    onClick={signOut}
                  >
                    <LogOut /> Sign out
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
          <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
            <Activity className="size-4 text-primary" />
            {view === 'futures' ? 'ES1! · CME' : 'GBPUSD ·'}
            {view === 'futures'
              ? 'Futures backtesting'
              : view === 'backtesting'
                ? '5m research'
                : view === 'backtesting-15m'
                  ? '15m research'
                  : view === 'backtesting-combined'
                    ? '5m + 15m research'
                    : view === 'monte-carlo'
                      ? 'Monte Carlo risk lab'
                      : view === 'journal'
                        ? 'London · 5m + 15m'
                        : 'London journal'}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={light ? 'Use dark mode' : 'Use light mode'}
              onClick={toggleTheme}
            >
              {light ? <Moon /> : <Sun />}
            </Button>
            {(view === 'backtesting' ||
              view === 'backtesting-15m' ||
              view === 'backtesting-combined' ||
              view === 'monte-carlo') && (
              <Badge variant="outline" className="hidden sm:flex">
                {view === 'backtesting'
                  ? '5m'
                  : view === 'backtesting-15m'
                    ? '15m'
                    : view === 'monte-carlo'
                      ? 'Simulation'
                      : '5m + 15m'}{' '}
                {view === 'monte-carlo' ? 'workspace' : 'backtest workspace'}
              </Badge>
            )}
            <button
              type="button"
              onClick={signOut}
              className="group ml-1 hidden h-10 items-center gap-2 rounded-xl border border-border bg-secondary/10 px-2.5 text-left transition hover:bg-secondary/20 sm:flex"
              title={`Signed in as ${userEmail}. Click to sign out.`}
            >
              <span className="grid size-6 place-items-center rounded-full bg-secondary/25 text-[10px] font-semibold">
                {userEmail.slice(0, 2).toUpperCase()}
              </span>
              <span className="max-w-24 truncate text-[11px] text-muted-foreground lg:max-w-32">
                {userEmail}
              </span>
              <LogOut className="size-3.5 text-muted-foreground group-hover:text-foreground" />
            </button>
          </div>
        </header>
        <div className="mx-auto max-w-[1480px] px-4 py-6 sm:px-7 sm:py-8">
          <div key={view} className="premium-enter">
            {view === 'overview' && (
              <Overview
                backtests={forexBacktests}
                trades={trades}
                loading={backtestsLoading || tradesLoading}
              />
            )}
            {view === 'backtesting' && (
              <Backtesting
                backtests={forexBacktests.filter(
                  (backtest) => backtest.timeframe === '5m',
                )}
                setBacktests={setBacktests}
                loading={backtestsLoading}
                timeframe="5m"
              />
            )}
            {view === 'backtesting-15m' && (
              <Backtesting
                backtests={forexBacktests.filter(
                  (backtest) => backtest.timeframe === '15m',
                )}
                setBacktests={setBacktests}
                loading={backtestsLoading}
                timeframe="15m"
              />
            )}
            {view === 'backtesting-combined' && (
              <CombinedBacktesting
                backtests={forexBacktests}
                loading={backtestsLoading}
              />
            )}
            {view === 'monte-carlo' && (
              <MonteCarloSimulator backtests={forexBacktests} />
            )}{' '}
            {view === 'futures' && (
              <Backtesting
                backtests={backtests.filter(
                  (backtest) => backtest.timeframe === 'ES1!',
                )}
                setBacktests={setBacktests}
                loading={backtestsLoading}
                timeframe="ES1!"
              />
            )}
            {view === 'journal' && (
              <Journal
                trades={trades}
                loading={tradesLoading}
                onChanged={refreshLiveJournal}
              />
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

function Logo() {
  return (
    <span className="relative block size-9 shrink-0 overflow-hidden rounded-xl shadow-[0_8px_24px_rgba(58,134,255,.22)]">
      <Image
        src="/potatojournal-logo.png"
        alt=""
        fill
        sizes="36px"
        className="object-contain"
        aria-hidden="true"
      />
    </span>
  );
}
function DesktopSidebar({
  view,
  onView,
}: {
  view: View;
  onView: (v: View) => void;
}) {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[232px] border-r border-border bg-sidebar p-4 lg:flex lg:flex-col">
      <div className="flex h-12 items-center gap-2.5 px-2">
        <Logo />
        <div>
          <p className="text-sm font-semibold">Potato Journal</p>
          <p className="text-[9px] uppercase tracking-[.18em] text-muted-foreground">
            Trading OS
          </p>
        </div>
      </div>
      <nav className="mt-7 space-y-1">
        {nav.map((item) => (
          <button
            key={item.id}
            onClick={() => onView(item.id)}
            className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-[13px] transition ${view === item.id ? 'bg-primary/12 font-medium text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
          >
            <item.icon className="size-4" />
            {item.label}
            {view === item.id && (
              <span className="ml-auto size-1.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />
            )}
          </button>
        ))}
      </nav>
      <div className="mt-auto rounded-2xl border border-accent/20 bg-accent/5 p-3.5">
        <div className="mb-3 flex items-center gap-2 text-accent-foreground dark:text-accent">
          <Sparkles className="size-4" />
          <span className="text-[10px] font-semibold uppercase tracking-wider">
            Focus market
          </span>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          GBPUSD · London session · 5m and 15m strategies.
        </p>
      </div>
    </aside>
  );
}

function Overview({
  backtests,
  trades,
  loading,
}: {
  backtests: SavedBacktest[];
  trades: SavedTrade[];
  loading: boolean;
}) {
  const completed = trades.filter((trade) => trade.outcome !== null);
  const wins = completed.filter((trade) => trade.outcome === 'Win').length;
  const liveNetR = completed.reduce((sum, trade) => sum + trade.resultR, 0);
  const backtestNetR = backtests.reduce(
    (sum, backtest) => sum + backtest.resultR,
    0,
  );
  return (
    <>
      <PageHeading
        eyebrow="Trading command center"
        title="Trade the plan, not the noise."
        description="A clean view of your GBPUSD live journal and backtesting progress."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Completed live trades"
          value={loading ? '…' : String(completed.length)}
          detail={`${trades.length - completed.length} currently open`}
          icon={BookOpenCheck}
        />
        <Metric
          label="Live win rate"
          value={
            loading
              ? '…'
              : completed.length
                ? `${Math.round((wins / completed.length) * 100)}%`
                : '—'
          }
          detail={`${wins} winning trade${wins === 1 ? '' : 's'}`}
          positive={wins > 0}
          icon={Target}
        />
        <Metric
          label="Live result"
          value={
            loading ? '…' : `${liveNetR > 0 ? '+' : ''}${liveNetR.toFixed(1)}R`
          }
          detail={`${completed.length} completed live trade${completed.length === 1 ? '' : 's'}`}
          positive={liveNetR > 0}
          icon={liveNetR < 0 ? TrendingDown : TrendingUp}
        />
        <Metric
          label="Backtest result"
          value={
            loading
              ? '…'
              : `${backtestNetR > 0 ? '+' : ''}${backtestNetR.toFixed(1)}R`
          }
          detail={`${backtests.length} saved backtest${backtests.length === 1 ? '' : 's'}`}
          positive={backtestNetR > 0}
          icon={FlaskConical}
        />
      </div>
    </>
  );
}

function Metric({
  label,
  value,
  detail,
  positive,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  positive?: boolean;
  icon: typeof Activity;
}) {
  return (
    <article className="surface p-4.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-muted-foreground">
          {label}
        </span>
        <Icon
          className={`size-4 ${positive ? 'text-emerald-500' : 'text-primary'}`}
        />
      </div>
      <p className="mt-3 text-[25px] font-semibold tracking-[-.045em]">
        {value}
      </p>
      <p className="mt-1 text-[10px] text-muted-foreground">{detail}</p>
    </article>
  );
}
function performanceStats(results: number[]) {
  const net = results.reduce((sum, result) => sum + result, 0);
  const grossProfit = results.reduce(
    (sum, result) => sum + Math.max(result, 0),
    0,
  );
  const grossLoss = Math.abs(
    results.reduce((sum, result) => sum + Math.min(result, 0), 0),
  );
  let equity = 0;
  let peak = 0;
  let maxDrawdown = 0;
  results.forEach((result) => {
    equity += result;
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, peak - equity);
  });
  return {
    net,
    expectancy: results.length ? net / results.length : null,
    profitFactor:
      grossLoss > 0
        ? grossProfit / grossLoss
        : grossProfit > 0
          ? Infinity
          : null,
    maxDrawdown,
    recoveryFactor: maxDrawdown > 0 ? net / maxDrawdown : null,
  };
}

function longestUnderwaterRun(results: number[]) {
  let equity = 0;
  let peak = 0;
  let currentRun = 0;
  let longestRun = 0;
  results.forEach((result) => {
    equity += result;
    peak = Math.max(peak, equity);
    currentRun = equity < peak ? currentRun + 1 : 0;
    longestRun = Math.max(longestRun, currentRun);
  });
  return longestRun;
}

type MonteCarloBandPoint = {
  step: number;
  p5: number;
  p25: number;
  median: number;
  p75: number;
  p95: number;
};
type MonteCarloResult = {
  profitProbability: number;
  thresholdProbability: number;
  medianEnding: number;
  meanEnding: number;
  p5Ending: number;
  p95Ending: number;
  medianDrawdown: number;
  p95Drawdown: number;
  medianLossStreak: number;
  p95LossStreak: number;
  endings: number[];
  bands: MonteCarloBandPoint[];
};
function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}
function percentile(sorted: number[], percentileValue: number) {
  if (!sorted.length) return 0;
  const index = (sorted.length - 1) * percentileValue;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}
function runMonteCarlo({
  results,
  simulations,
  pathLength,
  threshold,
  seed,
}: {
  results: number[];
  simulations: number;
  pathLength: number;
  threshold: number;
  seed: number;
}): MonteCarloResult {
  const random = seededRandom(seed);
  const checkpointCount = Math.min(60, pathLength);
  const checkpointSteps = [
    ...new Set(
      Array.from({ length: checkpointCount + 1 }, (_, index) =>
        Math.round((index / checkpointCount) * pathLength),
      ),
    ),
  ];
  const checkpointBuckets = checkpointSteps.map(() => [] as number[]);
  const endings: number[] = [];
  const drawdowns: number[] = [];
  const lossStreaks: number[] = [];
  let profitablePaths = 0;
  let thresholdBreaches = 0;

  for (let simulation = 0; simulation < simulations; simulation += 1) {
    let equity = 0;
    let peak = 0;
    let maxDrawdown = 0;
    let currentLossStreak = 0;
    let maxLossStreak = 0;
    let checkpointIndex = 0;
    checkpointBuckets[0].push(0);
    checkpointIndex += 1;

    for (let step = 1; step <= pathLength; step += 1) {
      const result = results[Math.floor(random() * results.length)];
      equity += result;
      peak = Math.max(peak, equity);
      maxDrawdown = Math.max(maxDrawdown, peak - equity);
      currentLossStreak = result < 0 ? currentLossStreak + 1 : 0;
      maxLossStreak = Math.max(maxLossStreak, currentLossStreak);
      if (checkpointSteps[checkpointIndex] === step) {
        checkpointBuckets[checkpointIndex].push(equity);
        checkpointIndex += 1;
      }
    }

    endings.push(equity);
    drawdowns.push(maxDrawdown);
    lossStreaks.push(maxLossStreak);
    if (equity > 0) profitablePaths += 1;
    if (maxDrawdown >= threshold) thresholdBreaches += 1;
  }

  endings.sort((a, b) => a - b);
  drawdowns.sort((a, b) => a - b);
  lossStreaks.sort((a, b) => a - b);
  const bands = checkpointSteps.map((step, index) => {
    const values = checkpointBuckets[index].toSorted((a, b) => a - b);
    return {
      step,
      p5: percentile(values, 0.05),
      p25: percentile(values, 0.25),
      median: percentile(values, 0.5),
      p75: percentile(values, 0.75),
      p95: percentile(values, 0.95),
    };
  });
  return {
    profitProbability: (profitablePaths / simulations) * 100,
    thresholdProbability: (thresholdBreaches / simulations) * 100,
    medianEnding: percentile(endings, 0.5),
    meanEnding:
      endings.reduce((total, result) => total + result, 0) / simulations,
    p5Ending: percentile(endings, 0.05),
    p95Ending: percentile(endings, 0.95),
    medianDrawdown: percentile(drawdowns, 0.5),
    p95Drawdown: percentile(drawdowns, 0.95),
    medianLossStreak: percentile(lossStreaks, 0.5),
    p95LossStreak: percentile(lossStreaks, 0.95),
    endings,
    bands,
  };
}

function formatRatio(value: number | null) {
  if (value === null) return '—';
  if (!Number.isFinite(value)) return '∞';
  return value.toFixed(2);
}

function bestPerformanceBucket(entries: { label: string; resultR: number }[]) {
  const buckets = new Map<string, { net: number; trades: number }>();
  entries.forEach(({ label, resultR }) => {
    const current = buckets.get(label) ?? { net: 0, trades: 0 };
    current.net += resultR;
    current.trades += 1;
    buckets.set(label, current);
  });
  const best = [...buckets.entries()].toSorted(
    ([labelA, a], [labelB, b]) =>
      b.net - a.net || b.trades - a.trades || labelA.localeCompare(labelB),
  )[0];
  return best
    ? `${best[0]} · ${best[1].net > 0 ? '+' : ''}${best[1].net}R`
    : '—';
}

function weekdayLabel(date: string) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}
function AccountEquityCurve({ accounts }: { accounts: TradingAccount[] }) {
  const colors = ['var(--primary)', 'var(--secondary)', 'var(--accent)'];
  const normalized = accounts.map((account) => {
    const saved = Array.isArray(account.equity)
      ? account.equity.filter((value) => Number.isFinite(value))
      : [];
    const current = account.startingBalance
      ? (account.balance / account.startingBalance) * 100
      : 100;
    const values = saved.length ? [...saved] : [100];
    if (Math.abs((values.at(-1) ?? 100) - current) > 0.001)
      values.push(current);
    if (values.length === 1) values.unshift(100);
    return { account, values };
  });
  const allValues = normalized.flatMap((item) => item.values);
  const min = Math.min(...allValues, 100) - 1;
  const max = Math.max(...allValues, 100) + 1;
  const points = (values: number[]) =>
    values
      .map(
        (value, index) =>
          `${(index / Math.max(values.length - 1, 1)) * 760},${210 - ((value - min) / Math.max(max - min, 1)) * 185}`,
      )
      .join(' ');

  return (
    <article className="surface overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Live account equity</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Starting balance compared with each saved balance update.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground">
          {normalized.map(({ account }, index) => (
            <span key={account.id} className="flex items-center gap-1.5">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: colors[index % colors.length] }}
              />
              {account.name} · {money(account.balance, account.currency)}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-5 h-48 sm:h-56">
        <svg
          viewBox="0 0 760 230"
          className="h-full w-full"
          preserveAspectRatio="none"
          aria-label="Live account equity curve"
        >
          <title>Live trading-account equity curve</title>
          {[35, 85, 135, 185].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="760"
              y2={y}
              stroke="currentColor"
              className="text-border"
              strokeDasharray="4 6"
            />
          ))}
          {normalized.map(({ account, values }, index) => (
            <polyline
              key={account.id}
              points={points(values)}
              fill="none"
              stroke={colors[index % colors.length]}
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
        </svg>
      </div>
      <div className="flex justify-between text-[9px] text-muted-foreground">
        <span>Starting balance</span>
        <span>Current balance</span>
      </div>
    </article>
  );
}
function RiskCard({ account }: { account: TradingAccount }) {
  const risk = (account.balance * account.riskPercent) / 100,
    daily = (account.balance * account.dailyLossPercent) / 100,
    max = (account.startingBalance * account.maxLossPercent) / 100;
  return (
    <article className="surface p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-medium">Automatic risk</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {account.name}
          </p>
        </div>
        <ShieldCheck className="size-4 text-primary" />
      </div>
      <div className="mt-6 rounded-2xl border border-primary/15 bg-primary/[.055] p-4">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Next trade risk
        </p>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-3xl font-semibold tracking-tight">
            {money(risk, account.currency)}
          </span>
          <span className="text-sm font-medium text-primary">
            {account.riskPercent}%
          </span>
        </div>
      </div>
      <div className="mt-5 space-y-4">
        <RiskRow
          label="Daily stop"
          amount={money(daily, account.currency)}
          percent={account.dailyLossPercent}
        />
        <RiskRow
          label="Maximum loss"
          amount={money(max, account.currency)}
          percent={account.maxLossPercent}
        />
        <RiskRow
          label="Current cushion"
          amount={money(Math.max(account.pnl, 0), account.currency)}
          percent={Math.max((account.pnl / account.startingBalance) * 100, 0)}
        />
      </div>
      <p className="mt-5 border-t border-border pt-4 text-[11px] leading-relaxed text-muted-foreground">
        Position size is calculated from this account only. Other account rules
        never affect it.
      </p>
    </article>
  );
}
function RiskRow({
  label,
  amount,
  percent,
}: {
  label: string;
  amount: string;
  percent: number;
}) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[10px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">
          {amount} · {percent.toFixed(1)}%
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${Math.min(percent * 10, 100)}%` }}
        />
      </div>
    </div>
  );
}
function EmptyAccountCard({
  onAdd,
  compact = false,
}: {
  onAdd: () => void;
  compact?: boolean;
}) {
  return (
    <article className="surface grid place-items-center p-5 text-center sm:p-6">
      <div className={compact ? 'py-5' : 'py-10'}>
        <WalletCards className="mx-auto size-6 text-primary" />
        <h2 className="mt-3 text-sm font-medium">Add a trading account</h2>
        <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">
          Your balances and risk calculations will appear here after you add an
          account.
        </p>
        <Button type="button" size="sm" className="mt-4" onClick={onAdd}>
          <Plus /> Add account
        </Button>
      </div>
    </article>
  );
}
function AccountSnapshot({
  accounts,
  active,
}: {
  accounts: TradingAccount[];
  active: TradingAccount;
}) {
  return (
    <article className="surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Account allocation</h2>
        <MoreHorizontal className="size-4 text-muted-foreground" />
      </div>
      <div className="mt-5 space-y-3">
        {accounts.map((a) => {
          const width = Math.max(
            12,
            (a.balance / Math.max(...accounts.map((x) => x.balance))) * 100,
          );
          return (
            <div
              key={a.id}
              className={`rounded-xl border p-3 ${active.id === a.id ? 'border-primary/25 bg-primary/5' : 'border-border'}`}
            >
              <div className="flex justify-between text-xs">
                <span className="font-medium">{a.name}</span>
                <span>{money(a.balance, a.currency)}</span>
              </div>
              <div className="mt-2 h-1 rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-secondary"
                  style={{ width: `${width}%` }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[9px] text-muted-foreground">
                <span>{a.type}</span>
                <span>{a.riskPercent}% risk</span>
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

function Accounts({
  accounts,
  onAdd,
  onEdit,
  onActive,
  activeId,
  loading,
}: {
  accounts: TradingAccount[];
  onAdd: () => void;
  onEdit: (a: TradingAccount) => void;
  onActive: (id: string) => void;
  activeId: string;
  loading: boolean;
}) {
  return (
    <>
      <PageHeading
        eyebrow="Risk-separated portfolios"
        title="Trading accounts"
        description="Each account keeps its own capital, loss limits, and automatic position risk."
        action={
          <Button className="h-10 rounded-xl" onClick={onAdd}>
            <Plus /> Add account
          </Button>
        }
      />
      {loading ? (
        <div className="surface grid min-h-48 place-items-center">
          <Activity className="size-5 animate-spin text-primary" />
        </div>
      ) : accounts.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {accounts.map((a) => {
            const risk = (a.balance * a.riskPercent) / 100,
              growth = (a.pnl / a.startingBalance) * 100;
            return (
              <article
                key={a.id}
                className={`surface p-5 ${activeId === a.id ? 'ring-2 ring-primary/35' : ''}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-secondary/15 text-secondary-foreground dark:text-secondary">
                      <WalletCards className="size-5" />
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold">{a.name}</h2>
                      <p className="text-[10px] text-muted-foreground">
                        {a.type} · {a.platform}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onEdit(a)}
                    aria-label={`Edit ${a.name}`}
                  >
                    <Pencil />
                  </Button>
                </div>
                <div className="mt-6">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Current balance
                  </p>
                  <p className="mt-1 text-3xl font-semibold tracking-[-.05em]">
                    {money(a.balance, a.currency)}
                  </p>
                  <p
                    className={`mt-1 text-[11px] ${growth >= 0 ? 'text-emerald-500' : 'text-red-500'}`}
                  >
                    {growth >= 0 ? '+' : ''}
                    {growth.toFixed(2)}% since start
                  </p>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2">
                  <TinyStat label="Risk/trade" value={`${a.riskPercent}%`} />
                  <TinyStat label="Risk amount" value={money(risk)} />
                  <TinyStat label="Max loss" value={`${a.maxLossPercent}%`} />
                </div>
                <Button
                  variant={activeId === a.id ? 'secondary' : 'outline'}
                  className="mt-5 h-9 w-full"
                  onClick={() => onActive(a.id)}
                >
                  {activeId === a.id ? (
                    <>
                      <Check /> Active account
                    </>
                  ) : (
                    'Make active'
                  )}
                </Button>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="surface border-dashed px-5 py-14 text-center">
          <WalletCards className="mx-auto size-7 text-primary" />
          <h2 className="mt-3 text-sm font-semibold">No trading accounts</h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
            Add your first personal, forex, or prop-firm account to start
            tracking its balance and independent risk settings.
          </p>
          <Button type="button" className="mt-5" onClick={onAdd}>
            <Plus /> Add your first account
          </Button>
        </div>
      )}
    </>
  );
}
function TinyStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/60 p-2.5">
      <p className="text-[9px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-xs font-semibold">{value}</p>
    </div>
  );
}

function Backtesting({
  backtests,
  setBacktests,
  loading,
  timeframe,
}: {
  backtests: SavedBacktest[];
  setBacktests: React.Dispatch<React.SetStateAction<SavedBacktest[]>>;
  loading: boolean;
  timeframe: BacktestTimeframe;
}) {
  const isFutures = timeframe === 'ES1!';
  const instrument = isFutures ? 'ES1!' : 'GBPUSD';
  const marketLabel = isFutures ? instrument : `GBPUSD ${timeframe}`;
  const reward = backtestReward(timeframe);
  const [backtestTab, setBacktestTab] = useState<BacktestTab>('log');
  const [backtestYear, setBacktestYear] = useState('all');
  const [resultRInput, setResultRInput] = useState<'-1' | '2' | '3'>(
    reward === 2 ? '2' : '3',
  );
  const [backtestDate, setBacktestDate] = useState(manilaToday);
  const [calendarMonth, setCalendarMonth] = useState(() =>
    manilaToday().slice(0, 7),
  );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SavedBacktest | null>(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [deleteAllError, setDeleteAllError] = useState('');
  const [historyImagePreview, setHistoryImagePreview] = useState<{
    url: string;
    label: string;
  } | null>(null);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<
    string | null
  >(null);
  const [saveState, setSaveState] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');

  useEffect(
    () => () => {
      if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const save = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaveState('saving');
    try {
      const formData = new FormData();
      formData.set('variables', '{}');
      formData.set('timeframe', timeframe);
      formData.set('resultR', resultRInput);
      formData.set('backtestDate', backtestDate);
      if (imageFile) formData.set('image', imageFile);
      if (removeExistingImage) formData.set('removeImage', 'true');
      const response = await fetch(
        editingId ? `/api/backtests/${editingId}` : '/api/backtests',
        {
          method: editingId ? 'PATCH' : 'POST',
          body: formData,
        },
      );
      if (!response.ok) throw new Error('Unable to save backtest');
      const nextDate = editingId
        ? manilaToday()
        : nextCalendarDate(backtestDate);
      setBacktests(await fetchBacktests());
      setCalendarMonth(nextDate.slice(0, 7));
      resetEditor(nextDate);
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  const resetEditor = (nextDate = manilaToday()) => {
    setResultRInput(reward === 2 ? '2' : '3');
    setBacktestDate(nextDate);
    setImageFile(null);
    setPreviewUrl(null);
    setEditingId(null);
    setRemoveExistingImage(false);
  };
  const editBacktest = (item: SavedBacktest) => {
    setResultRInput(item.resultR > 0 ? (reward === 2 ? '2' : '3') : '-1');
    setBacktestDate(item.backtestDate);
    setImageFile(null);
    setPreviewUrl(item.imageUrl);
    setEditingId(item.id);
    setRemoveExistingImage(false);
    setSaveState('idle');
    setBacktestTab('log');
    requestAnimationFrame(() => {
      document
        .getElementById('backtest-form')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };
  const deleteBacktest = async () => {
    if (!deleteTarget) return;
    try {
      const response = await fetch(`/api/backtests/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Unable to delete backtest');
      if (editingId === deleteTarget.id) resetEditor();
      setBacktests((current) =>
        current.filter((item) => item.id !== deleteTarget.id),
      );
      setDeleteTarget(null);
    } catch {
      setSaveState('error');
    }
  };
  const deleteAllBacktests = async () => {
    setDeletingAll(true);
    setDeleteAllError('');
    try {
      const response = await fetch(`/api/backtests?timeframe=${timeframe}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Unable to delete backtests');
      resetEditor();
      setBacktests((current) =>
        current.filter((item) => item.timeframe !== timeframe),
      );
      setSelectedCalendarDate(null);
      setDeleteAllOpen(false);
    } catch {
      setDeleteAllError('Could not delete the backtest history. Try again.');
    } finally {
      setDeletingAll(false);
    }
  };

  const analyticsYears = availableYears(
    backtests.map((item) => item.backtestDate),
  );
  const filteredBacktests = backtests.filter((item) =>
    isInYear(item.backtestDate, backtestYear),
  );
  const winCount = filteredBacktests.filter((item) => item.resultR > 0).length;
  const lossCount = filteredBacktests.filter((item) => item.resultR < 0).length;
  const netR = filteredBacktests.reduce(
    (total, item) => total + item.resultR,
    0,
  );
  const bestResult = filteredBacktests.length
    ? Math.max(...filteredBacktests.map((item) => item.resultR))
    : null;
  const worstResult = filteredBacktests.length
    ? Math.min(...filteredBacktests.map((item) => item.resultR))
    : null;
  const backtestStreaks = longestOutcomeStreaks(
    filteredBacktests.map((item) =>
      item.resultR > 0 ? 'Win' : item.resultR < 0 ? 'Loss' : 'Breakeven',
    ),
  );
  const chronologicalBacktests = filteredBacktests.toSorted(
    (a, b) =>
      a.backtestDate.localeCompare(b.backtestDate) ||
      Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  const backtestPerformance = performanceStats(
    chronologicalBacktests.map((item) => item.resultR),
  );
  const backtestWinRate = filteredBacktests.length
    ? (winCount / filteredBacktests.length) * 100
    : null;
  const requiredWinRate = 100 / (reward + 1);
  const bestBacktestDay = bestPerformanceBucket(
    filteredBacktests.map((item) => ({
      label: weekdayLabel(item.backtestDate),
      resultR: item.resultR,
    })),
  );
  const averageR = filteredBacktests.length
    ? netR / filteredBacktests.length
    : 0;
  const percentage = (count: number) =>
    filteredBacktests.length
      ? `${Math.round((count / filteredBacktests.length) * 100)}%`
      : '—';

  return (
    <>
      <PageHeading
        eyebrow="Strategy laboratory"
        title={`${timeframe} backtesting`}
        description={`${isFutures ? 'CME E-mini S&P 500 futures' : marketLabel} · +${reward}R win / -1R loss.`}
      />
      <BacktestTabs
        value={backtestTab}
        historyCount={backtests.length}
        showRiskSizing={!isFutures}
        onChange={setBacktestTab}
      />
      {(backtestTab === 'analytics' ||
        backtestTab === 'weekdays' ||
        backtestTab === 'heatmap' ||
        backtestTab === 'history' ||
        backtestTab === 'risk-sizing') && (
        <YearFilter
          value={backtestYear}
          years={analyticsYears}
          onChange={setBacktestYear}
        />
      )}
      {backtestTab === 'risk-sizing' && (
        <BacktestRiskSizing backtests={filteredBacktests} loading={loading} />
      )}
      {backtestTab === 'analytics' && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <BacktestStat
            label="Total trades"
            value={`${filteredBacktests.length}`}
          />
          <BacktestStat label="Win rate" value={percentage(winCount)} />
          <BacktestStat
            label="Average RR"
            value={filteredBacktests.length ? `${averageR.toFixed(2)}R` : '—'}
          />
          <BacktestStat
            label="Net result"
            value={
              filteredBacktests.length
                ? `${netR >= 0 ? '+' : ''}${netR.toFixed(1)}R`
                : '—'
            }
          />
        </div>
      )}
      {backtestTab === 'weekdays' && (
        <BacktestWeekdayAnalytics
          backtests={filteredBacktests}
          reward={reward}
        />
      )}
      {backtestTab === 'calendar' && (
        <BacktestCalendar
          backtests={backtests}
          instrument={instrument}
          month={calendarMonth}
          selectedDate={backtestDate}
          onMonthChange={setCalendarMonth}
          onDateSelect={(date) => {
            setBacktestDate(date);
            setSaveState('idle');
            setBacktestTab('log');
          }}
          onResultSelect={setSelectedCalendarDate}
        />
      )}
      {backtestTab === 'analytics' && (
        <div className="premium-enter space-y-4">
          <BacktestEquityCurve
            backtests={filteredBacktests}
            description={`Cumulative R across saved ${marketLabel} trades, ordered by backtest date.`}
          />
          <OutcomeAnalytics
            title="Backtest outcomes"
            wins={winCount}
            losses={lossCount}
            rows={[
              {
                label: 'Win rate',
                value: percentage(winCount),
              },
              {
                label: 'Net RR',
                value: filteredBacktests.length
                  ? `${netR > 0 ? '+' : ''}${netR.toFixed(1)}R`
                  : '—',
                tone: netR > 0 ? 'win' : netR < 0 ? 'loss' : undefined,
              },
              {
                label: 'Best result',
                value:
                  bestResult === null
                    ? '—'
                    : `${bestResult > 0 ? '+' : ''}${bestResult}R`,
                tone: bestResult !== null && bestResult > 0 ? 'win' : undefined,
              },
              {
                label: 'Worst result',
                value:
                  worstResult === null
                    ? '—'
                    : `${worstResult > 0 ? '+' : ''}${worstResult}R`,
                tone:
                  worstResult !== null && worstResult < 0 ? 'loss' : undefined,
              },
              {
                label: 'Most wins in a row',
                value: filteredBacktests.length
                  ? String(backtestStreaks.wins)
                  : '—',
                tone: backtestStreaks.wins ? 'win' : undefined,
              },
              {
                label: 'Most losses in a row',
                value: filteredBacktests.length
                  ? String(backtestStreaks.losses)
                  : '—',
                tone: backtestStreaks.losses ? 'loss' : undefined,
              },
              {
                label: 'Expectancy per entry',
                value:
                  backtestPerformance.expectancy === null
                    ? '—'
                    : `${backtestPerformance.expectancy >= 0 ? '+' : ''}${backtestPerformance.expectancy.toFixed(2)}R`,
                tone:
                  backtestPerformance.expectancy === null
                    ? undefined
                    : backtestPerformance.expectancy > 0
                      ? 'win'
                      : backtestPerformance.expectancy < 0
                        ? 'loss'
                        : undefined,
              },
              {
                label: 'Profit factor',
                value: formatRatio(backtestPerformance.profitFactor),
              },
              {
                label: `Edge vs ${requiredWinRate.toFixed(1)}% breakeven`,
                value:
                  backtestWinRate === null
                    ? '—'
                    : `${backtestWinRate - requiredWinRate >= 0 ? '+' : ''}${(backtestWinRate - requiredWinRate).toFixed(1)}%`,
                tone:
                  backtestWinRate === null
                    ? undefined
                    : backtestWinRate > requiredWinRate
                      ? 'win'
                      : 'loss',
              },
              {
                label: 'Maximum drawdown',
                value: `${backtestPerformance.maxDrawdown.toFixed(1)}R`,
                tone: backtestPerformance.maxDrawdown > 0 ? 'loss' : undefined,
              },
              {
                label: 'Recovery factor',
                value: formatRatio(backtestPerformance.recoveryFactor),
              },
              { label: 'Best weekday', value: bestBacktestDay },
            ]}
          />
        </div>
      )}
      {backtestTab === 'heatmap' && (
        <BacktestMonthlyHeatmap
          backtests={filteredBacktests}
          onMonthSelect={(month) => {
            setCalendarMonth(month);
            setBacktestTab('calendar');
          }}
        />
      )}
      {backtestTab === 'log' && (
        <form
          id="backtest-form"
          onSubmit={save}
          className="surface premium-enter mx-auto max-w-3xl scroll-mt-20 p-5 sm:p-7"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">
                {editingId
                  ? `Edit ${marketLabel} backtest`
                  : `Log ${marketLabel} backtest`}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Record the date, RR result, and optional chart.
              </p>
            </div>
            {editingId && <Badge variant="secondary">Editing</Badge>}
          </div>
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary/[.055] p-4">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-muted-foreground">
                  Backtest market
                </p>
                <p className="mt-1 text-lg font-semibold tracking-tight">
                  {isFutures ? 'ES1!' : `GBPUSD · ${timeframe}`}
                </p>
              </div>
              <Badge className="bg-primary/12 text-primary" variant="secondary">
                Fixed pair
              </Badge>
            </div>
            <div className="border-t border-border pt-5">
              <Field label="Backtest date">
                <Input
                  type="date"
                  required
                  value={backtestDate}
                  onChange={(event) => {
                    setBacktestDate(event.target.value);
                    setSaveState('idle');
                  }}
                />
              </Field>
            </div>
            <div className="border-t border-border pt-5">
              <BinaryResultField
                value={resultRInput}
                reward={reward}
                onChange={(next) => {
                  setResultRInput(next);
                  setSaveState('idle');
                }}
              />
              <p
                id="rr-help"
                className="mt-2 text-[10px] text-muted-foreground"
              >
                Choose the fixed outcome: +{reward}R for a win or -1R for a
                loss.
              </p>
            </div>
            <div className="border-t border-border pt-5">
              <Label htmlFor="backtest-image" className="text-xs font-medium">
                Chart screenshot (optional)
              </Label>
              <label
                htmlFor="backtest-image"
                className="mt-2 flex min-h-28 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-primary/30 bg-primary/[.035] text-center transition hover:bg-primary/[.07]"
              >
                {previewUrl ? (
                  <Image
                    src={previewUrl}
                    alt={`Selected ${instrument} chart preview`}
                    width={960}
                    height={540}
                    unoptimized
                    className="max-h-72 w-full object-contain"
                  />
                ) : (
                  <span className="flex flex-col items-center gap-2 px-4 py-6 text-xs text-muted-foreground">
                    <ImagePlus className="size-5 text-primary" />
                    Add a PNG, JPEG, or WebP chart (max 5 MB)
                  </span>
                )}
              </label>
              <Input
                id="backtest-image"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setImageFile(file);
                  setPreviewUrl(file ? URL.createObjectURL(file) : null);
                  setRemoveExistingImage(false);
                  setSaveState('idle');
                }}
              />
              {previewUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-2 text-destructive"
                  onClick={() => {
                    setImageFile(null);
                    setPreviewUrl(null);
                    setRemoveExistingImage(true);
                  }}
                >
                  <Trash2 /> Remove chart
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              {editingId && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 rounded-xl"
                  onClick={() => {
                    resetEditor();
                    setSaveState('idle');
                  }}
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                className="h-11 flex-1 rounded-xl"
                disabled={saveState === 'saving'}
              >
                {saveState === 'saving' ? (
                  <Activity className="animate-spin" />
                ) : (
                  <Check />
                )}
                {saveState === 'saving'
                  ? 'Saving…'
                  : editingId
                    ? 'Update backtest'
                    : 'Save backtest'}
              </Button>
            </div>
            {saveState === 'saved' && (
              <p className="text-center text-xs font-medium text-emerald-500">
                {instrument} backtest saved successfully.
              </p>
            )}
            {saveState === 'error' && (
              <p className="text-center text-xs font-medium text-destructive">
                Could not save this backtest. Please try again.
              </p>
            )}
          </div>
        </form>
      )}
      {backtestTab === 'history' && (
        <section className="surface mx-auto max-w-3xl p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Backtest history</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Your saved {marketLabel} results and chart screenshots.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                {filteredBacktests.length} entries
              </Badge>
              {backtests.length ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    setDeleteAllError('');
                    setDeleteAllOpen(true);
                  }}
                >
                  <Trash2 /> Delete all
                </Button>
              ) : null}
            </div>
          </div>
          {loading ? (
            <div className="flex min-h-28 items-center justify-center">
              <Activity className="size-4 animate-spin text-primary" />
            </div>
          ) : filteredBacktests.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-border p-8 text-center">
              <BarChart3 className="mx-auto size-6 text-primary" />
              <p className="mt-3 text-sm font-medium">
                No backtests in this period
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Save a result above and your analytics will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {filteredBacktests.map((item) => (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-xl border border-border bg-card"
                >
                  {item.imageUrl ? (
                    <button
                      type="button"
                      className="relative block aspect-video w-full overflow-hidden bg-muted"
                      aria-label={`View full backtest chart from ${formatBacktestDate(item.backtestDate)}`}
                      onClick={() =>
                        setHistoryImagePreview({
                          url: item.imageUrl!,
                          label: `${instrument} backtest chart from ${formatBacktestDate(item.backtestDate)}`,
                        })
                      }
                    >
                      <Image
                        src={item.imageUrl}
                        alt={`${instrument} backtest chart`}
                        fill
                        sizes="(max-width: 640px) 100vw, 360px"
                        className="object-cover transition duration-200 hover:scale-[1.02]"
                      />
                    </button>
                  ) : null}
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{instrument}</p>
                      <span className="text-[10px] text-muted-foreground">
                        {formatBacktestDate(item.backtestDate)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <Badge
                        className={
                          item.resultR > 0
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : item.resultR < 0
                              ? 'bg-destructive/10 text-destructive'
                              : ''
                        }
                        variant="secondary"
                      >
                        {item.resultR > 0 ? '+' : ''}
                        {item.resultR}R
                      </Badge>
                    </div>
                    <div className="mt-4 flex gap-2 border-t border-border pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => editBacktest(item)}
                      >
                        <Pencil /> Edit
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="flex-1"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 /> Delete
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      <BacktestDayDialog
        date={selectedCalendarDate}
        backtests={backtests.filter(
          (item) => item.backtestDate === selectedCalendarDate,
        )}
        onOpenChange={(open) => !open && setSelectedCalendarDate(null)}
      />
      <Dialog
        open={Boolean(historyImagePreview)}
        onOpenChange={(open) => !open && setHistoryImagePreview(null)}
      >
        <DialogContent className="max-h-[92vh] overflow-hidden p-3 sm:max-w-5xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Backtest screenshot</DialogTitle>
            <DialogDescription>{historyImagePreview?.label}</DialogDescription>
          </DialogHeader>
          {historyImagePreview ? (
            <div className="relative min-h-52 w-full overflow-hidden rounded-xl bg-muted sm:min-h-[70vh]">
              <Image
                src={historyImagePreview.url}
                alt={historyImagePreview.label}
                fill
                sizes="(max-width: 1024px) 95vw, 960px"
                className="object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this backtest?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the {instrument} entry and its chart
              image. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={deleteBacktest}>
              Delete backtest
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={deleteAllOpen}
        onOpenChange={(open) => {
          if (!deletingAll) setDeleteAllOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete all {timeframe} backtest history?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes all {backtests.length} saved backtests
              and their chart screenshots, including entries outside the
              selected year. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteAllError ? (
            <p className="text-sm text-destructive">{deleteAllError}</p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingAll}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletingAll}
              onClick={(event) => {
                event.preventDefault();
                void deleteAllBacktests();
              }}
            >
              {deletingAll ? 'Deleting…' : 'Delete everything'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
function MonteCarloSimulator({ backtests }: { backtests: SavedBacktest[] }) {
  const [strategy, setStrategy] = useState<'both' | '5m' | '15m'>('both');
  const [year, setYear] = useState('all');
  const [month, setMonth] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [weekdays, setWeekdays] = useState(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [simulationCount, setSimulationCount] = useState('2500');
  const [sequenceLength, setSequenceLength] = useState('sample');
  const [riskThreshold, setRiskThreshold] = useState(10);
  const [seed, setSeed] = useState(23);
  const years = availableYears(backtests.map((item) => item.backtestDate));
  const filteredBacktests = useMemo(
    () =>
      backtests.filter((item) => {
        if (strategy !== 'both' && item.timeframe !== strategy) return false;
        if (!isInYear(item.backtestDate, year)) return false;
        if (month !== 'all' && item.backtestDate.slice(5, 7) !== month)
          return false;
        if (dateFrom && item.backtestDate < dateFrom) return false;
        if (dateTo && item.backtestDate > dateTo) return false;
        return weekdays.includes(weekdayLabel(item.backtestDate));
      }),
    [backtests, strategy, year, month, dateFrom, dateTo, weekdays],
  );
  const results = useMemo(
    () => filteredBacktests.map((item) => item.resultR),
    [filteredBacktests],
  );
  const sampleStats = performanceStats(results);
  const sampleWins = results.filter((result) => result > 0).length;
  const fiveMinuteCount = filteredBacktests.filter(
    (item) => item.timeframe === '5m',
  ).length;
  const fifteenMinuteCount = filteredBacktests.length - fiveMinuteCount;
  const pathLength =
    sequenceLength === 'sample'
      ? filteredBacktests.length
      : Number(sequenceLength);
  const simulations = Number(simulationCount);
  const simulation = useMemo(
    () =>
      results.length && pathLength > 0
        ? runMonteCarlo({
            results,
            simulations,
            pathLength,
            threshold: Math.max(0.1, riskThreshold),
            seed,
          })
        : null,
    [results, simulations, pathLength, riskThreshold, seed],
  );
  const toggleWeekday = (weekday: string) => {
    setWeekdays((current) =>
      current.includes(weekday)
        ? current.filter((item) => item !== weekday)
        : [...current, weekday],
    );
  };
  const resetFilters = () => {
    setStrategy('both');
    setYear('all');
    setMonth('all');
    setDateFrom('');
    setDateTo('');
    setWeekdays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  };
  const formatR = (value: number) =>
    `${value > 0 ? '+' : ''}${value.toFixed(1)}R`;

  return (
    <>
      <PageHeading
        eyebrow="Probability and risk laboratory"
        title="Monte Carlo simulator"
        description="Stress-test the saved 5m and 15m GBPUSD backtests by resampling filtered outcomes into thousands of possible future sequences."
        action={
          <Button
            variant="outline"
            onClick={() => setSeed((current) => current + 1)}
          >
            <Sparkles /> New random run
          </Button>
        }
      />

      <section className="surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Advanced sample filters</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Every change rebuilds the simulation from only the matching saved
              backtests.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetFilters}
          >
            Reset filters
          </Button>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Strategy data">
            <Select
              value={strategy}
              onValueChange={(value) => {
                if (value === 'both' || value === '5m' || value === '15m')
                  setStrategy(value);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="both">5m + 15m combined</SelectItem>
                <SelectItem value="5m">5m only · +2R / -1R</SelectItem>
                <SelectItem value="15m">15m only · +3R / -1R</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Year">
            <Select
              value={year}
              onValueChange={(value) => value && setYear(value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All time</SelectItem>
                {years.map((availableYear) => (
                  <SelectItem key={availableYear} value={availableYear}>
                    {availableYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Calendar month">
            <Select
              value={month}
              onValueChange={(value) => value && setMonth(value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All months</SelectItem>
                {shortMonthNames.map((monthName, index) => (
                  <SelectItem
                    key={monthName}
                    value={String(index + 1).padStart(2, '0')}
                  >
                    {monthName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Drawdown risk threshold (R)">
            <Input
              type="number"
              min="0.1"
              max="1000"
              step="0.5"
              value={riskThreshold}
              onChange={(event) =>
                setRiskThreshold(
                  Math.max(0.1, Number(event.target.value) || 0.1),
                )
              }
            />
          </Field>
          <Field label="From date">
            <Input
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
            />
          </Field>
          <Field label="To date">
            <Input
              type="date"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
            />
          </Field>
          <Field label="Simulation count">
            <Select
              value={simulationCount}
              onValueChange={(value) => value && setSimulationCount(value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="500">500 paths · fast</SelectItem>
                <SelectItem value="1000">1,000 paths</SelectItem>
                <SelectItem value="2500">2,500 paths · balanced</SelectItem>
                <SelectItem value="5000">5,000 paths · deeper</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Trades per path">
            <Select
              value={sequenceLength}
              onValueChange={(value) => value && setSequenceLength(value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sample">Same as filtered sample</SelectItem>
                <SelectItem value="50">50 trades</SelectItem>
                <SelectItem value="100">100 trades</SelectItem>
                <SelectItem value="200">200 trades</SelectItem>
                <SelectItem value="500">500 trades</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <div className="mt-5 border-t border-border pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Label className="text-xs">Trading weekdays</Label>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                Select one or more weekdays to include.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {tradingWeekdays.map((weekday) => {
                const active = weekdays.includes(weekday.key);
                return (
                  <button
                    key={weekday.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleWeekday(weekday.key)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${active ? 'border-primary bg-primary text-primary-foreground shadow-sm' : 'border-border text-muted-foreground hover:bg-muted'}`}
                  >
                    {weekday.key}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <BacktestStat
          label="Filtered sample"
          value={`${filteredBacktests.length} trades`}
        />
        <BacktestStat
          label="Sample win rate"
          value={
            filteredBacktests.length
              ? `${((sampleWins / filteredBacktests.length) * 100).toFixed(1)}%`
              : '—'
          }
        />
        <BacktestStat
          label="Sample net result"
          value={filteredBacktests.length ? formatR(sampleStats.net) : '—'}
        />
        <BacktestStat
          label="Strategy mix"
          value={`${fiveMinuteCount} × 5m · ${fifteenMinuteCount} × 15m`}
        />
      </div>

      {simulation ? (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BacktestStat
              label="Chance of finishing profitable"
              value={`${simulation.profitProbability.toFixed(1)}%`}
            />
            <BacktestStat
              label="Median ending result"
              value={formatR(simulation.medianEnding)}
            />
            <BacktestStat
              label="5th percentile ending"
              value={formatR(simulation.p5Ending)}
            />
            <BacktestStat
              label={`Chance DD reaches ${riskThreshold.toFixed(1)}R`}
              value={`${simulation.thresholdProbability.toFixed(1)}%`}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
            <MonteCarloBandChart
              bands={simulation.bands}
              pathLength={pathLength}
              simulations={simulations}
            />
            <MonteCarloHistogram endings={simulation.endings} />
          </div>

          <section className="surface p-5 sm:p-6">
            <div>
              <h2 className="text-sm font-semibold">Tail-risk analytics</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Median conditions versus the more defensive 95th-percentile risk
                estimate.
              </p>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <TinyStat
                label="Mean ending result"
                value={formatR(simulation.meanEnding)}
              />
              <TinyStat
                label="90% ending range"
                value={`${formatR(simulation.p5Ending)} to ${formatR(simulation.p95Ending)}`}
              />
              <TinyStat
                label="Median max drawdown"
                value={`${simulation.medianDrawdown.toFixed(1)}R`}
              />
              <TinyStat
                label="95% max drawdown"
                value={`${simulation.p95Drawdown.toFixed(1)}R`}
              />
              <TinyStat
                label="Median longest loss streak"
                value={`${simulation.medianLossStreak.toFixed(0)} trades`}
              />
              <TinyStat
                label="95% longest loss streak"
                value={`${simulation.p95LossStreak.toFixed(0)} trades`}
              />
              <TinyStat
                label="Historical expectancy"
                value={
                  sampleStats.expectancy === null
                    ? '—'
                    : `${sampleStats.expectancy >= 0 ? '+' : ''}${sampleStats.expectancy.toFixed(2)}R / trade`
                }
              />
              <TinyStat label="Random seed" value={`${seed}`} />
            </div>
          </section>

          <section className="rounded-2xl border border-amber-500/25 bg-amber-500/[.055] p-5 sm:p-6">
            <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-amber-600 dark:text-amber-400">
              How to use this
            </p>
            <p className="mt-2 text-sm font-medium">
              Plan risk around the 95th-percentile drawdown and losing
              streak—not only the median path.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {filteredBacktests.length < 30
                ? `Only ${filteredBacktests.length} trades match these filters, so the distribution is highly uncertain. `
                : ''}
              Bootstrap simulation resamples your historical outcomes with
              replacement. It measures sequence risk under similar conditions;
              it does not predict market changes or prove future profitability.
            </p>
          </section>
        </div>
      ) : (
        <section className="surface mt-4 p-8 text-center sm:p-12">
          <Sparkles className="mx-auto size-6 text-primary" />
          <h2 className="mt-3 text-sm font-semibold">No matching backtests</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Broaden the year, strategy, date, month, or weekday filters to run a
            simulation.
          </p>
        </section>
      )}
    </>
  );
}

function MonteCarloBandChart({
  bands,
  pathLength,
  simulations,
}: {
  bands: MonteCarloBandPoint[];
  pathLength: number;
  simulations: number;
}) {
  const width = 800;
  const height = 290;
  const padding = 24;
  const values = bands.flatMap((point) => [point.p5, point.p95, 0]);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const range = Math.max(maximum - minimum, 1);
  const xFor = (step: number) =>
    padding + (step / Math.max(pathLength, 1)) * (width - padding * 2);
  const yFor = (value: number) =>
    padding + ((maximum - value) / range) * (height - padding * 2);
  const bandPolygon = (
    upper: keyof MonteCarloBandPoint,
    lower: keyof MonteCarloBandPoint,
  ) =>
    [
      ...bands.map(
        (point) => `${xFor(point.step)},${yFor(Number(point[upper]))}`,
      ),
      ...bands
        .toReversed()
        .map((point) => `${xFor(point.step)},${yFor(Number(point[lower]))}`),
    ].join(' ');
  const medianPoints = bands
    .map((point) => `${xFor(point.step)},${yFor(point.median)}`)
    .join(' ');

  return (
    <article className="surface overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Percentile equity paths</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Median path with 50% and 90% probability bands across{' '}
            {simulations.toLocaleString()} runs.
          </p>
        </div>
        <Badge variant="outline">{pathLength} trades per path</Badge>
      </div>
      <div className="mt-5 h-72 w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
        >
          <title>Monte Carlo percentile equity chart</title>
          {Array.from({ length: 5 }, (_, index) => {
            const y = padding + (index / 4) * (height - padding * 2);
            return (
              <line
                key={index}
                x1={padding}
                x2={width - padding}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeDasharray="4 8"
              />
            );
          })}
          <line
            x1={padding}
            x2={width - padding}
            y1={yFor(0)}
            y2={yFor(0)}
            stroke="var(--muted-foreground)"
            strokeOpacity=".55"
            strokeDasharray="8 8"
          />
          <polygon
            points={bandPolygon('p95', 'p5')}
            fill="var(--primary)"
            opacity=".10"
          />
          <polygon
            points={bandPolygon('p75', 'p25')}
            fill="var(--primary)"
            opacity=".20"
          />
          <polyline
            points={medianPoints}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="3.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-[10px] text-muted-foreground">
        <CalendarLegend className="bg-primary" label="Median path" />
        <CalendarLegend
          className="bg-primary/40"
          label="25th–75th percentile"
        />
        <CalendarLegend className="bg-primary/20" label="5th–95th percentile" />
      </div>
    </article>
  );
}

function MonteCarloHistogram({ endings }: { endings: number[] }) {
  const binCount = 14;
  const minimum = endings[0] ?? 0;
  const maximum = endings.at(-1) ?? 0;
  const width = Math.max((maximum - minimum) / binCount, 1);
  const bins = Array.from({ length: binCount }, (_, index) => ({
    start: minimum + index * width,
    count: 0,
  }));
  endings.forEach((ending) => {
    const index = Math.min(
      binCount - 1,
      Math.max(0, Math.floor((ending - minimum) / width)),
    );
    bins[index].count += 1;
  });
  const maximumCount = Math.max(...bins.map((bin) => bin.count), 1);

  return (
    <article className="surface overflow-hidden p-5 sm:p-6">
      <h2 className="text-sm font-semibold">Ending-result distribution</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Frequency of total RR outcomes at the end of each simulated path.
      </p>
      <div className="mt-6 flex h-64 items-end gap-1.5 border-b border-border">
        {bins.map((bin, index) => (
          <div
            key={`${bin.start}-${index}`}
            className="group relative flex h-full flex-1 items-end"
          >
            <div
              className={`w-full rounded-t-sm transition hover:opacity-80 ${bin.start + width < 0 ? 'bg-destructive/65' : 'bg-primary/70'}`}
              style={{ height: `${(bin.count / maximumCount) * 100}%` }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-popover px-2 py-1 text-[9px] shadow group-hover:block">
              {bin.count} paths · {bin.start.toFixed(1)}R+
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
        <span>{minimum.toFixed(1)}R</span>
        <span>{maximum.toFixed(1)}R</span>
      </div>
    </article>
  );
}

function BacktestRiskSizing({
  backtests,
  combined = false,
  loading,
}: {
  backtests: SavedBacktest[];
  combined?: boolean;
  loading: boolean;
}) {
  const dateFieldId = useId();
  const [drawdownLimit, setDrawdownLimit] = useState(8);
  const [breachLimit, setBreachLimit] = useState(5);
  const [horizon, setHorizon] = useState(60);
  const [costR, setCostR] = useState(0);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const invalidDates = Boolean(from && to && from > to);
  const sample = useMemo(
    () =>
      backtests.filter(
        ({ backtestDate }) =>
          (!from || backtestDate >= from) && (!to || backtestDate <= to),
      ),
    [backtests, from, to],
  );
  const result = useMemo(
    () =>
      simulateBacktestRisk(sample, {
        combined,
        horizon,
        drawdownLimit,
        costR,
        random: seededRandom(73021),
      }),
    [sample, combined, horizon, drawdownLimit, costR],
  );
  const fiveMinuteCount = combined
    ? sample.filter((trade) => trade.timeframe === '5m').length
    : 0;
  const thinSample =
    sample.length < 30 ||
    result.days < 20 ||
    (combined &&
      (fiveMinuteCount < 10 || sample.length - fiveMinuteCount < 10));
  const passing = result.scenarios.findLast(
    (scenario) => scenario.breachRate <= breachLimit,
  );
  const suggested = !thinSample && result.netR > 0 ? passing : undefined;
  const percentage = (value: number) => `${value.toFixed(2)}%`;
  const controls = [
    {
      label: 'Max drawdown (%)',
      value: drawdownLimit,
      change: setDrawdownLimit,
      options: [3, 5, 8, 10, 15, 20],
    },
    {
      label: 'Max breach chance (%)',
      value: breachLimit,
      change: setBreachLimit,
      options: [1, 2, 5, 10, 20],
    },
    {
      label: 'Horizon (logged trade days)',
      value: horizon,
      change: setHorizon,
      options: [20, 60, 120, 250],
    },
    {
      label: 'Estimated costs per trade (R)',
      value: costR,
      change: setCostR,
      options: [0, 0.02, 0.05, 0.1, 0.2],
    },
  ];

  return (
    <section
      className="surface space-y-5 p-4 sm:p-6"
      aria-label="Backtest risk sizing"
    >
      <div>
        <h2 className="text-base font-semibold">Risk per trade</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Compare position risk as a percentage of account equity against your
          drawdown limit.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {controls.map(({ label, value, change, options }) => (
          <label key={label} className="grid gap-2 text-xs font-medium">
            {label}
            <select
              className="h-10 rounded-lg border border-input bg-card px-3 text-sm"
              value={value}
              onChange={(event) => change(Number(event.target.value))}
            >
              {options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label
          htmlFor={`${dateFieldId}-from`}
          className="grid gap-2 text-xs font-medium"
        >
          From date
          <Input
            id={`${dateFieldId}-from`}
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label
          htmlFor={`${dateFieldId}-to`}
          className="grid gap-2 text-xs font-medium"
        >
          Through date
          <Input
            id={`${dateFieldId}-to`}
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
      </div>
      {loading ? (
        <output className="block text-sm text-muted-foreground">
          Loading backtests…
        </output>
      ) : invalidDates ? (
        <output className="block text-sm text-muted-foreground">
          Choose a from date on or before the through date.
        </output>
      ) : !sample.length ? (
        <output className="block text-sm text-muted-foreground">
          No backtests match this date range.
        </output>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3" aria-live="polite">
            <BacktestStat
              label="Highest tested risk within limits"
              value={suggested ? percentage(suggested.risk) : '—'}
            />
            <BacktestStat
              label="Simulated breach chance"
              value={suggested ? percentage(suggested.breachRate) : '—'}
            />
            <BacktestStat
              label={`Sample · ${result.days} logged days`}
              value={`${sample.length} trades`}
            />
          </div>
          {thinSample ? (
            <p className="text-sm text-muted-foreground">
              A sizing estimate needs at least 30 trades across 20 logged days
              {combined
                ? ', including at least 10 trades from each strategy'
                : ''}
              . You can still compare scenarios below.
            </p>
          ) : result.netR <= 0 ? (
            <p className="text-sm text-muted-foreground">
              The sample has no positive net result after costs and same-day
              risk allocation. No size is suggested.
            </p>
          ) : !passing ? (
            <p className="text-sm text-muted-foreground">
              Every tested risk size exceeds the selected breach chance.
            </p>
          ) : null}
          {combined && (
            <p className="text-sm text-muted-foreground">
              Sample mix · {fiveMinuteCount} 5m trades and{' '}
              {sample.length - fiveMinuteCount} 15m trades.
              {suggested &&
                ` At ${percentage(suggested.risk)} per setup, the shared open-risk cap is ${percentage(2 * suggested.risk)} before costs.`}
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-left text-sm">
              <caption className="sr-only">
                Drawdown scenarios by risk per trade
              </caption>
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-2 py-2">
                    Risk per trade
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Breach chance
                  </th>
                  <th scope="col" className="px-2 py-2">
                    95th-percentile drawdown
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.scenarios.map((scenario) => (
                  <tr
                    key={scenario.risk}
                    className={`border-t border-border ${scenario === suggested ? 'bg-primary/10 font-semibold' : ''}`}
                  >
                    <th scope="row" className="px-2 py-2 font-medium">
                      {percentage(scenario.risk)}
                    </th>
                    <td className="px-2 py-2">
                      {percentage(scenario.breachRate)}
                      {scenario === suggested && (
                        <span className="sr-only"> · highest passing size</span>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {percentage(scenario.drawdown95)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {riskPathCount.toLocaleString('en-US')} simulated paths resample
            blocks of up to five consecutive logged trade days. Trades on the
            same date share a budget of {combined ? 'two' : 'one'} risk unit
            {combined ? 's' : ''}, divided evenly if the budget would be
            exceeded. The model counts losses before wins within each date
            because entry and exit times are unavailable. Estimates depend on
            the selected history and costs.
          </p>
        </>
      )}
    </section>
  );
}

function CombinedBacktesting({
  backtests,
  loading,
}: {
  backtests: SavedBacktest[];
  loading: boolean;
}) {
  const [tab, setTab] = useState<CombinedBacktestTab>('analytics');
  const [year, setYear] = useState('all');
  const [calendarMonth, setCalendarMonth] = useState(() =>
    manilaToday().slice(0, 7),
  );
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<
    string | null
  >(null);
  const years = availableYears(backtests.map((item) => item.backtestDate));
  const filteredBacktests = backtests.filter((item) =>
    isInYear(item.backtestDate, year),
  );
  const chronologicalBacktests = filteredBacktests.toSorted(
    (a, b) =>
      a.backtestDate.localeCompare(b.backtestDate) ||
      Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  const results = chronologicalBacktests.map((item) => item.resultR);
  const stats = performanceStats(results);
  const wins = filteredBacktests.filter((item) => item.resultR > 0).length;
  const losses = filteredBacktests.filter((item) => item.resultR < 0).length;
  const winRate = filteredBacktests.length
    ? (wins / filteredBacktests.length) * 100
    : null;
  const streaks = longestOutcomeStreaks(
    chronologicalBacktests.map((item) =>
      item.resultR > 0 ? 'Win' : item.resultR < 0 ? 'Loss' : 'Breakeven',
    ),
  );
  const bestDay = bestPerformanceBucket(
    filteredBacktests.map((item) => ({
      label: weekdayLabel(item.backtestDate),
      resultR: item.resultR,
    })),
  );
  const strategyResult = (timeframe: '5m' | '15m') => {
    const entries = filteredBacktests.filter(
      (item) => item.timeframe === timeframe,
    );
    const net = entries.reduce((total, item) => total + item.resultR, 0);
    const strategyWins = entries.filter((item) => item.resultR > 0).length;
    return {
      entries: entries.length,
      net,
      winRate: entries.length ? (strategyWins / entries.length) * 100 : null,
    };
  };
  const fiveMinute = strategyResult('5m');
  const fifteenMinute = strategyResult('15m');
  const formatStrategy = (strategy: ReturnType<typeof strategyResult>) =>
    strategy.entries
      ? `${strategy.net > 0 ? '+' : ''}${strategy.net.toFixed(1)}R · ${strategy.winRate?.toFixed(0)}% W`
      : '—';
  const tabs: {
    value: CombinedBacktestTab;
    label: string;
    icon: typeof CalendarDays;
  }[] = [
    { value: 'calendar', label: 'Calendar', icon: CalendarDays },
    { value: 'analytics', label: 'Analytics', icon: BarChart3 },
    { value: 'heatmap', label: 'Monthly Heatmap', icon: CalendarDays },
    { value: 'drawdown', label: 'Drawdown Lab', icon: TrendingDown },
    { value: 'risk-sizing', label: 'Risk Sizing', icon: ShieldCheck },
  ];

  return (
    <>
      <PageHeading
        eyebrow="Unified strategy review"
        title="Combined backtesting"
        description="One read-only performance view merging every saved GBPUSD 5m and 15m backtest."
      />
      <div
        role="tablist"
        aria-label="Combined backtesting sections"
        className="surface mb-5 overflow-x-auto p-1.5"
      >
        <div className="grid min-w-[800px] grid-cols-5 gap-1">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.value)}
                className={`tab-pill flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium ${active ? 'is-active bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
              >
                <Icon className="size-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
      {(tab === 'analytics' ||
        tab === 'heatmap' ||
        tab === 'drawdown' ||
        tab === 'risk-sizing') && (
        <YearFilter value={year} years={years} onChange={setYear} />
      )}
      {tab === 'calendar' && (
        <BacktestCalendar
          backtests={backtests}
          month={calendarMonth}
          selectedDate=""
          onMonthChange={setCalendarMonth}
          onResultSelect={setSelectedCalendarDate}
          mode="combined"
        />
      )}
      {tab === 'analytics' && (
        <div className="premium-enter space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BacktestStat
              label="Combined entries"
              value={`${filteredBacktests.length}`}
            />
            <BacktestStat
              label="Combined win rate"
              value={winRate === null ? '—' : `${winRate.toFixed(1)}%`}
            />
            <BacktestStat
              label="Combined net result"
              value={
                filteredBacktests.length
                  ? `${stats.net > 0 ? '+' : ''}${stats.net.toFixed(1)}R`
                  : '—'
              }
            />
            <BacktestStat
              label="Expectancy per entry"
              value={
                stats.expectancy === null
                  ? '—'
                  : `${stats.expectancy > 0 ? '+' : ''}${stats.expectancy.toFixed(2)}R`
              }
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <BacktestStat
              label={`5m strategy · ${fiveMinute.entries} entries`}
              value={formatStrategy(fiveMinute)}
            />
            <BacktestStat
              label={`15m strategy · ${fifteenMinute.entries} entries`}
              value={formatStrategy(fifteenMinute)}
            />
          </div>
          <BacktestEquityCurve
            backtests={filteredBacktests}
            title="Combined equity curve"
            description="Cumulative RR from 5m and 15m backtests merged in chronological order."
          />
          <OutcomeAnalytics
            title="Combined backtest outcomes"
            wins={wins}
            losses={losses}
            rows={[
              {
                label: 'Combined win rate',
                value: winRate === null ? '—' : `${winRate.toFixed(1)}%`,
              },
              {
                label: 'Average RR',
                value: filteredBacktests.length
                  ? `${stats.net / filteredBacktests.length >= 0 ? '+' : ''}${(stats.net / filteredBacktests.length).toFixed(2)}R`
                  : '—',
                tone:
                  stats.net > 0 ? 'win' : stats.net < 0 ? 'loss' : undefined,
              },
              {
                label: 'Profit factor',
                value: formatRatio(stats.profitFactor),
              },
              {
                label: 'Maximum drawdown',
                value: `${stats.maxDrawdown.toFixed(1)}R`,
                tone: stats.maxDrawdown > 0 ? 'loss' : undefined,
              },
              {
                label: 'Recovery factor',
                value: formatRatio(stats.recoveryFactor),
              },
              { label: 'Best weekday', value: bestDay },
              {
                label: 'Most wins in a row',
                value: filteredBacktests.length ? String(streaks.wins) : '—',
                tone: streaks.wins ? 'win' : undefined,
              },
              {
                label: 'Most losses in a row',
                value: filteredBacktests.length ? String(streaks.losses) : '—',
                tone: streaks.losses ? 'loss' : undefined,
              },
              {
                label: '5m contribution',
                value: formatStrategy(fiveMinute),
                tone:
                  fiveMinute.net > 0
                    ? 'win'
                    : fiveMinute.net < 0
                      ? 'loss'
                      : undefined,
              },
              {
                label: '15m contribution',
                value: formatStrategy(fifteenMinute),
                tone:
                  fifteenMinute.net > 0
                    ? 'win'
                    : fifteenMinute.net < 0
                      ? 'loss'
                      : undefined,
              },
            ]}
          />
        </div>
      )}
      {tab === 'heatmap' && (
        <BacktestMonthlyHeatmap
          backtests={filteredBacktests}
          onMonthSelect={(month) => {
            setCalendarMonth(month);
            setTab('calendar');
          }}
        />
      )}
      {tab === 'drawdown' && (
        <BacktestDrawdownLab backtests={filteredBacktests} />
      )}
      {tab === 'risk-sizing' && (
        <BacktestRiskSizing
          backtests={filteredBacktests}
          combined
          loading={loading}
        />
      )}
      <BacktestDayDialog
        date={selectedCalendarDate}
        backtests={backtests.filter(
          (item) => item.backtestDate === selectedCalendarDate,
        )}
        onOpenChange={(open) => !open && setSelectedCalendarDate(null)}
      />
    </>
  );
}
type DrawdownScenario = {
  key: string;
  label: string;
  removedTrades: number;
  removedNetR: number;
  remainingTrades: number;
  maxDrawdown: number;
  longestLossStreak: number;
  longestUnderwaterRun: number;
  netR: number;
  drawdownReduction: number;
  streakReduction: number;
};
function BacktestDrawdownLab({ backtests }: { backtests: SavedBacktest[] }) {
  const [rankingMetric, setRankingMetric] = useState<'drawdown' | 'streak'>(
    'drawdown',
  );
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const chronological = backtests.toSorted(
    (a, b) =>
      a.backtestDate.localeCompare(b.backtestDate) ||
      Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  const baselineResults = chronological.map((item) => item.resultR);
  const baselineStats = performanceStats(baselineResults);
  const baselineLossStreak = longestOutcomeStreaks(
    chronological.map((item) =>
      item.resultR > 0 ? 'Win' : item.resultR < 0 ? 'Loss' : 'Breakeven',
    ),
  ).losses;
  const baselineUnderwaterRun = longestUnderwaterRun(baselineResults);
  const monthKeys = [
    ...new Set(chronological.map((item) => item.backtestDate.slice(0, 7))),
  ].sort((a, b) => b.localeCompare(a));
  const formatMonth = (key: string) =>
    new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  const scenarios: DrawdownScenario[] = monthKeys.map((key) => {
    const removed = chronological.filter((item) =>
      item.backtestDate.startsWith(key),
    );
    const remaining = chronological.filter(
      (item) => !item.backtestDate.startsWith(key),
    );
    const remainingResults = remaining.map((item) => item.resultR);
    const stats = performanceStats(remainingResults);
    const longestLossStreak = longestOutcomeStreaks(
      remaining.map((item) =>
        item.resultR > 0 ? 'Win' : item.resultR < 0 ? 'Loss' : 'Breakeven',
      ),
    ).losses;
    return {
      key,
      label: formatMonth(key),
      removedTrades: removed.length,
      removedNetR: removed.reduce((sum, item) => sum + item.resultR, 0),
      remainingTrades: remaining.length,
      maxDrawdown: stats.maxDrawdown,
      longestLossStreak,
      longestUnderwaterRun: longestUnderwaterRun(remainingResults),
      netR: stats.net,
      drawdownReduction: baselineStats.maxDrawdown - stats.maxDrawdown,
      streakReduction: baselineLossStreak - longestLossStreak,
    };
  });
  const rankedScenarios = scenarios.toSorted((a, b) =>
    rankingMetric === 'drawdown'
      ? b.drawdownReduction - a.drawdownReduction ||
        b.streakReduction - a.streakReduction ||
        b.netR - a.netR
      : b.streakReduction - a.streakReduction ||
        b.drawdownReduction - a.drawdownReduction ||
        b.netR - a.netR,
  );
  const recommended = rankedScenarios[0];
  const selected =
    scenarios.find((scenario) => scenario.key === selectedMonth) ?? recommended;
  const scenarioBacktests = selected
    ? chronological.filter(
        (item) => !item.backtestDate.startsWith(selected.key),
      )
    : chronological;
  const selectedHelps = selected
    ? selected.drawdownReduction > 0 || selected.streakReduction > 0
    : false;
  const retention = selected
    ? (selected.remainingTrades / Math.max(chronological.length, 1)) * 100
    : 0;
  const formatEffect = (value: number, suffix: string) =>
    `${value > 0 ? '−' : value < 0 ? '+' : ''}${Math.abs(value).toFixed(suffix === 'R' ? 1 : 0)}${suffix}`;

  if (!backtests.length) {
    return (
      <section className="surface premium-enter p-6 text-center sm:p-10">
        <TrendingDown className="mx-auto size-6 text-primary" />
        <h2 className="mt-3 text-sm font-semibold">Drawdown Lab needs data</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Add 5m and 15m backtests first, then this lab can test every monthly
          exclusion scenario.
        </p>
      </section>
    );
  }

  return (
    <div className="premium-enter space-y-4">
      <section className="surface overflow-hidden p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <TrendingDown className="size-4 text-primary" />
              <h2 className="text-sm font-semibold">
                Monthly exclusion simulator
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              This keeps your saved data intact and recalculates the combined 5m
              + 15m sequence as if one specific calendar month never happened.
            </p>
          </div>
          <div className="w-full sm:w-56">
            <Label className="mb-2 block text-xs text-muted-foreground">
              Rank months by
            </Label>
            <Select
              value={rankingMetric}
              onValueChange={(value) => {
                if (value === 'drawdown' || value === 'streak') {
                  setRankingMetric(value);
                  setSelectedMonth(null);
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="drawdown">Drawdown reduction</SelectItem>
                <SelectItem value="streak">Loss-streak reduction</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {selected ? (
        <>
          <section
            className={`rounded-2xl border p-5 sm:p-6 ${selectedHelps ? 'border-emerald-500/25 bg-emerald-500/[.055]' : 'border-amber-500/25 bg-amber-500/[.055]'}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">
                  Historical answer
                </p>
                <h3 className="mt-1 text-lg font-semibold">
                  {selectedHelps
                    ? `Yes—excluding ${selected.label} improved at least one risk measure.`
                    : `No—excluding ${selected.label} did not reduce either risk measure.`}
                </h3>
                <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                  Maximum drawdown changes from{' '}
                  {baselineStats.maxDrawdown.toFixed(1)}R to{' '}
                  {selected.maxDrawdown.toFixed(1)}R; the longest losing streak
                  changes from {baselineLossStreak} to{' '}
                  {selected.longestLossStreak}. Net RR changes from{' '}
                  {baselineStats.net > 0 ? '+' : ''}
                  {baselineStats.net.toFixed(1)}R to{' '}
                  {selected.netR > 0 ? '+' : ''}
                  {selected.netR.toFixed(1)}R.
                </p>
              </div>
              <Badge variant="outline">
                {selected.removedTrades} entries excluded
              </Badge>
            </div>
            <div className="mt-4 rounded-xl border border-amber-500/20 bg-background/50 p-3 text-[11px] leading-relaxed text-muted-foreground">
              <strong className="text-foreground">
                Use this as a clue, not a rule.
              </strong>{' '}
              Removing the worst month after seeing the results can overfit the
              backtest. Validate any month filter on unseen data and check for a
              real seasonal or execution reason before changing your plan.
            </div>
          </section>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BacktestStat
              label="Maximum drawdown"
              value={`${baselineStats.maxDrawdown.toFixed(1)}R → ${selected.maxDrawdown.toFixed(1)}R`}
            />
            <BacktestStat
              label="Longest losing streak"
              value={`${baselineLossStreak} → ${selected.longestLossStreak}`}
            />
            <BacktestStat
              label="Longest underwater run"
              value={`${baselineUnderwaterRun} → ${selected.longestUnderwaterRun} entries`}
            />
            <BacktestStat
              label="Sample retained"
              value={`${retention.toFixed(0)}%`}
            />
          </div>

          <BacktestEquityCurve
            backtests={scenarioBacktests}
            title={`Scenario equity curve · without ${selected.label}`}
            description={`Simulated combined curve after excluding ${selected.removedTrades} entries from ${selected.label}. Your saved backtests are unchanged.`}
          />

          <section className="surface overflow-hidden p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">
                  Month-by-month impact ranking
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Select a month to inspect its scenario. The first row is the
                  strongest result for the chosen ranking metric.
                </p>
              </div>
              <div className="text-[10px] text-muted-foreground">
                Baseline: {baselineStats.maxDrawdown.toFixed(1)}R drawdown ·{' '}
                {baselineLossStreak} losses in a row
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {rankedScenarios.map((scenario, index) => {
                const active = selected.key === scenario.key;
                return (
                  <button
                    key={scenario.key}
                    type="button"
                    onClick={() => setSelectedMonth(scenario.key)}
                    className={`grid w-full gap-3 rounded-xl border p-3 text-left transition sm:grid-cols-[minmax(150px,1.3fr)_repeat(4,minmax(92px,1fr))] sm:items-center ${active ? 'border-primary/60 bg-primary/[.07] shadow-sm' : 'border-border hover:border-primary/35 hover:bg-muted/35'}`}
                  >
                    <span>
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        {scenario.label}
                        {index === 0 ? (
                          <Badge variant="secondary">Best impact</Badge>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">
                        {scenario.removedTrades} entries · month net{' '}
                        {scenario.removedNetR > 0 ? '+' : ''}
                        {scenario.removedNetR.toFixed(1)}R
                      </span>
                    </span>
                    <ScenarioValue
                      label="DD effect"
                      value={formatEffect(scenario.drawdownReduction, 'R')}
                      positive={scenario.drawdownReduction > 0}
                      negative={scenario.drawdownReduction < 0}
                    />
                    <ScenarioValue
                      label="Streak effect"
                      value={formatEffect(scenario.streakReduction, '')}
                      positive={scenario.streakReduction > 0}
                      negative={scenario.streakReduction < 0}
                    />
                    <ScenarioValue
                      label="Scenario net"
                      value={`${scenario.netR > 0 ? '+' : ''}${scenario.netR.toFixed(1)}R`}
                    />
                    <ScenarioValue
                      label="Sample left"
                      value={`${scenario.remainingTrades}`}
                      negative={scenario.remainingTrades < 20}
                    />
                  </button>
                );
              })}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
function ScenarioValue({
  label,
  value,
  positive = false,
  negative = false,
}: {
  label: string;
  value: string;
  positive?: boolean;
  negative?: boolean;
}) {
  return (
    <span>
      <span className="block text-[9px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span
        className={`mt-0.5 block text-sm font-semibold tabular-nums ${positive ? 'text-emerald-500' : negative ? 'text-destructive' : ''}`}
      >
        {value}
      </span>
    </span>
  );
}
function BacktestTabs({
  value,
  historyCount,
  showRiskSizing,
  onChange,
}: {
  value: BacktestTab;
  historyCount: number;
  showRiskSizing: boolean;
  onChange: (tab: BacktestTab) => void;
}) {
  const tabs = [
    { value: 'log', label: 'Log Backtest', icon: FlaskConical },
    { value: 'calendar', label: 'Calendar', icon: CalendarDays },
    { value: 'analytics', label: 'Analytics', icon: BarChart3 },
    { value: 'weekdays', label: 'Weekdays', icon: BarChart3 },
    { value: 'heatmap', label: 'Monthly Heatmap', icon: CalendarDays },
    { value: 'history', label: 'History', icon: BookOpenCheck },
    { value: 'risk-sizing', label: 'Risk Sizing', icon: ShieldCheck },
  ] as const;

  return (
    <div
      role="tablist"
      aria-label="Backtesting sections"
      className="surface mb-5 overflow-x-auto p-1.5"
    >
      <div
        className={`grid gap-1 ${showRiskSizing ? 'min-w-[980px] grid-cols-7' : 'min-w-[840px] grid-cols-6'}`}
      >
        {tabs
          .filter((tab) => showRiskSizing || tab.value !== 'risk-sizing')
          .map((tab) => {
            const Icon = tab.icon;
            const active = value === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(tab.value)}
                className={`tab-pill flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium ${active ? 'is-active bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
              >
                <Icon className="size-4" />
                {tab.label}
                {tab.value === 'history' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] ${active ? 'bg-primary-foreground/15' : 'bg-muted'}`}
                  >
                    {historyCount}
                  </span>
                )}
              </button>
            );
          })}
      </div>
    </div>
  );
}
type WeekdayBacktestStats = {
  key: string;
  label: string;
  entries: number;
  wins: number;
  losses: number;
  winRate: number | null;
  netR: number;
  expectancy: number | null;
  profitFactor: number | null;
  maxDrawdown: number;
  lossStreak: number;
  underwaterRun: number;
  edge: number | null;
  share: number;
};
const tradingWeekdays = [
  { key: 'Mon', label: 'Monday' },
  { key: 'Tue', label: 'Tuesday' },
  { key: 'Wed', label: 'Wednesday' },
  { key: 'Thu', label: 'Thursday' },
  { key: 'Fri', label: 'Friday' },
];
function BacktestWeekdayAnalytics({
  backtests,
  reward,
}: {
  backtests: SavedBacktest[];
  reward: 2 | 3;
}) {
  const requiredWinRate = 100 / (reward + 1);
  const weekdays: WeekdayBacktestStats[] = tradingWeekdays.map((weekday) => {
    const entries = backtests
      .filter((item) => weekdayLabel(item.backtestDate) === weekday.key)
      .toSorted(
        (a, b) =>
          a.backtestDate.localeCompare(b.backtestDate) ||
          Date.parse(a.createdAt) - Date.parse(b.createdAt),
      );
    const results = entries.map((item) => item.resultR);
    const stats = performanceStats(results);
    const wins = entries.filter((item) => item.resultR > 0).length;
    const losses = entries.filter((item) => item.resultR < 0).length;
    const winRate = entries.length ? (wins / entries.length) * 100 : null;
    return {
      key: weekday.key,
      label: weekday.label,
      entries: entries.length,
      wins,
      losses,
      winRate,
      netR: stats.net,
      expectancy: stats.expectancy,
      profitFactor: stats.profitFactor,
      maxDrawdown: stats.maxDrawdown,
      lossStreak: longestOutcomeStreaks(
        entries.map((item) =>
          item.resultR > 0 ? 'Win' : item.resultR < 0 ? 'Loss' : 'Breakeven',
        ),
      ).losses,
      underwaterRun: longestUnderwaterRun(results),
      edge: winRate === null ? null : winRate - requiredWinRate,
      share: backtests.length ? (entries.length / backtests.length) * 100 : 0,
    };
  });
  const activeWeekdays = weekdays.filter((day) => day.entries > 0);
  const bestWeekday = activeWeekdays.toSorted(
    (a, b) =>
      (b.expectancy ?? -Infinity) - (a.expectancy ?? -Infinity) ||
      b.netR - a.netR,
  )[0];
  const weakestWeekday = activeWeekdays.toSorted(
    (a, b) =>
      (a.expectancy ?? Infinity) - (b.expectancy ?? Infinity) ||
      a.netR - b.netR,
  )[0];
  const highestWinRate = activeWeekdays.toSorted(
    (a, b) => (b.winRate ?? 0) - (a.winRate ?? 0) || b.entries - a.entries,
  )[0];
  const profitableWeekdays = activeWeekdays.filter(
    (day) => day.netR > 0,
  ).length;
  const thinSamples = activeWeekdays.filter((day) => day.entries < 20);
  const confidenceLabel = (entries: number) =>
    entries >= 50
      ? 'Stronger sample'
      : entries >= 20
        ? 'Developing'
        : 'Low sample';
  const formatDay = (day: WeekdayBacktestStats | undefined) =>
    day
      ? `${day.label} · ${day.expectancy !== null && day.expectancy >= 0 ? '+' : ''}${day.expectancy?.toFixed(2)}R avg`
      : '—';

  if (!backtests.length) {
    return (
      <section className="surface premium-enter p-6 text-center sm:p-10">
        <BarChart3 className="mx-auto size-6 text-primary" />
        <h2 className="mt-3 text-sm font-semibold">No weekday data yet</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Log backtests with dates to compare Monday through Friday.
        </p>
      </section>
    );
  }

  return (
    <div className="premium-enter space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <BacktestStat label="Best expectancy" value={formatDay(bestWeekday)} />
        <BacktestStat
          label="Highest win rate"
          value={
            highestWinRate
              ? `${highestWinRate.label} · ${highestWinRate.winRate?.toFixed(1)}%`
              : '—'
          }
        />
        <BacktestStat
          label="Weakest expectancy"
          value={formatDay(weakestWeekday)}
        />
        <BacktestStat
          label="Profitable weekdays"
          value={`${profitableWeekdays} / ${activeWeekdays.length || 5}`}
        />
      </div>

      <section className="surface overflow-hidden p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="size-4 text-primary" />
              <h2 className="text-sm font-semibold">Monday–Friday edge map</h2>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Each day is measured against the {requiredWinRate.toFixed(1)}%
              breakeven win rate for this +{reward}R / -1R strategy.
            </p>
          </div>
          <Badge variant="outline">{backtests.length} dated entries</Badge>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {weekdays.map((day) => {
            const positive = day.netR > 0;
            const negative = day.netR < 0;
            return (
              <article
                key={day.key}
                className={`rounded-2xl border p-4 ${positive ? 'border-emerald-500/25 bg-emerald-500/[.045]' : negative ? 'border-destructive/25 bg-destructive/[.035]' : 'border-border bg-muted/20'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">{day.label}</h3>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {day.entries} entries · {confidenceLabel(day.entries)}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-semibold tabular-nums ${positive ? 'text-emerald-500' : negative ? 'text-destructive' : ''}`}
                  >
                    {day.netR > 0 ? '+' : ''}
                    {day.netR.toFixed(1)}R
                  </span>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>Win rate</span>
                    <span>
                      {day.winRate === null
                        ? '—'
                        : `${day.winRate.toFixed(1)}%`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${day.winRate !== null && day.winRate >= requiredWinRate ? 'bg-emerald-500' : 'bg-destructive'}`}
                      style={{ width: `${day.winRate ?? 0}%` }}
                    />
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <TinyStat
                    label="Expectancy"
                    value={
                      day.expectancy === null
                        ? '—'
                        : `${day.expectancy >= 0 ? '+' : ''}${day.expectancy.toFixed(2)}R`
                    }
                  />
                  <TinyStat
                    label="Edge"
                    value={
                      day.edge === null
                        ? '—'
                        : `${day.edge >= 0 ? '+' : ''}${day.edge.toFixed(1)}%`
                    }
                  />
                  <TinyStat
                    label="Max DD"
                    value={`${day.maxDrawdown.toFixed(1)}R`}
                  />
                  <TinyStat label="Loss streak" value={`${day.lossStreak}`} />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="surface overflow-hidden p-5 sm:p-6">
        <div>
          <h2 className="text-sm font-semibold">Detailed weekday comparison</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Exact performance, risk, and sample-distribution metrics for every
            weekday.
          </p>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-b border-border text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-3 pr-4 font-semibold">Day</th>
                <th className="px-3 py-3 font-semibold">Trades</th>
                <th className="px-3 py-3 font-semibold">W / L</th>
                <th className="px-3 py-3 font-semibold">Win rate</th>
                <th className="px-3 py-3 font-semibold">Net RR</th>
                <th className="px-3 py-3 font-semibold">Expectancy</th>
                <th className="px-3 py-3 font-semibold">Profit factor</th>
                <th className="px-3 py-3 font-semibold">Max DD</th>
                <th className="px-3 py-3 font-semibold">Loss streak</th>
                <th className="pl-3 py-3 font-semibold">Sample share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {weekdays.map((day) => (
                <tr key={day.key} className="transition hover:bg-muted/25">
                  <td className="py-3 pr-4 font-semibold">{day.label}</td>
                  <td className="px-3 py-3 tabular-nums">{day.entries}</td>
                  <td className="px-3 py-3 tabular-nums">
                    {day.wins} / {day.losses}
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {day.winRate === null ? '—' : `${day.winRate.toFixed(1)}%`}
                  </td>
                  <td
                    className={`px-3 py-3 font-semibold tabular-nums ${day.netR > 0 ? 'text-emerald-500' : day.netR < 0 ? 'text-destructive' : ''}`}
                  >
                    {day.netR > 0 ? '+' : ''}
                    {day.netR.toFixed(1)}R
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {day.expectancy === null
                      ? '—'
                      : `${day.expectancy >= 0 ? '+' : ''}${day.expectancy.toFixed(2)}R`}
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {formatRatio(day.profitFactor)}
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {day.maxDrawdown.toFixed(1)}R
                  </td>
                  <td className="px-3 py-3 tabular-nums">{day.lossStreak}</td>
                  <td className="pl-3 py-3 tabular-nums">
                    {day.share.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-primary/20 bg-primary/[.045] p-5 sm:p-6">
        <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-primary">
          Interpretation
        </p>
        <p className="mt-2 text-sm font-medium">
          {bestWeekday && weakestWeekday
            ? `${bestWeekday.label} currently has the strongest expectancy, while ${weakestWeekday.label} is the weakest.`
            : 'More dated entries are needed for a weekday comparison.'}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {thinSamples.length
            ? `${thinSamples.map((day) => day.label).join(', ')} ${thinSamples.length === 1 ? 'has' : 'have'} fewer than 20 trades, so treat the ranking as preliminary. `
            : ''}
          A weak historical weekday is a research signal, not automatically a
          day to stop trading. Validate the pattern on newer, unseen trades
          before changing your execution plan.
        </p>
      </section>
    </div>
  );
}
type MonthlyHeatmapResult = CalendarDayResult & {
  year: string;
  month: number;
  key: string;
};
const shortMonthNames = [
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
function BacktestMonthlyHeatmap({
  backtests,
  onMonthSelect,
}: {
  backtests: SavedBacktest[];
  onMonthSelect: (month: string) => void;
}) {
  const years = [
    ...new Set(backtests.map((item) => item.backtestDate.slice(0, 4))),
  ].sort((a, b) => b.localeCompare(a));
  const monthlyResults = backtests.reduce<Map<string, CalendarDayResult>>(
    (results, item) => {
      const key = item.backtestDate.slice(0, 7);
      const current = results.get(key) ?? {
        trades: 0,
        wins: 0,
        losses: 0,
        netR: 0,
      };
      current.trades += 1;
      current.wins += item.resultR > 0 ? 1 : 0;
      current.losses += item.resultR < 0 ? 1 : 0;
      current.netR += item.resultR;
      results.set(key, current);
      return results;
    },
    new Map(),
  );
  const cells: MonthlyHeatmapResult[] = years.flatMap((year) =>
    shortMonthNames.map((_, month) => {
      const key = `${year}-${String(month + 1).padStart(2, '0')}`;
      return {
        year,
        month,
        key,
        ...(monthlyResults.get(key) ?? {
          trades: 0,
          wins: 0,
          losses: 0,
          netR: 0,
        }),
      };
    }),
  );
  const activeMonths = cells.filter((cell) => cell.trades > 0);
  const strongestMonth = activeMonths.toSorted((a, b) => b.netR - a.netR)[0];
  const weakestMonth = activeMonths.toSorted((a, b) => a.netR - b.netR)[0];
  const positiveMonths = activeMonths.filter((cell) => cell.netR > 0).length;
  const maxAbsoluteResult = Math.max(
    1,
    ...activeMonths.map((cell) => Math.abs(cell.netR)),
  );
  const formatMonthResult = (cell: MonthlyHeatmapResult | undefined) =>
    cell
      ? `${shortMonthNames[cell.month]} ${cell.year} · ${cell.netR > 0 ? '+' : ''}${cell.netR}R`
      : '—';

  return (
    <div className="premium-enter space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <BacktestStat label="Active months" value={`${activeMonths.length}`} />
        <BacktestStat
          label="Positive months"
          value={
            activeMonths.length
              ? `${positiveMonths} / ${activeMonths.length}`
              : '—'
          }
        />
        <BacktestStat
          label="Strongest month"
          value={formatMonthResult(strongestMonth)}
        />
        <BacktestStat
          label="Weakest month"
          value={formatMonthResult(weakestMonth)}
        />
      </div>
      <section className="surface overflow-hidden p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-primary" />
              <h2 className="text-sm font-semibold">
                Monthly performance heatmap
              </h2>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Compare net RR by month. Select an active month to open its daily
              calendar.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-rose-500/60" /> Loss
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-muted" /> No trades
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-emerald-500/60" /> Profit
            </span>
          </div>
        </div>
        {activeMonths.length ? (
          <div className="mt-5 overflow-x-auto pb-2">
            <div className="min-w-[880px]">
              <div className="grid grid-cols-[64px_repeat(12,minmax(58px,1fr))] gap-1.5">
                <div />
                {shortMonthNames.map((month) => (
                  <div
                    key={month}
                    className="pb-1 text-center text-[10px] font-semibold uppercase tracking-[.12em] text-muted-foreground"
                  >
                    {month}
                  </div>
                ))}
                {years.map((year) => (
                  <Fragment key={year}>
                    <div className="flex items-center text-xs font-semibold text-muted-foreground">
                      {year}
                    </div>
                    {cells
                      .filter((cell) => cell.year === year)
                      .map((cell) => {
                        const intensity =
                          Math.abs(cell.netR) / maxAbsoluteResult;
                        const backgroundColor =
                          cell.trades === 0
                            ? undefined
                            : cell.netR > 0
                              ? `rgba(16, 185, 129, ${0.12 + intensity * 0.46})`
                              : cell.netR < 0
                                ? `rgba(244, 63, 94, ${0.12 + intensity * 0.46})`
                                : 'rgba(148, 163, 184, 0.16)';
                        return (
                          <button
                            key={cell.key}
                            type="button"
                            disabled={!cell.trades}
                            aria-label={
                              cell.trades
                                ? `${shortMonthNames[cell.month]} ${cell.year}: ${cell.netR > 0 ? '+' : ''}${cell.netR}R, ${cell.wins} wins and ${cell.losses} losses`
                                : `${shortMonthNames[cell.month]} ${cell.year}: no backtests`
                            }
                            onClick={() => onMonthSelect(cell.key)}
                            style={{ backgroundColor }}
                            className={`group min-h-16 rounded-lg border px-1.5 py-2 text-center transition duration-200 ${
                              cell.trades
                                ? 'border-border/70 hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md'
                                : 'cursor-default border-border/40 bg-muted/35 text-muted-foreground/45'
                            }`}
                          >
                            {cell.trades ? (
                              <>
                                <span className="block text-sm font-semibold tabular-nums">
                                  {cell.netR > 0 ? '+' : ''}
                                  {cell.netR}R
                                </span>
                                <span className="mt-1 block text-[9px] font-medium opacity-75">
                                  {cell.wins}W · {cell.losses}L
                                </span>
                              </>
                            ) : (
                              <span className="text-xs">—</span>
                            )}
                          </button>
                        );
                      })}
                  </Fragment>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            Log a backtest to begin the monthly heatmap.
          </div>
        )}
      </section>
    </div>
  );
}
type CalendarDayResult = {
  trades: number;
  wins: number;
  losses: number;
  netR: number;
};
function BacktestCalendar({
  backtests,
  month,
  selectedDate,
  onMonthChange,
  onDateSelect,
  onResultSelect,
  mode = 'backtest',
  instrument = 'GBPUSD',
}: {
  backtests: SavedBacktest[];
  month: string;
  selectedDate: string;
  onMonthChange: (month: string) => void;
  onDateSelect?: (date: string) => void;
  onResultSelect?: (date: string) => void;
  mode?: 'backtest' | 'live' | 'combined';
  instrument?: SavedBacktest['instrument'];
}) {
  const [year, monthNumber] = month.split('-').map(Number);
  const firstWeekday = new Date(year, monthNumber - 1, 1).getDay();
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const resultsByDate = backtests.reduce<Map<string, CalendarDayResult>>(
    (results, item) => {
      if (!item.backtestDate.startsWith(`${month}-`)) return results;
      const current = results.get(item.backtestDate) ?? {
        trades: 0,
        wins: 0,
        losses: 0,
        netR: 0,
      };
      current.trades += 1;
      current.wins += item.resultR > 0 ? 1 : 0;
      current.losses += item.resultR < 0 ? 1 : 0;
      current.netR += item.resultR;
      results.set(item.backtestDate, current);
      return results;
    },
    new Map(),
  );
  const monthResults = [...resultsByDate.values()].reduce<CalendarDayResult>(
    (total, day) => ({
      trades: total.trades + day.trades,
      wins: total.wins + day.wins,
      losses: total.losses + day.losses,
      netR: total.netR + day.netR,
    }),
    { trades: 0, wins: 0, losses: 0, netR: 0 },
  );
  const monthLabel = new Date(year, monthNumber - 1, 1).toLocaleDateString(
    undefined,
    {
      month: 'long',
      year: 'numeric',
    },
  );
  const changeMonth = (offset: number) => {
    const next = new Date(year, monthNumber - 1 + offset, 1);
    onMonthChange(
      `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`,
    );
  };
  const cells = Array.from(
    { length: Math.ceil((firstWeekday + daysInMonth) / 7) * 7 },
    (_, index) => {
      const day = index - firstWeekday + 1;
      return day > 0 && day <= daysInMonth ? day : null;
    },
  );

  return (
    <section className="surface mb-5 overflow-hidden p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />
            <h2 className="text-sm font-semibold">Win / loss calendar</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {mode === 'combined'
              ? 'Merged daily GBPUSD results from both strategies. Select a result day to review its 5m and 15m entries.'
              : `Daily ${instrument} results. Select a result day to review it, or an empty day to log another ${mode === 'live' ? 'trade' : 'backtest'}.`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9"
            aria-label="Previous month"
            onClick={() => changeMonth(-1)}
          >
            <ChevronLeft />
          </Button>
          <div className="min-w-36 text-center text-sm font-semibold">
            {monthLabel}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9"
            aria-label="Next month"
            onClick={() => changeMonth(1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2 sm:max-w-xl">
        <CalendarSummary label="Trades" value={`${monthResults.trades}`} />
        <CalendarSummary
          label="Wins"
          value={`${monthResults.wins}`}
          tone="win"
        />
        <CalendarSummary
          label="Losses"
          value={`${monthResults.losses}`}
          tone="loss"
        />
        <CalendarSummary
          label="Net"
          value={`${monthResults.netR > 0 ? '+' : ''}${monthResults.netR.toFixed(1)}R`}
          tone={
            monthResults.netR > 0
              ? 'win'
              : monthResults.netR < 0
                ? 'loss'
                : undefined
          }
        />
      </div>
      <div className="mt-5 grid grid-cols-7 border-l border-t border-border text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="border-b border-r border-border py-2">
            <span className="sm:hidden">{day.charAt(0)}</span>
            <span className="hidden sm:inline">{day}</span>
          </div>
        ))}
        {cells.map((day, index) => {
          if (day === null) {
            return (
              <div
                key={`empty-${index}`}
                className="min-h-16 border-b border-r border-border bg-muted/15 sm:min-h-24"
              />
            );
          }
          const date = `${month}-${String(day).padStart(2, '0')}`;
          const result = resultsByDate.get(date);
          const tone = result
            ? result.netR > 0
              ? 'border-emerald-500/30 bg-emerald-500/[.08] hover:bg-emerald-500/[.13]'
              : result.netR < 0
                ? 'border-destructive/30 bg-destructive/[.08] hover:bg-destructive/[.13]'
                : 'bg-muted/45 hover:bg-muted/65'
            : 'hover:bg-primary/[.04]';
          return (
            <button
              key={date}
              type="button"
              disabled={mode === 'combined' && !result}
              aria-label={`${formatBacktestDate(date)}${result ? `, ${result.wins} wins, ${result.losses} losses, ${result.netR.toFixed(1)} R` : ', no trades'}`}
              onClick={() =>
                result && onResultSelect
                  ? onResultSelect(date)
                  : onDateSelect?.(date)
              }
              className={`min-h-16 border-b border-r border-border p-1.5 text-left transition sm:min-h-24 sm:p-2 ${tone} ${mode === 'combined' && !result ? 'cursor-default' : ''} ${selectedDate === date ? 'relative z-10 ring-2 ring-inset ring-primary' : ''}`}
            >
              <span className="text-xs font-semibold">{day}</span>
              {result && (
                <span className="mt-1 flex flex-col gap-0.5">
                  <span
                    className={`text-[10px] font-semibold sm:text-xs ${result.netR > 0 ? 'text-emerald-500' : result.netR < 0 ? 'text-destructive' : 'text-foreground'}`}
                  >
                    {result.netR > 0 ? '+' : ''}
                    {result.netR.toFixed(1)}R
                  </span>
                  <span className="hidden text-[9px] text-muted-foreground sm:block">
                    {result.wins}W · {result.losses}L
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-[10px] text-muted-foreground">
        <CalendarLegend className="bg-emerald-500" label="Winning day" />
        <CalendarLegend className="bg-destructive" label="Losing day" />
        <CalendarLegend className="bg-muted-foreground" label="Breakeven" />
      </div>
    </section>
  );
}
function BacktestDayDialog({
  date,
  backtests,
  onOpenChange,
}: {
  date: string | null;
  backtests: SavedBacktest[];
  onOpenChange: (open: boolean) => void;
}) {
  const netR = backtests.reduce((total, item) => total + item.resultR, 0);

  return (
    <Dialog open={Boolean(date)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {date ? formatBacktestDate(date) : 'Backtest screenshots'}
          </DialogTitle>
          <DialogDescription>
            {backtests.length}{' '}
            {backtests.length === 1 ? 'backtest' : 'backtests'}
            {' · '}
            {netR > 0 ? '+' : ''}
            {netR.toFixed(1)}R total
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {backtests.map((backtest, index) => (
            <article
              key={backtest.id}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                <div>
                  <p className="text-sm font-semibold">{backtest.instrument}</p>
                  <p className="text-xs text-muted-foreground">
                    {backtest.instrument === 'GBPUSD' &&
                      `${backtest.timeframe} `}
                    Backtest {index + 1}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Badge
                    variant="secondary"
                    className={
                      backtest.resultR > 0
                        ? 'bg-emerald-500/10 text-emerald-500'
                        : backtest.resultR < 0
                          ? 'bg-destructive/10 text-destructive'
                          : ''
                    }
                  >
                    {backtest.resultR > 0 ? '+' : ''}
                    {backtest.resultR}R
                  </Badge>
                  {backtest.instrument === 'GBPUSD' && (
                    <Badge variant="outline">{backtest.timeframe}</Badge>
                  )}
                </div>
              </div>
              {backtest.imageUrl ? (
                <figure className="p-3">
                  <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
                    <Image
                      src={backtest.imageUrl}
                      alt={`${backtest.instrument} backtest chart from ${date ? formatBacktestDate(date) : 'selected day'}`}
                      fill
                      sizes="(max-width: 768px) 90vw, 820px"
                      className="object-contain"
                    />
                  </div>
                  <figcaption className="mt-2 text-center text-xs font-medium text-muted-foreground">
                    Backtest chart screenshot
                  </figcaption>
                </figure>
              ) : (
                <p className="p-8 text-center text-xs text-muted-foreground">
                  No screenshot was saved for this backtest.
                </p>
              )}
            </article>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
function CalendarSummary({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'win' | 'loss';
}) {
  return (
    <div className="rounded-xl bg-muted/45 px-2.5 py-2">
      <p className="text-[9px] text-muted-foreground">{label}</p>
      <p
        className={`mt-0.5 text-sm font-semibold ${tone === 'win' ? 'text-emerald-500' : tone === 'loss' ? 'text-destructive' : ''}`}
      >
        {value}
      </p>
    </div>
  );
}
function CalendarLegend({
  className,
  label,
}: {
  className: string;
  label: string;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2 rounded-full ${className}`} />
      {label}
    </span>
  );
}
function EquityCurveCard({
  values,
  title,
  description,
  countLabel,
}: {
  values: number[];
  title: string;
  description: string;
  countLabel: string;
}) {
  const gradientId = `equity-${useId().replaceAll(':', '')}`;
  const curve = values.reduce<number[]>(
    (points, value) => [...points, points.at(-1)! + value],
    [0],
  );
  const net = curve.at(-1) ?? 0;
  const min = Math.min(...curve, 0) - 1;
  const max = Math.max(...curve, 0) + 1;
  const range = Math.max(max - min, 1);
  const yFor = (value: number) => 210 - ((value - min) / range) * 185;
  const points = curve
    .map(
      (value, index) =>
        `${(index / Math.max(curve.length - 1, 1)) * 760},${yFor(value)}`,
    )
    .join(' ');
  const areaPoints = `0,210 ${points} 760,210`;
  let peak = 0;
  let maxDrawdown = 0;
  curve.forEach((point) => {
    peak = Math.max(peak, point);
    maxDrawdown = Math.max(maxDrawdown, peak - point);
  });

  return (
    <article className="surface equity-card overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-[9px] font-semibold uppercase tracking-[.18em] text-primary">
            Growth profile
          </p>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="mt-1 max-w-xl text-xs text-muted-foreground">
            {description}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge
            variant="outline"
            className={net >= 0 ? 'text-emerald-500' : 'text-destructive'}
          >
            Net {net > 0 ? '+' : ''}
            {net.toFixed(1)}R
          </Badge>
          <Badge variant="outline">Peak {peak.toFixed(1)}R</Badge>
          <Badge variant="outline" className="text-destructive">
            Max DD {maxDrawdown.toFixed(1)}R
          </Badge>
        </div>
      </div>
      <div className="relative mt-5 h-56 sm:h-72">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex flex-col justify-between py-2 text-[9px] text-muted-foreground">
          <span>{max.toFixed(1)}R</span>
          <span>{min.toFixed(1)}R</span>
        </div>
        <svg
          viewBox="0 0 760 230"
          className="h-full w-full overflow-visible pl-8"
          preserveAspectRatio="none"
          aria-label={`${title} ending at ${net.toFixed(1)}R`}
        >
          <title>{title}</title>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity=".34" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </linearGradient>
            <filter
              id={`${gradientId}-glow`}
              x="-20%"
              y="-20%"
              width="140%"
              height="140%"
            >
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {[25, 71, 117, 163, 209].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="760"
              y2={y}
              stroke="currentColor"
              className="text-border"
              strokeDasharray="3 7"
            />
          ))}
          <line
            x1="0"
            y1={yFor(0)}
            x2="760"
            y2={yFor(0)}
            stroke="var(--muted-foreground)"
            strokeOpacity=".4"
            strokeDasharray="8 8"
          />
          <polygon points={areaPoints} fill={`url(#${gradientId})`} />
          <polyline
            points={points}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="3.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            filter={`url(#${gradientId}-glow)`}
            className="equity-line"
          />
          <circle
            cx="760"
            cy={yFor(net)}
            r="5"
            fill="var(--primary)"
            stroke="var(--card)"
            strokeWidth="3"
            className="equity-endpoint"
          />
        </svg>
      </div>
      <div className="mt-2 flex justify-between text-[9px] text-muted-foreground">
        <span>0R starting point</span>
        <span>{countLabel}</span>
      </div>
    </article>
  );
}

function BacktestEquityCurve({
  backtests,
  title = 'Backtest equity curve',
  description = 'Cumulative RR across saved GBPUSD backtests, ordered by test date.',
}: {
  backtests: SavedBacktest[];
  title?: string;
  description?: string;
}) {
  const chronological = backtests.toSorted(
    (a, b) =>
      a.backtestDate.localeCompare(b.backtestDate) ||
      Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  return (
    <EquityCurveCard
      values={chronological.map((item) => item.resultR)}
      title={title}
      description={description}
      countLabel={
        backtests.length
          ? `${backtests.length} tested entr${backtests.length === 1 ? 'y' : 'ies'}`
          : 'No entries yet'
      }
    />
  );
}

function LiveEquityCurve({ trades }: { trades: SavedTrade[] }) {
  const chronological = trades
    .filter((trade) => trade.outcome !== null)
    .toSorted(
      (a, b) =>
        a.tradeDate.localeCompare(b.tradeDate) ||
        a.tradeTime.localeCompare(b.tradeTime) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
  return (
    <EquityCurveCard
      values={chronological.map((trade) => trade.resultR)}
      title="Live equity curve"
      description="Cumulative RR from completed live entries, ordered by London date and time."
      countLabel={
        chronological.length
          ? `${chronological.length} completed entr${chronological.length === 1 ? 'y' : 'ies'}`
          : 'Complete a trade to begin'
      }
    />
  );
}

function BacktestStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}
function YearFilter({
  value,
  years,
  onChange,
}: {
  value: string;
  years: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="mb-5 flex justify-end">
      <div className="flex w-full items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 sm:w-auto">
        <Label className="shrink-0 text-xs text-muted-foreground">Period</Label>
        <Select
          value={value}
          onValueChange={(nextValue) => {
            if (nextValue) onChange(nextValue);
          }}
        >
          <SelectTrigger
            className="h-9 min-w-0 flex-1 sm:w-36"
            aria-label="Filter performance by year"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All time</SelectItem>
            {years.map((year) => (
              <SelectItem key={year} value={year}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
function formatBacktestDate(value: string) {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
function Journal({
  trades,
  loading,
  onChanged,
}: {
  trades: SavedTrade[];
  loading: boolean;
  onChanged: () => Promise<void>;
}) {
  const [journalTab, setJournalTab] = useState<JournalTab>('analytics');
  const [journalYear, setJournalYear] = useState('all');
  const [journalDate, setJournalDate] = useState(londonToday);
  const [calendarMonth, setCalendarMonth] = useState(() =>
    londonToday().slice(0, 7),
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [completeTarget, setCompleteTarget] = useState<SavedTrade | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedTrade | null>(null);
  const [deleting, setDeleting] = useState(false);
  const analyticsYears = availableYears(trades.map((item) => item.tradeDate));
  const filteredTrades = trades.filter((item) =>
    isInYear(item.tradeDate, journalYear),
  );
  const completed = filteredTrades.filter((item) => item.outcome !== null);
  const wins = completed.filter((item) => item.outcome === 'Win').length;
  const losses = completed.filter((item) => item.outcome === 'Loss').length;
  const netR = completed.reduce((total, item) => total + item.resultR, 0);
  const liveStreaks = longestOutcomeStreaks(
    completed.map((item) => item.outcome!),
  );
  const chronologicalCompleted = completed.toSorted(
    (a, b) =>
      a.tradeDate.localeCompare(b.tradeDate) ||
      a.tradeTime.localeCompare(b.tradeTime) ||
      Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  const livePerformance = performanceStats(
    chronologicalCompleted.map((item) => item.resultR),
  );
  const liveWinRate = completed.length ? (wins / completed.length) * 100 : null;
  const averageLiveReward = completed.length
    ? completed.reduce(
        (sum, trade) => sum + (trade.timeframe === '5m' ? 2 : 3),
        0,
      ) / completed.length
    : null;
  const liveBreakevenWinRate =
    averageLiveReward === null ? null : 100 / (averageLiveReward + 1);
  const strategyPerformanceLabel = (timeframe: '5m' | '15m') => {
    const entries = completed.filter((trade) => trade.timeframe === timeframe);
    if (!entries.length) return '—';
    const strategyWins = entries.filter(
      (trade) => trade.outcome === 'Win',
    ).length;
    const strategyNetR = entries.reduce(
      (total, trade) => total + trade.resultR,
      0,
    );
    return `${entries.length} trades · ${strategyWins}/${entries.length} wins · ${strategyNetR > 0 ? '+' : ''}${strategyNetR.toFixed(1)}R`;
  };
  const bestLiveDay = bestPerformanceBucket(
    completed.map((item) => ({
      label: weekdayLabel(item.tradeDate),
      resultR: item.resultR,
    })),
  );
  const bestEntryHour = bestPerformanceBucket(
    completed.map((item) => ({
      label: `${item.tradeTime.slice(0, 2)}:00`,
      resultR: item.resultR,
    })),
  );
  const winningMae = completed
    .filter((item) => item.outcome === 'Win' && item.maePips !== null)
    .map((item) => item.maePips!);
  const averageWinningMae = winningMae.length
    ? winningMae.reduce((sum, value) => sum + value, 0) / winningMae.length
    : null;
  const calendarTrades: SavedBacktest[] = trades
    .filter((item) => item.outcome !== null)
    .map((item) => ({
      id: item.id,
      instrument: 'GBPUSD',
      timeframe: item.timeframe,
      resultR: item.resultR,
      backtestDate: item.tradeDate,
      imageUrl: item.imageUrl,
      createdAt: item.createdAt,
    }));
  const openTrade = (date = londonToday()) => {
    setJournalDate(date);
    setDialogOpen(true);
  };
  const deleteTrade = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const response = await fetch(`/api/trades/${deleteTarget.id}`, {
      method: 'DELETE',
    });
    if (response.ok) {
      await onChanged();
      setDeleteTarget(null);
    }
    setDeleting(false);
  };
  return (
    <>
      <PageHeading
        eyebrow="Live execution record"
        title="GBPUSD trading journal"
        description="Your London-session live trades across the 5m (+2R / -1R) and 15m (+3R / -1R) strategies."
        action={
          <Button onClick={() => openTrade()}>
            <Plus /> Add trade
          </Button>
        }
      />
      <JournalTabs
        value={journalTab}
        tradeCount={trades.length}
        onChange={setJournalTab}
      />
      {journalTab === 'analytics' ? (
        <YearFilter
          value={journalYear}
          years={analyticsYears}
          onChange={setJournalYear}
        />
      ) : null}
      {journalTab === 'calendar' ? (
        <BacktestCalendar
          backtests={calendarTrades}
          month={calendarMonth}
          selectedDate={journalDate}
          onMonthChange={setCalendarMonth}
          mode="live"
          onResultSelect={(date) => {
            setJournalDate(date);
            setSelectedDay(date);
          }}
          onDateSelect={(date) => {
            setJournalTab('trades');
            openTrade(date);
          }}
        />
      ) : null}
      {journalTab === 'analytics' ? (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              label="Live trades"
              value={loading ? '…' : `${filteredTrades.length}`}
              detail="GBPUSD · London · 5m + 15m"
              icon={BookOpenCheck}
            />
            <Metric
              label="Win rate"
              value={
                loading
                  ? '…'
                  : completed.length
                    ? `${Math.round((wins / completed.length) * 100)}%`
                    : '—'
              }
              detail={`${wins} winning trade${wins === 1 ? '' : 's'}`}
              positive={wins > 0}
              icon={Target}
            />
            <Metric
              label="Net RR"
              value={
                loading
                  ? '…'
                  : completed.length
                    ? `${netR > 0 ? '+' : ''}${netR.toFixed(1)}R`
                    : '—'
              }
              detail="Cumulative live-trade result"
              positive={netR > 0}
              icon={TrendingUp}
            />
            <Metric
              label="Open trades"
              value={
                loading ? '…' : String(filteredTrades.length - completed.length)
              }
              detail="Waiting for a final result"
              icon={Activity}
            />
          </div>
          <div className="premium-enter space-y-4">
            <LiveEquityCurve trades={filteredTrades} />
            <OutcomeAnalytics
              title="Live trade outcomes"
              wins={wins}
              losses={losses}
              rows={[
                {
                  label: 'Win rate',
                  value: completed.length
                    ? `${Math.round((wins / completed.length) * 100)}%`
                    : '—',
                },
                {
                  label: 'Net RR',
                  value: completed.length
                    ? `${netR > 0 ? '+' : ''}${netR.toFixed(1)}R`
                    : '—',
                  tone: netR > 0 ? 'win' : netR < 0 ? 'loss' : undefined,
                },
                {
                  label: 'Most wins in a row',
                  value: completed.length ? String(liveStreaks.wins) : '—',
                  tone: liveStreaks.wins ? 'win' : undefined,
                },
                {
                  label: 'Most losses in a row',
                  value: completed.length ? String(liveStreaks.losses) : '—',
                  tone: liveStreaks.losses ? 'loss' : undefined,
                },
                {
                  label: 'Expectancy per entry',
                  value:
                    livePerformance.expectancy === null
                      ? '—'
                      : `${livePerformance.expectancy >= 0 ? '+' : ''}${livePerformance.expectancy.toFixed(2)}R`,
                  tone:
                    livePerformance.expectancy === null
                      ? undefined
                      : livePerformance.expectancy > 0
                        ? 'win'
                        : livePerformance.expectancy < 0
                          ? 'loss'
                          : undefined,
                },
                {
                  label: 'Profit factor',
                  value: formatRatio(livePerformance.profitFactor),
                },
                {
                  label: `Edge vs ${liveBreakevenWinRate === null ? '—' : liveBreakevenWinRate.toFixed(1)}% breakeven`,
                  value:
                    liveWinRate === null || liveBreakevenWinRate === null
                      ? '—'
                      : `${liveWinRate - liveBreakevenWinRate >= 0 ? '+' : ''}${(liveWinRate - liveBreakevenWinRate).toFixed(1)}%`,
                  tone:
                    liveWinRate === null || liveBreakevenWinRate === null
                      ? undefined
                      : liveWinRate > liveBreakevenWinRate
                        ? 'win'
                        : 'loss',
                },
                {
                  label: 'Maximum drawdown',
                  value: `${livePerformance.maxDrawdown.toFixed(1)}R`,
                  tone: livePerformance.maxDrawdown > 0 ? 'loss' : undefined,
                },
                {
                  label: 'Recovery factor',
                  value: formatRatio(livePerformance.recoveryFactor),
                },
                { label: 'Best entry hour', value: bestEntryHour },
                { label: 'Best weekday', value: bestLiveDay },
                {
                  label: 'Average MAE on wins',
                  value:
                    averageWinningMae === null
                      ? '—'
                      : `${averageWinningMae.toFixed(1)} pips`,
                },
                {
                  label: '5m strategy',
                  value: strategyPerformanceLabel('5m'),
                },
                {
                  label: '15m strategy',
                  value: strategyPerformanceLabel('15m'),
                },
                { label: 'Market', value: 'GBPUSD · London · 5m + 15m' },
              ]}
            />
          </div>
        </>
      ) : null}
      {journalTab === 'trades' ? (
        <LiveTradeHistory
          trades={trades}
          loading={loading}
          onAdd={() => openTrade()}
          onComplete={setCompleteTarget}
          onDelete={setDeleteTarget}
        />
      ) : null}
      <TradeDialog
        key={`${dialogOpen}-${journalDate}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialDate={journalDate}
        onSaved={onChanged}
      />
      <CompleteTradeDialog
        key={completeTarget?.id ?? 'no-trade'}
        trade={completeTarget}
        onOpenChange={(open) => !open && setCompleteTarget(null)}
        onSaved={onChanged}
      />
      <JournalDayDialog
        date={selectedDay}
        trades={trades.filter((trade) => trade.tradeDate === selectedDay)}
        onOpenChange={(open) => !open && setSelectedDay(null)}
      />
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this live trade?</AlertDialogTitle>
            <AlertDialogDescription>
              The trade, note, and chart images will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={deleteTrade}>
              {deleting ? 'Deleting…' : 'Delete trade'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function JournalTabs({
  value,
  tradeCount,
  onChange,
}: {
  value: JournalTab;
  tradeCount: number;
  onChange: (tab: JournalTab) => void;
}) {
  const tabs = [
    { value: 'analytics', label: 'Analytics', icon: BarChart3 },
    { value: 'trades', label: 'Trades', icon: BookOpenCheck },
    { value: 'calendar', label: 'Calendar', icon: CalendarDays },
  ] as const;

  return (
    <div
      role="tablist"
      aria-label="Journal sections"
      className="surface mb-5 overflow-x-auto p-1.5"
    >
      <div className="grid min-w-[420px] grid-cols-3 gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = value === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.value)}
              className={`tab-pill flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium ${active ? 'is-active bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
            >
              <Icon className="size-4" />
              {tab.label}
              {tab.value === 'trades' ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[9px] ${active ? 'bg-primary-foreground/15' : 'bg-muted'}`}
                >
                  {tradeCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function JournalDayDialog({
  date,
  trades,
  onOpenChange,
}: {
  date: string | null;
  trades: SavedTrade[];
  onOpenChange: (open: boolean) => void;
}) {
  const [imagePreview, setImagePreview] = useState<{
    url: string;
    label: string;
  } | null>(null);
  return (
    <>
      <Dialog
        open={Boolean(date)}
        onOpenChange={(open) => {
          if (!open) setImagePreview(null);
          onOpenChange(open);
        }}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {date ? formatBacktestDate(date) : 'Trade screenshots'}
            </DialogTitle>
            <DialogDescription>
              Entry and post-trade charts saved for this trading day.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            {trades.map((trade) => {
              const screenshots = [
                { label: 'Entry', url: trade.imageUrl },
                { label: 'Post-trade', url: trade.postImageUrl },
              ].filter((item): item is { label: string; url: string } =>
                Boolean(item.url),
              );
              return (
                <article
                  key={trade.id}
                  className="overflow-hidden rounded-xl border border-border bg-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">GBPUSD</span>
                      <Badge variant="outline">{trade.tradeTime}</Badge>
                      <Badge variant="secondary">{trade.timeframe}</Badge>
                      <Badge
                        variant="outline"
                        className={
                          trade.outcome === 'Win'
                            ? 'text-emerald-500'
                            : trade.outcome === 'Loss'
                              ? 'text-destructive'
                              : ''
                        }
                      >
                        {trade.outcome ?? 'Open'}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {trade.resultR > 0 ? '+' : ''}
                      {trade.resultR}R
                      {trade.outcome === 'Loss' || trade.maePips === null
                        ? ''
                        : ` · MAE ${trade.maePips} pips`}
                    </span>
                  </div>
                  {screenshots.length ? (
                    <div
                      className={`grid gap-3 p-3 ${screenshots.length > 1 ? 'md:grid-cols-2' : ''}`}
                    >
                      {screenshots.map((screenshot) => {
                        const label = `${screenshot.label} GBPUSD chart from ${date ? formatBacktestDate(date) : 'trade day'}`;
                        return (
                          <figure key={screenshot.label}>
                            <button
                              type="button"
                              aria-label={`View full ${label}`}
                              className="relative block aspect-video w-full overflow-hidden rounded-lg bg-muted"
                              onClick={() =>
                                setImagePreview({
                                  url: screenshot.url,
                                  label,
                                })
                              }
                            >
                              <Image
                                src={screenshot.url}
                                alt={label}
                                fill
                                sizes="(max-width: 768px) 90vw, 420px"
                                className="object-contain transition duration-200 hover:scale-[1.02]"
                              />
                            </button>
                            <figcaption className="mt-2 text-center text-xs font-medium text-muted-foreground">
                              {screenshot.label} screenshot
                            </figcaption>
                          </figure>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="p-6 text-center text-xs text-muted-foreground">
                      No screenshot was saved for this trade.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(imagePreview)}
        onOpenChange={(open) => !open && setImagePreview(null)}
      >
        <DialogContent className="max-h-[92vh] overflow-hidden p-3 sm:max-w-5xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Trade screenshot</DialogTitle>
            <DialogDescription>{imagePreview?.label}</DialogDescription>
          </DialogHeader>
          {imagePreview ? (
            <div className="relative min-h-52 w-full overflow-hidden rounded-xl bg-muted sm:min-h-[70vh]">
              <Image
                src={imagePreview.url}
                alt={imagePreview.label}
                fill
                sizes="(max-width: 1024px) 95vw, 960px"
                className="object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function LiveTradeHistory({
  trades,
  loading,
  onAdd,
  onComplete,
  onDelete,
}: {
  trades: SavedTrade[];
  loading: boolean;
  onAdd: () => void;
  onComplete: (trade: SavedTrade) => void;
  onDelete: (trade: SavedTrade) => void;
}) {
  const [imagePreview, setImagePreview] = useState<{
    url: string;
    label: string;
  } | null>(null);
  return (
    <>
      <article className="surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-sm font-medium">Trade history</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Live trades only · newest first
            </p>
          </div>
          <Badge variant="outline">{trades.length} entries</Badge>
        </div>
        {loading ? (
          <div className="grid min-h-52 place-items-center">
            <Activity className="size-4 animate-spin text-primary" />
          </div>
        ) : trades.length ? (
          <div className="divide-y divide-border">
            {trades.map((trade) => {
              return (
                <div key={trade.id} className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    {trade.imageUrl ? (
                      <button
                        type="button"
                        aria-label="Preview entry screenshot"
                        onClick={() =>
                          setImagePreview({
                            url: trade.imageUrl!,
                            label: `GBPUSD entry chart from ${formatBacktestDate(trade.tradeDate)}`,
                          })
                        }
                        className="relative h-32 w-full shrink-0 overflow-hidden rounded-xl border border-border bg-muted sm:h-24 sm:w-36"
                      >
                        <Image
                          src={trade.imageUrl}
                          alt={`GBPUSD chart from ${formatBacktestDate(trade.tradeDate)}`}
                          fill
                          sizes="(max-width: 640px) 100vw, 144px"
                          className="object-cover"
                        />
                      </button>
                    ) : (
                      <div className="grid h-24 w-full shrink-0 place-items-center rounded-xl border border-dashed border-border bg-muted/35 sm:w-36">
                        <ImagePlus className="size-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">GBPUSD</span>
                            <Badge
                              variant="outline"
                              className={
                                trade.direction === 'Buy'
                                  ? 'text-emerald-500'
                                  : 'text-destructive'
                              }
                            >
                              {trade.direction}
                            </Badge>
                            <Badge variant="secondary">
                              London · {trade.timeframe}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={
                                trade.outcome === 'Win'
                                  ? 'text-emerald-500'
                                  : trade.outcome === 'Loss'
                                    ? 'text-destructive'
                                    : ''
                              }
                            >
                              {trade.outcome ?? 'Open'}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatBacktestDate(trade.tradeDate)} ·{' '}
                            {trade.tradeTime}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant={trade.outcome ? 'ghost' : 'default'}
                            size="sm"
                            onClick={() => onComplete(trade)}
                          >
                            {trade.outcome ? <Pencil /> : <Check />}
                            {trade.outcome ? 'Edit result' : 'Complete trade'}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Delete trade"
                            onClick={() => onDelete(trade)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <TradeValue
                          label="RR"
                          value={
                            trade.outcome
                              ? `${trade.resultR > 0 ? '+' : ''}${trade.resultR}R`
                              : 'Pending'
                          }
                          tone={trade.outcome ? trade.resultR : undefined}
                        />
                        <TradeValue
                          label="MAE"
                          value={
                            trade.outcome === 'Loss'
                              ? 'Not needed for losses'
                              : trade.outcome
                                ? trade.maePips === null
                                  ? '—'
                                  : `${trade.maePips} pips`
                                : 'Pending'
                          }
                        />
                      </div>
                      {trade.notes ? (
                        <p className="mt-3 whitespace-pre-wrap rounded-xl bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
                          {trade.notes}
                        </p>
                      ) : null}
                      {trade.postImageUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setImagePreview({
                              url: trade.postImageUrl!,
                              label: `GBPUSD post-trade chart from ${formatBacktestDate(trade.tradeDate)}`,
                            })
                          }
                          className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-primary hover:underline"
                        >
                          <ImagePlus className="size-3.5" /> View post-trade
                          screenshot
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <BookOpenCheck className="mx-auto size-6 text-primary" />
            <p className="mt-3 text-sm font-medium">No live trades yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add your first GBPUSD London-session trade.
            </p>
            <Button size="sm" className="mt-4" onClick={onAdd}>
              <Plus /> Add trade
            </Button>
          </div>
        )}
      </article>
      <Dialog
        open={Boolean(imagePreview)}
        onOpenChange={(open) => !open && setImagePreview(null)}
      >
        <DialogContent className="max-h-[92vh] overflow-hidden p-3 sm:max-w-5xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Trade screenshot</DialogTitle>
            <DialogDescription>{imagePreview?.label}</DialogDescription>
          </DialogHeader>
          {imagePreview ? (
            <div className="relative min-h-52 w-full overflow-hidden rounded-xl bg-muted sm:min-h-[70vh]">
              <Image
                src={imagePreview.url}
                alt={imagePreview.label}
                fill
                sizes="(max-width: 1024px) 95vw, 960px"
                className="object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TradeValue({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: number;
}) {
  return (
    <div className="rounded-lg bg-muted/40 px-2.5 py-2">
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={`mt-0.5 font-semibold ${tone && tone > 0 ? 'text-emerald-500' : tone && tone < 0 ? 'text-destructive' : ''}`}
      >
        {value}
      </p>
    </div>
  );
}

function CompleteTradeDialog({
  trade,
  onOpenChange,
  onSaved,
}: {
  trade: SavedTrade | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const reward = trade?.timeframe === '15m' ? 3 : 2;
  const [resultR, setResultR] = useState<'-1' | '2' | '3' | ''>(() =>
    trade?.outcome === 'Win'
      ? trade.timeframe === '15m'
        ? '3'
        : '2'
      : trade?.outcome === 'Loss'
        ? '-1'
        : '',
  );
  const [maePips, setMaePips] = useState(trade?.maePips?.toString() ?? '');
  const [notes, setNotes] = useState(trade?.notes ?? '');
  const [postImage, setPostImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const outcome =
    resultR === String(reward) ? 'Win' : resultR === '-1' ? 'Loss' : null;
  const save = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trade || !outcome) return;
    setSaving(true);
    setError('');
    const payload = new FormData();
    payload.set('resultR', resultR);
    if (outcome !== 'Loss') payload.set('maePips', maePips);
    payload.set('notes', notes);
    if (postImage) payload.set('postImage', postImage);
    const response = await fetch(`/api/trades/${trade.id}`, {
      method: 'PATCH',
      body: payload,
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      setError(body.error ?? 'Unable to complete this trade');
      setSaving(false);
      return;
    }
    await onSaved();
    setSaving(false);
    onOpenChange(false);
  };
  return (
    <Dialog open={Boolean(trade)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>
            {trade?.outcome ? 'Edit trade result' : 'Complete trade'}
          </DialogTitle>
          <DialogDescription>
            Mark this {trade?.timeframe ?? ''} strategy trade as a +{reward}R
            win or -1R loss, then add the optional post-trade screenshot and
            notes.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3">
            <div>
              <p className="text-xs text-muted-foreground">
                Calculated outcome
              </p>
              <p className="mt-0.5 text-sm font-medium">
                +{reward}R = Win · -1R = Loss
              </p>
            </div>
            <Badge
              variant="secondary"
              className={
                outcome === 'Win'
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : outcome === 'Loss'
                    ? 'bg-destructive/10 text-destructive'
                    : ''
              }
            >
              {outcome ?? 'Choose result'}
            </Badge>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <BinaryResultField
              value={resultR}
              reward={reward}
              onChange={setResultR}
            />
            {outcome !== 'Loss' ? (
              <Field label="MAE (pips)">
                <Input
                  required
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="100000"
                  step="0.1"
                  placeholder="8"
                  value={maePips}
                  onChange={(event) => setMaePips(event.target.value)}
                />
              </Field>
            ) : null}
          </div>
          <Field label="Post-trade screenshot">
            <label
              htmlFor="post-trade-image"
              className="flex min-h-24 cursor-pointer items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-4 text-center transition hover:border-primary/45 hover:bg-primary/5"
            >
              <span className="text-xs text-muted-foreground">
                <ImagePlus className="mx-auto mb-2 size-5 text-primary" />
                {postImage
                  ? postImage.name
                  : trade?.postImageUrl
                    ? 'Choose a new image, or keep the current screenshot'
                    : 'Upload the chart after the trade · max 5 MB'}
              </span>
            </label>
            <Input
              id="post-trade-image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(event) =>
                setPostImage(event.target.files?.[0] ?? null)
              }
            />
          </Field>
          <Field label="Post-trade notes">
            <Textarea
              maxLength={5000}
              rows={5}
              placeholder="What happened, what you managed well, and what you would change…"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </Field>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                saving ||
                !outcome ||
                (outcome !== 'Loss' && maePips.trim() === '')
              }
            >
              {saving ? 'Saving…' : 'Save result'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TradeDialog({
  open,
  onOpenChange,
  initialDate,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDate: string;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    tradeDate: initialDate,
    tradeTime: londonTime(),
    timeframe: '15m' as '5m' | '15m',
    direction: 'Buy' as 'Buy' | 'Sell',
    notes: '',
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const save = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.set(key, value));
    if (imageFile) payload.set('image', imageFile);
    const response = await fetch('/api/trades', {
      method: 'POST',
      body: payload,
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      setError(body.error ?? 'Unable to save this trade');
      setSaving(false);
      return;
    }
    await onSaved();
    setSaving(false);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle>Add live trade</DialogTitle>
          <DialogDescription>
            GBPUSD · London session · choose the 5m or 15m strategy
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Strategy">
              <Select
                value={form.timeframe}
                onValueChange={(value) =>
                  value &&
                  setForm({
                    ...form,
                    timeframe: value as '5m' | '15m',
                  })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5m">5m · +2R / -1R</SelectItem>
                  <SelectItem value="15m">15m · +3R / -1R</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Direction">
              <Select
                value={form.direction}
                onValueChange={(value) =>
                  value &&
                  setForm({ ...form, direction: value as 'Buy' | 'Sell' })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Buy">Buy</SelectItem>
                  <SelectItem value="Sell">Sell</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Trade date (London)">
              <Input
                required
                type="date"
                value={form.tradeDate}
                onChange={(event) =>
                  setForm({ ...form, tradeDate: event.target.value })
                }
              />
            </Field>
            <Field label="Trade time (London, 24-hour)">
              <Input
                required
                type="time"
                value={form.tradeTime}
                onChange={(event) =>
                  setForm({ ...form, tradeTime: event.target.value })
                }
              />
            </Field>
          </div>
          <Field label="Entry screenshot (optional)">
            <label
              htmlFor="trade-image"
              className="flex min-h-24 cursor-pointer items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-4 text-center transition hover:border-primary/45 hover:bg-primary/5"
            >
              <span className="text-xs text-muted-foreground">
                <ImagePlus className="mx-auto mb-2 size-5 text-primary" />
                {imageFile
                  ? imageFile.name
                  : 'Upload PNG, JPEG, or WebP · max 5 MB'}
              </span>
            </label>
            <Input
              id="trade-image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(event) =>
                setImageFile(event.target.files?.[0] ?? null)
              }
            />
          </Field>
          <Field label="Trade notes">
            <Textarea
              maxLength={5000}
              rows={5}
              placeholder="Why you entered, what you saw, execution mistakes, and what to repeat next time…"
              value={form.notes}
              onChange={(event) =>
                setForm({ ...form, notes: event.target.value })
              }
            />
          </Field>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save live trade'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
type OutcomeAnalyticsRow = {
  label: string;
  value: string;
  tone?: 'win' | 'loss';
};

function OutcomeAnalytics({
  title,
  wins,
  losses,
  rows,
}: {
  title: string;
  wins: number;
  losses: number;
  rows: OutcomeAnalyticsRow[];
}) {
  return (
    <article className="surface p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <OutcomeStat label="Wins" value={wins} tone="win" />
        <OutcomeStat label="Losses" value={losses} tone="loss" />
      </div>
      <div className="mt-5 grid gap-x-8 gap-y-3 border-t border-border pt-5 sm:grid-cols-2">
        {rows.map((row) => (
          <AnalyticsRow
            key={row.label}
            label={row.label}
            value={row.value}
            tone={row.tone}
          />
        ))}
      </div>
    </article>
  );
}
function longestOutcomeStreaks(outcomes: Array<'Win' | 'Loss' | 'Breakeven'>) {
  let currentOutcome: 'Win' | 'Loss' | 'Breakeven' | null = null;
  let currentLength = 0;
  let wins = 0;
  let losses = 0;

  outcomes.forEach((outcome) => {
    if (outcome === currentOutcome) currentLength += 1;
    else {
      currentOutcome = outcome;
      currentLength = 1;
    }

    if (outcome === 'Win') wins = Math.max(wins, currentLength);
    if (outcome === 'Loss') losses = Math.max(losses, currentLength);
  });

  return { wins, losses };
}

function OutcomeStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'win' | 'loss';
}) {
  return (
    <div className="rounded-xl bg-muted/50 p-3 text-center">
      <p className="text-[9px] text-muted-foreground">{label}</p>
      <p
        className={`mt-1 text-xl font-semibold ${tone === 'win' ? 'text-emerald-500' : tone === 'loss' ? 'text-destructive' : ''}`}
      >
        {value}
      </p>
    </div>
  );
}
function AnalyticsRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'win' | 'loss';
}) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={`font-semibold ${tone === 'win' ? 'text-emerald-500' : tone === 'loss' ? 'text-destructive' : ''}`}
      >
        {value}
      </span>
    </div>
  );
}
function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-[.18em] text-secondary-foreground dark:text-secondary">
          {eyebrow}
        </p>
        <h1 className="text-2xl font-semibold tracking-[-.04em] sm:text-[32px]">
          {title}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {description}
        </p>
      </div>
      {action}
    </div>
  );
}
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
function NumberField({
  label,
  value,
  onChange,
  step = '1',
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: string;
}) {
  return (
    <Field label={label}>
      <Input
        type="number"
        step={step}
        className="h-10"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}
function BinaryResultField({
  label = 'RR / trade result',
  value,
  onChange,
  reward = 2,
}: {
  label?: string;
  value: '-1' | '2' | '3' | '';
  onChange: (value: '-1' | '2' | '3') => void;
  reward?: 2 | 3;
}) {
  const fieldId = useId().replaceAll(':', '');
  const winId = `${fieldId}-win`;
  const lossId = `${fieldId}-loss`;
  const winValue = reward === 2 ? '2' : '3';
  return (
    <Field label={label}>
      <div className="grid grid-cols-2 gap-3" aria-label="Trade result">
        <input
          id={winId}
          className="sr-only"
          type="radio"
          name={`${fieldId}-result`}
          value={winValue}
          checked={value === winValue}
          onChange={() => onChange(winValue)}
        />
        <label
          htmlFor={winId}
          className={`result-choice result-choice-win ${value === winValue ? 'is-active' : ''}`}
        >
          <span className="text-lg font-semibold">+{reward}R</span>
          <span className="text-[10px] uppercase tracking-[.16em]">Win</span>
        </label>
        <input
          id={lossId}
          className="sr-only"
          type="radio"
          name={`${fieldId}-result`}
          value="-1"
          checked={value === '-1'}
          onChange={() => onChange('-1')}
        />
        <label
          htmlFor={lossId}
          className={`result-choice result-choice-loss ${value === '-1' ? 'is-active' : ''}`}
        >
          <span className="text-lg font-semibold">-1R</span>
          <span className="text-[10px] uppercase tracking-[.16em]">Loss</span>
        </label>
      </div>
    </Field>
  );
}
function AccountDialog({
  open,
  onOpenChange,
  editing,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: TradingAccount | null;
  onSave: (a: TradingAccount) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        key={editing?.id ?? 'new'}
        className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]"
      >
        <DialogHeader>
          <DialogTitle>
            {editing ? 'Edit trading account' : 'Add trading account'}
          </DialogTitle>
          <DialogDescription>
            Set independent capital and risk limits. Everything remains editable
            later.
          </DialogDescription>
        </DialogHeader>
        <AccountForm editing={editing} onSave={onSave} />
      </DialogContent>
    </Dialog>
  );
}
function AccountForm({
  editing,
  onSave,
}: {
  editing: TradingAccount | null;
  onSave: (a: TradingAccount) => void;
}) {
  const [form, setForm] = useState({
    name: editing?.name ?? '',
    type: (editing?.type ?? 'Personal') as AccountType,
    platform: editing?.platform ?? '',
    currency: editing?.currency ?? 'USD',
    balance: editing?.balance ?? 10000,
    riskPercent: editing?.riskPercent ?? 1,
    dailyLossPercent: editing?.dailyLossPercent ?? 3,
    maxLossPercent: editing?.maxLossPercent ?? 8,
  });
  const submit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const startingBalance = editing?.startingBalance ?? form.balance;
    const savedEquity = Array.isArray(editing?.equity)
      ? editing.equity.filter((value) => Number.isFinite(value))
      : [];
    const currentEquity = startingBalance
      ? (form.balance / startingBalance) * 100
      : 100;
    const equity = savedEquity.length ? [...savedEquity] : [100];
    if (Math.abs((equity.at(-1) ?? 100) - currentEquity) > 0.001) {
      equity.push(currentEquity);
    }
    onSave({
      id: editing?.id ?? crypto.randomUUID(),
      ...form,
      startingBalance,
      pnl: form.balance - startingBalance,
      equity,
    });
  };
  const risk = (form.balance * form.riskPercent) / 100;
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Account name">
          <Input
            required
            className="h-10"
            placeholder="e.g. FTMO 100K"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <Field label="Account type">
          <Select
            value={form.type}
            onValueChange={(v) =>
              v && setForm({ ...form, type: v as AccountType })
            }
          >
            <SelectTrigger className="h-10 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {['Personal', 'Forex', 'Prop firm'].map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Broker / platform">
          <Input
            className="h-10"
            value={form.platform}
            onChange={(e) => setForm({ ...form, platform: e.target.value })}
          />
        </Field>
        <Field label="Currency">
          <Select
            value={form.currency}
            onValueChange={(v) => v && setForm({ ...form, currency: v })}
          >
            <SelectTrigger className="h-10 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {['USD', 'EUR', 'GBP', 'PHP'].map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <NumberField
          label="Current balance"
          value={form.balance}
          onChange={(balance) => setForm({ ...form, balance })}
        />
        <NumberField
          label="Risk per trade %"
          value={form.riskPercent}
          step="0.05"
          onChange={(riskPercent) => setForm({ ...form, riskPercent })}
        />
        <NumberField
          label="Daily stop loss %"
          value={form.dailyLossPercent}
          step="0.1"
          onChange={(dailyLossPercent) =>
            setForm({ ...form, dailyLossPercent })
          }
        />
        <NumberField
          label="Maximum loss %"
          value={form.maxLossPercent}
          step="0.1"
          onChange={(maxLossPercent) => setForm({ ...form, maxLossPercent })}
        />
      </div>
      <div className="rounded-xl border border-primary/15 bg-primary/[.055] p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Automatic risk amount
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {money(risk, form.currency)}
            </p>
          </div>
          <ShieldCheck className="size-5 text-primary" />
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">
          Default maximum loss for each new trade in this account.
        </p>
      </div>
      <DialogFooter className="mt-5">
        <Button type="submit" className="h-10">
          {editing ? 'Save changes' : 'Create account'}
        </Button>
      </DialogFooter>
    </form>
  );
}

// Kept outside the product flow only to preserve a reversible migration path
// for existing account data while the journal no longer exposes accounts.
void AccountEquityCurve;
void RiskCard;
void EmptyAccountCard;
void AccountSnapshot;
void Accounts;
void AccountDialog;
