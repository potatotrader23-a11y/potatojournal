'use client';

import {
  Fragment,
  type SyntheticEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Image from 'next/image';
import {
  CartesianGrid,
  Line,
  LineChart as ResearchLineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from 'recharts';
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
  PanelLeftClose,
  PanelLeftOpen,
  Search,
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
import {
  allDates,
  inDateRange,
  monthlyNet,
  periodRange,
  performanceStats,
  strategySeries,
  type DateRange,
} from '@/lib/journal-analytics';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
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
import { toast, Toaster } from '@/components/ui/toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

type View =
  | 'overview'
  | 'backtesting'
  | 'backtesting-15m'
  | 'backtesting-combined'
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
  | 'comparison'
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
  if (!response.ok) throw new JournalRequestError(response.status);
  return (await response.json()) as SavedBacktest[];
}
async function fetchTrades() {
  const response = await fetch('/api/trades');
  if (!response.ok) throw new JournalRequestError(response.status);
  return (await response.json()) as SavedTrade[];
}
class JournalRequestError extends Error {
  constructor(readonly status: number) {
    super('Unable to load journal data');
  }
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
];
const money = (value: number, currency = 'USD') =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);

const themeKey = 'potato-journal-theme';
const themeEvent = 'potato-journal-theme-change';
function subscribeToTheme(change: () => void) {
  window.addEventListener('storage', change);
  window.addEventListener(themeEvent, change);
  return () => {
    window.removeEventListener('storage', change);
    window.removeEventListener(themeEvent, change);
  };
}
function getLightTheme() {
  try {
    return localStorage.getItem(themeKey) === 'light';
  } catch {
    return !document.documentElement.classList.contains('dark');
  }
}
const defaultLightTheme = () => false;
function useWorkspacePreference(key: string) {
  const value = useSyncExternalStore(
    subscribeToTheme,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [fallback, setFallback] = useState<string | null>(null);
  const write = (next: string) => {
    setFallback(next);
    try {
      localStorage.setItem(key, next);
    } catch {}
    window.dispatchEvent(new Event(themeEvent));
  };
  return [value ?? fallback, write] as const;
}
const reviewMedia = '(min-width: 1280px)';
function subscribeToReviewWidth(change: () => void) {
  const media = window.matchMedia(reviewMedia);
  media.addEventListener('change', change);
  return () => media.removeEventListener('change', change);
}
function useWideReview() {
  return useSyncExternalStore(
    subscribeToReviewWidth,
    () => window.matchMedia(reviewMedia).matches,
    () => false,
  );
}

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
  const light = useSyncExternalStore(
    subscribeToTheme,
    getLightTheme,
    defaultLightTheme,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [railPreference, setRailPreference] =
    useWorkspacePreference('potato-sidebar');
  const collapsed = railPreference === 'compact';
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadErrors, setLoadErrors] = useState<{
    trades?: boolean;
    backtests?: boolean;
  }>({});
  const changeView = (next: View) => {
    setMenuOpen(false);
    if (next === view) return;
    window.history.pushState(null, '', next === 'overview' ? '/' : `#${next}`);
    setView(next);
    window.scrollTo(0, 0);
  };
  const toggleTheme = () => {
    const next = !light;
    document.documentElement.classList.toggle('dark', !next);
    try {
      localStorage.setItem(themeKey, next ? 'light' : 'dark');
    } catch {}
    window.dispatchEvent(new Event(themeEvent));
  };
  const signOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign('/login');
  };
  const refreshLiveJournal = async () => {
    try {
      setTrades(await fetchTrades());
      setLoadErrors((current) => ({ ...current, trades: false }));
    } catch (error) {
      if (error instanceof JournalRequestError && error.status === 401)
        setSessionExpired(true);
      setLoadErrors((current) => ({ ...current, trades: true }));
    }
  };
  useEffect(() => {
    const syncView = () => {
      const hash = window.location.hash.slice(1);
      setView(nav.find((item) => item.id === hash)?.id ?? 'overview');
    };
    syncView();
    window.addEventListener('popstate', syncView);
    window.addEventListener('hashchange', syncView);
    return () => {
      window.removeEventListener('popstate', syncView);
      window.removeEventListener('hashchange', syncView);
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', !light);
  }, [light]);
  useEffect(() => {
    let canceled = false;
    const handleError = (key: 'backtests' | 'trades', error: unknown) => {
      if (canceled) return;
      if (error instanceof JournalRequestError && error.status === 401)
        setSessionExpired(true);
      setLoadErrors((current) => ({ ...current, [key]: true }));
    };
    void fetchBacktests()
      .then((data) => {
        if (!canceled) setBacktests(data);
      })
      .catch((error: unknown) => handleError('backtests', error))
      .finally(() => {
        if (!canceled) setBacktestsLoading(false);
      });
    void fetchTrades()
      .then((data) => {
        if (!canceled) setTrades(data);
      })
      .catch((error: unknown) => handleError('trades', error))
      .finally(() => {
        if (!canceled) setTradesLoading(false);
      });
    return () => {
      canceled = true;
    };
  }, [loadAttempt]);
  useEffect(() => {
    const openSearch = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 'k' ||
        event.repeat
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest('input, textarea, select, [role="dialog"]'))
      )
        return;
      event.preventDefault();
      setCommandsOpen((open) => !open);
    };
    window.addEventListener('keydown', openSearch);
    return () => window.removeEventListener('keydown', openSearch);
  }, []);
  const activeSection = nav.find((item) => item.id === view)!;
  return (
    <main
      className="min-h-screen bg-background text-foreground transition-colors duration-150"
      style={
        { '--rail-width': collapsed ? '72px' : '224px' } as React.CSSProperties
      }
    >
      <a
        href="#workspace-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('workspace-content')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3"
      >
        Skip to workspace
      </a>
      <DesktopSidebar
        view={view}
        onView={changeView}
        collapsed={collapsed}
        onToggle={() => setRailPreference(collapsed ? 'expanded' : 'compact')}
      />
      <section className="workspace-main">
        <header className="sticky top-0 z-30 flex h-16 items-center border-b border-border bg-background/86 px-4 backdrop-blur-xl sm:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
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
                <WorkspaceNav view={view} onView={changeView} />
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
          <div className="flex min-w-0 items-center gap-3">
            <activeSection.icon className="hidden size-4 text-primary sm:block" />
            <span className="truncate text-sm font-semibold">
              {activeSection.label}
            </span>
            <span className="hidden border-l border-border pl-3 font-mono text-xs text-muted-foreground md:block">
              GBPUSD
            </span>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCommandsOpen(true)}
              aria-label="Search workspace"
              title="Search workspace (Ctrl or Command + K)"
            >
              <Search />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden rounded border border-border px-1 font-mono text-xs text-muted-foreground lg:inline">
                Ctrl K
              </kbd>
            </Button>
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
              view === 'backtesting-combined') && (
              <Badge variant="outline" className="hidden sm:flex">
                {view === 'backtesting'
                  ? '5m'
                  : view === 'backtesting-15m'
                    ? '15m'
                    : '5m + 15m'}{' '}
                backtest workspace
              </Badge>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Account menu"
                    className="ml-1 hidden sm:inline-flex"
                  />
                }
              >
                <span className="grid size-6 place-items-center rounded-full bg-accent text-[10px] font-semibold">
                  {userEmail.slice(0, 2).toUpperCase()}
                </span>
                <span className="max-w-24 truncate text-[11px] text-muted-foreground lg:max-w-32">
                  {userEmail}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="max-w-52 truncate">
                    {userEmail}
                  </DropdownMenuLabel>
                  <DropdownMenuItem onClick={toggleTheme}>
                    {light ? <Moon /> : <Sun />}
                    {light ? 'Dark appearance' : 'Light appearance'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={signOut}>
                    <LogOut /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <div
          id="workspace-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[2300px] scroll-mt-20 px-4 py-5 sm:px-6 lg:px-8"
        >
          {(loadErrors.trades || loadErrors.backtests) && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <p role="alert">
                {sessionExpired ? (
                  'Your session expired. Sign in to reload your journal.'
                ) : (
                  <>
                    Couldn’t load{' '}
                    {loadErrors.trades && loadErrors.backtests
                      ? 'trades or backtests'
                      : loadErrors.trades
                        ? 'live trades'
                        : 'backtests'}
                    .
                  </>
                )}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (sessionExpired) {
                    window.location.assign('/login');
                    return;
                  }
                  setLoadErrors({});
                  setBacktestsLoading(true);
                  setTradesLoading(true);
                  setLoadAttempt((attempt) => attempt + 1);
                }}
              >
                {sessionExpired ? 'Sign in' : 'Retry'}
              </Button>
            </div>
          )}
          <div key={view} className="min-w-0">
            {view === 'overview' && (
              <Overview
                backtests={forexBacktests}
                trades={trades}
                loading={tradesLoading}
                backtestsLoading={backtestsLoading}
                onOpenJournal={() => changeView('journal')}
                onOpenBacktests={() => changeView('backtesting-combined')}
                onLogTrade={() => setLogOpen(true)}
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
      <Dialog open={commandsOpen} onOpenChange={setCommandsOpen}>
        <DialogContent className="overflow-hidden p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Search workspace</DialogTitle>
            <DialogDescription>Find a section or action.</DialogDescription>
          </DialogHeader>
          <Command>
            <CommandInput placeholder="Find a section or action…" />
            <CommandList>
              <CommandEmpty>No matching commands.</CommandEmpty>
              <CommandGroup heading="Go to">
                {nav.map(({ id, label, icon: Icon }) => (
                  <CommandItem
                    key={id}
                    onSelect={() => {
                      setCommandsOpen(false);
                      changeView(id);
                    }}
                  >
                    <Icon /> {label}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Actions">
                <CommandItem
                  onSelect={() => {
                    setCommandsOpen(false);
                    setLogOpen(true);
                  }}
                >
                  <Plus /> Log trade
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    toggleTheme();
                    setCommandsOpen(false);
                  }}
                >
                  <Sun /> Switch theme
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
      {logOpen && (
        <TradeDialog
          open={logOpen}
          onOpenChange={setLogOpen}
          initialDate={londonToday()}
          onSaved={refreshLiveJournal}
        />
      )}
      <Toaster />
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
function WorkspaceNav({
  view,
  onView,
  compact = false,
}: {
  view: View;
  onView: (view: View) => void;
  compact?: boolean;
}) {
  return (
    <nav aria-label="Workspace" className="space-y-5">
      {[
        { label: 'Workspace', items: nav.slice(0, 2) },
        { label: 'Research', items: nav.slice(2) },
      ].map(({ label, items }) => (
        <div className="space-y-1" key={label}>
          <p
            className={
              compact
                ? 'sr-only'
                : 'px-3 pb-1 font-mono text-[11px] font-semibold tracking-widest text-muted-foreground uppercase'
            }
          >
            {label}
          </p>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={view === item.id ? 'page' : undefined}
              aria-label={compact ? item.label : undefined}
              title={compact ? item.label : undefined}
              onClick={() => onView(item.id)}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground aria-[current=page]:bg-primary/12 aria-[current=page]:font-semibold aria-[current=page]:text-primary"
            >
              <item.icon className="size-4 shrink-0" />
              {!compact && item.label}
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}

function DesktopSidebar({
  view,
  onView,
  collapsed,
  onToggle,
}: {
  view: View;
  onView: (v: View) => void;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <aside className="workspace-rail fixed inset-y-0 left-0 z-40 hidden border-r border-border bg-sidebar p-3 lg:flex lg:flex-col motion-reduce:transition-none">
      <div className="flex h-12 items-center gap-2.5 px-1">
        <Logo />
        {!collapsed && (
          <div>
            <p className="text-sm font-semibold">Potato Journal</p>
            <p className="text-[9px] uppercase tracking-[.18em] text-muted-foreground">
              Trading OS
            </p>
          </div>
        )}
      </div>
      <div className="mt-7">
        <WorkspaceNav view={view} onView={onView} compact={collapsed} />
      </div>
      <div className="mt-auto space-y-2">
        {!collapsed && (
          <div className="rounded-lg border border-border p-3">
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
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="w-full justify-start"
        >
          {collapsed ? (
            <PanelLeftOpen />
          ) : (
            <>
              <PanelLeftClose /> Collapse
            </>
          )}
        </Button>
      </div>
    </aside>
  );
}

function Overview({
  backtests,
  trades,
  loading,
  backtestsLoading,
  onOpenJournal,
  onOpenBacktests,
  onLogTrade,
}: {
  backtests: SavedBacktest[];
  trades: SavedTrade[];
  loading: boolean;
  backtestsLoading: boolean;
  onOpenJournal: () => void;
  onOpenBacktests: () => void;
  onLogTrade: () => void;
}) {
  const [preference, setPreference] = useWorkspacePreference(
    'potato-overview-source',
  );
  const [range, setRange] = useState<DateRange>(allDates);
  const live = completedTradesInOrder(trades).filter((trade) =>
    inDateRange(trade.tradeDate, range),
  );
  const research = backtests
    .filter((trade) => inDateRange(trade.backtestDate, range))
    .toSorted(compareBacktestEntries);
  const source =
    preference === 'live' || preference === 'backtests'
      ? preference
      : !loading &&
          !trades.some((trade) => trade.outcome !== null) &&
          backtests.length
        ? 'backtests'
        : 'live';
  const isLive = source === 'live';
  const pending = isLive
    ? loading || (!preference && !trades.length && backtestsLoading)
    : backtestsLoading;
  const data = isLive ? live : research;
  const values = data.map((trade) => trade.resultR);
  const wins = isLive
    ? live.filter((trade) => trade.outcome === 'Win').length
    : values.filter((value) => value > 0).length;
  const stats = performanceStats(values);
  const metrics = [
    { label: 'Net R', value: signedResult(stats.net), tone: stats.net },
    {
      label: 'Win rate',
      value: `${((wins / Math.max(1, data.length)) * 100).toFixed(1)}%`,
    },
    { label: 'Expectancy', value: signedResult(stats.expectancy ?? 0, 2) },
    { label: 'Max drawdown', value: `${stats.maxDrawdown.toFixed(1)}R` },
    {
      label: isLive ? 'Closed trades' : 'Backtest entries',
      value: String(data.length),
    },
    { label: 'Profit factor', value: formatRatio(stats.profitFactor) },
  ];
  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow="GBPUSD · London session"
        title="Trading overview"
        description="Live execution and research performance for your 5m and 15m strategies."
        action={
          <Button onClick={onLogTrade}>
            <Plus /> Log trade
          </Button>
        }
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-border bg-card p-1">
          {(
            [
              { label: 'Live Trading', id: 'live' },
              { label: 'Backtesting', id: 'backtests' },
            ] as const
          ).map(({ label, id }) => (
            <button
              key={id}
              type="button"
              className="workspace-section rounded-md px-3 py-2 text-sm font-medium"
              aria-pressed={source === id}
              onClick={() => setPreference(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <DateRangeFilter value={range} onChange={setRange} />
      </div>
      {pending ? (
        <WorkspaceLoading kind="chart" />
      ) : (
        <>
          <dl
            className="metric-strip grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6"
            aria-label={isLive ? 'Live performance' : 'Backtest performance'}
          >
            {metrics.map(({ label, value, tone }) => (
              <div key={label} className="metric-cell p-4 sm:p-5">
                <dt className="text-xs font-medium text-muted-foreground">
                  {label}
                </dt>
                <dd
                  className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl ${resultTone(tone)}`}
                >
                  {data.length ? value : '—'}
                </dd>
              </div>
            ))}
          </dl>
          {data.length ? (
            <>
              {isLive ? (
                <LiveEquityCurve trades={live} />
              ) : (
                <BacktestEquityCurve
                  backtests={research}
                  title="Backtest equity curve"
                  description="Cumulative R from saved 5m and 15m GBPUSD backtests in the selected period."
                />
              )}
              <div className="grid items-start gap-4 xl:grid-cols-2">
                <section className="surface overflow-hidden">
                  <h2 className="border-b border-border px-4 py-3 text-base font-semibold">
                    Recent {isLive ? 'live trades' : 'backtests'}
                  </h2>
                  <div className="divide-y divide-border">
                    {data
                      .slice(-5)
                      .reverse()
                      .map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                        >
                          <span>
                            {formatBacktestDate(
                              'tradeDate' in entry
                                ? entry.tradeDate
                                : entry.backtestDate,
                            )}{' '}
                            <StrategyLabel timeframe={entry.timeframe} />
                          </span>
                          <span
                            className={`font-mono ${resultTone(entry.resultR)}`}
                          >
                            {signedResult(entry.resultR)}
                          </span>
                        </div>
                      ))}
                  </div>
                </section>
                <MonthlyResults
                  entries={data.map((entry) => ({
                    date:
                      'tradeDate' in entry
                        ? entry.tradeDate
                        : entry.backtestDate,
                    resultR: entry.resultR,
                  }))}
                />
              </div>
            </>
          ) : (
            <section className="surface p-8 text-center">
              <h2 className="text-base font-semibold">
                {range.from || range.to
                  ? 'No results in this period'
                  : isLive
                    ? 'No completed live trades yet'
                    : 'No saved backtests yet'}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {range.from || range.to
                  ? 'Adjust the date range to find your entries.'
                  : isLive
                    ? 'Log and complete a trade to begin tracking live performance.'
                    : 'Save a research entry to see your backtest results.'}
              </p>
              <Button
                className="mt-4"
                size="sm"
                onClick={
                  range.from || range.to
                    ? () => setRange(allDates)
                    : isLive
                      ? onLogTrade
                      : onOpenBacktests
                }
              >
                {range.from || range.to
                  ? 'Reset dates'
                  : isLive
                    ? 'Log trade'
                    : 'Open backtesting'}
              </Button>
            </section>
          )}
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-sm text-muted-foreground">
          {backtestsLoading
            ? 'Loading research history…'
            : `${backtests.length} saved GBPUSD backtests · ${trades.filter((trade) => !trade.outcome).length} open live trades`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={onOpenJournal}>
            Live journal <ChevronRight />
          </Button>
          <Button variant="ghost" size="sm" onClick={onOpenBacktests}>
            Combined research <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}

function resultTone(value?: number) {
  if (value === undefined || value === 0) return '';
  return value > 0 ? 'text-profit' : 'text-destructive';
}

function MonthlyResults({
  entries,
}: {
  entries: { date: string; resultR: number }[];
}) {
  const months = monthlyNet(entries).slice(-6).reverse();
  const scale = Math.max(1, ...months.map(({ net }) => Math.abs(net)));
  return (
    <section className="surface p-4">
      <h2 className="text-base font-semibold">Monthly net R</h2>
      <ol className="mt-3 space-y-2.5">
        {months.map(({ month, net }) => (
          <li
            key={month}
            className="grid grid-cols-[5rem_1fr_4rem] items-center gap-2 text-xs"
          >
            <time dateTime={month} className="font-mono text-muted-foreground">
              {month}
            </time>
            <span aria-hidden="true" className="relative block h-2 bg-muted">
              <span className="absolute inset-y-0 left-1/2 border-l border-muted-foreground/30" />
              <span
                className={`absolute inset-y-0 ${net < 0 ? 'bg-destructive' : 'bg-profit'}`}
                style={{
                  width: `${(Math.abs(net) / scale) * 50}%`,
                  ...(net < 0 ? { right: '50%' } : { left: '50%' }),
                }}
              />
            </span>
            <span
              className={`text-right font-mono tabular-nums ${resultTone(net)}`}
            >
              {signedResult(net)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function StrategyLabel({ timeframe }: { timeframe: BacktestTimeframe }) {
  const tone =
    timeframe === '5m'
      ? 'text-strategy-five bg-strategy-five/10'
      : timeframe === '15m'
        ? 'text-strategy-fifteen bg-strategy-fifteen/10'
        : 'text-muted-foreground bg-muted';
  return (
    <span
      className={`inline-block rounded-md px-1.5 py-0.5 font-mono text-xs font-semibold ${tone}`}
    >
      {timeframe}
    </span>
  );
}

function WorkspaceLoading({ kind }: { kind: 'chart' | 'table' }) {
  return (
    <div className="surface space-y-3 p-5" aria-busy="true">
      <span className="sr-only">
        Loading {kind === 'chart' ? 'performance' : 'entries'}
      </span>
      <div className="workspace-skeleton h-5 w-40" />
      {kind === 'chart' ? (
        <div className="workspace-skeleton h-64 sm:h-80" />
      ) : (
        [1, 2, 3, 4].map((row) => (
          <div key={row} className="workspace-skeleton h-9 w-full" />
        ))
      )}
    </div>
  );
}

function DateRangeFilter({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
}) {
  const fieldId = useId();
  const today = londonToday();
  const periods = [
    { id: '1m', label: '1M' },
    { id: '3m', label: '3M' },
    { id: '6m', label: '6M' },
    { id: 'ytd', label: 'YTD' },
  ] as const;
  const hasRange = Boolean(value.from || value.to);
  return (
    <fieldset className="flex min-w-0 flex-wrap items-end gap-2 rounded-lg border border-border bg-card p-2">
      <legend className="sr-only">Date range</legend>
      <div className="flex flex-wrap gap-1">
        {periods.map(({ id, label }) => {
          const range = periodRange(today, id);
          return (
            <button
              type="button"
              key={id}
              aria-pressed={range.from === value.from && range.to === value.to}
              className="workspace-section rounded-md px-2.5 py-2 text-xs font-medium"
              onClick={() => onChange(range)}
            >
              {label}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={!hasRange}
          className="workspace-section rounded-md px-2.5 py-2 text-xs font-medium"
          onClick={() => onChange(allDates)}
        >
          All time
        </button>
      </div>
      <label
        htmlFor={`${fieldId}-from`}
        className="grid min-w-0 gap-1 text-xs text-muted-foreground"
      >
        From
        <Input
          id={`${fieldId}-from`}
          type="date"
          value={value.from}
          max={value.to || undefined}
          onChange={(event) => onChange({ ...value, from: event.target.value })}
        />
      </label>
      <label
        htmlFor={`${fieldId}-to`}
        className="grid min-w-0 gap-1 text-xs text-muted-foreground"
      >
        Through
        <Input
          id={`${fieldId}-to`}
          type="date"
          value={value.to}
          min={value.from || undefined}
          onChange={(event) => onChange({ ...value, to: event.target.value })}
        />
      </label>
      {hasRange && (
        <Button size="sm" variant="ghost" onClick={() => onChange(allDates)}>
          Reset dates
        </Button>
      )}
      {value.from && value.to && value.from > value.to && (
        <p className="basis-full text-xs text-destructive">
          Start date must be on or before the end date.
        </p>
      )}
    </fieldset>
  );
}

function compareBacktestEntries(a: SavedBacktest, b: SavedBacktest) {
  return (
    a.backtestDate.localeCompare(b.backtestDate) ||
    Date.parse(a.createdAt) - Date.parse(b.createdAt)
  );
}

function signedResult(value: number, digits = 1) {
  return `${value > 0 ? '+' : ''}${value.toFixed(digits)}R`;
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
    <article className="metric-cell p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-muted-foreground">
          {label}
        </span>
        <Icon
          className={`size-4 ${positive ? 'text-emerald-500' : 'text-primary'}`}
        />
      </div>
      <p className="mt-2 font-mono text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
        {value}
      </p>
      <p className="mt-1 text-[10px] text-muted-foreground">{detail}</p>
    </article>
  );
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
  timeframe: Exclude<BacktestTimeframe, 'ES1!'>;
}) {
  const instrument = 'GBPUSD';
  const marketLabel = `${instrument} ${timeframe}`;
  const reward = backtestReward(timeframe);
  const [backtestTab, setBacktestTab] = useState<BacktestTab>('log');
  const [backtestYear, setBacktestYear] = useState('all');
  const [backtestRange, setBacktestRange] = useState<DateRange>(allDates);
  const [historyOutcome, setHistoryOutcome] = useState('all');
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
    if (saveState === 'saving') return;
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
      try {
        setBacktests(await fetchBacktests());
      } catch {
        toast.add({
          title: 'Backtest saved',
          description:
            'History could not refresh. Reload to see the saved entry.',
        });
      }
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
  const filteredBacktests = backtests.filter(
    (item) =>
      isInYear(item.backtestDate, backtestYear) &&
      inDateRange(item.backtestDate, backtestRange),
  );
  const historyEntries =
    historyOutcome === 'all'
      ? filteredBacktests
      : filteredBacktests.filter((item) =>
          historyOutcome === 'wins' ? item.resultR > 0 : item.resultR < 0,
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
        description={`${marketLabel} · +${reward}R win / -1R loss.`}
      />
      <BacktestTabs
        value={backtestTab}
        historyCount={backtests.length}
        onChange={setBacktestTab}
      />
      {(backtestTab === 'analytics' ||
        backtestTab === 'weekdays' ||
        backtestTab === 'heatmap' ||
        backtestTab === 'history' ||
        backtestTab === 'risk-sizing') && (
        <WorkspaceFilters
          value={backtestYear}
          years={analyticsYears}
          onChange={setBacktestYear}
          range={backtestRange}
          onRangeChange={setBacktestRange}
        />
      )}
      {backtestTab === 'risk-sizing' && (
        <BacktestRiskSizing backtests={filteredBacktests} loading={loading} />
      )}
      {backtestTab === 'analytics' && !loading && (
        <div className="metric-strip mb-5 grid grid-cols-2 xl:grid-cols-4">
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
        <CalendarWorkspace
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
        />
      )}
      {backtestTab === 'analytics' && loading && (
        <WorkspaceLoading kind="chart" />
      )}
      {backtestTab === 'analytics' && !loading && (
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
                  {instrument} · {timeframe}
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
        <section className="surface p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Backtest history</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Your saved {marketLabel} results and chart screenshots.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{historyEntries.length} entries</Badge>
              {backtests.length ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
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
          {filteredBacktests.length > 0 && (
            <label className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium">
              Result
              <select
                value={historyOutcome}
                onChange={(event) => setHistoryOutcome(event.target.value)}
                className="workspace-select"
              >
                <option value="all">All results</option>
                <option value="wins">Wins</option>
                <option value="losses">Losses</option>
              </select>
            </label>
          )}
          {loading ? (
            <div className="flex min-h-28 items-center justify-center">
              <Activity className="size-4 animate-spin text-primary" />
            </div>
          ) : historyEntries.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-border p-8 text-center">
              <BarChart3 className="mx-auto size-6 text-primary" />
              <p className="mt-3 text-sm font-medium">
                {filteredBacktests.length
                  ? 'No backtests match this result filter'
                  : 'No backtests in this period'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Save a result above and your analytics will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {historyEntries.map((item) => (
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
              className="workspace-select h-10"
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
          <div className="metric-strip grid sm:grid-cols-3" aria-live="polite">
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
  const [range, setRange] = useState<DateRange>(allDates);
  const [calendarMonth, setCalendarMonth] = useState(() =>
    manilaToday().slice(0, 7),
  );
  const years = availableYears(backtests.map((item) => item.backtestDate));
  const filteredBacktests = backtests.filter(
    (item) =>
      isInYear(item.backtestDate, year) &&
      inDateRange(item.backtestDate, range),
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
    {
      value: 'comparison',
      label: 'Compare strategies',
      icon: GitCompareArrows,
    },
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
      <SectionSwitcher
        label="Combined backtesting sections"
        items={tabs}
        value={tab}
        onChange={setTab}
      />
      {(tab === 'analytics' ||
        tab === 'comparison' ||
        tab === 'heatmap' ||
        tab === 'drawdown' ||
        tab === 'risk-sizing') && (
        <WorkspaceFilters
          value={year}
          years={years}
          onChange={setYear}
          range={range}
          onRangeChange={setRange}
        />
      )}
      {tab === 'comparison' &&
        (loading ? (
          <WorkspaceLoading kind="chart" />
        ) : (
          <StrategyComparison entries={chronologicalBacktests} />
        ))}
      {tab === 'calendar' && (
        <CalendarWorkspace
          backtests={backtests}
          month={calendarMonth}
          selectedDate=""
          onMonthChange={setCalendarMonth}
          mode="combined"
        />
      )}
      {tab === 'analytics' && loading && <WorkspaceLoading kind="chart" />}
      {tab === 'analytics' && !loading && (
        <div className="premium-enter space-y-4">
          <div className="metric-strip grid grid-cols-2 xl:grid-cols-3">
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
    </>
  );
}
const comparisonLines = [
  { key: 'five', name: '5m', color: 'var(--strategy-five)' },
  { key: 'fifteen', name: '15m', color: 'var(--strategy-fifteen)' },
  { key: 'combined', name: 'Combined', color: 'var(--strategy-combined)' },
] as const;

function StrategyComparison({ entries }: { entries: SavedBacktest[] }) {
  const [visible, setVisible] = useState({
    five: true,
    fifteen: true,
    combined: true,
  });
  const [group, setGroup] = useState<'month' | 'year'>('month');
  const points = useMemo(() => strategySeries(entries), [entries]);
  const groups = new Map<string, { five: number; fifteen: number }>();
  for (const entry of entries) {
    const period = entry.backtestDate.slice(0, group === 'month' ? 7 : 4);
    const total = groups.get(period) ?? { five: 0, fifteen: 0 };
    if (entry.timeframe === '5m') total.five += entry.resultR;
    if (entry.timeframe === '15m') total.fifteen += entry.resultR;
    groups.set(period, total);
  }
  const rows = (['5m', '15m', 'Combined'] as const).map((name) => {
    const slice = entries.filter(
      (entry) => name === 'Combined' || entry.timeframe === name,
    );
    const results = slice.map((entry) => entry.resultR);
    const stats = performanceStats(results);
    const streaks = longestOutcomeStreaks(
      results.map((r) => (r > 0 ? 'Win' : r < 0 ? 'Loss' : 'Breakeven')),
    );
    return { name, count: results.length, stats, streaks };
  });
  if (!entries.length)
    return (
      <section className="surface p-8 text-center">
        <h2 className="text-base font-semibold">
          No matching strategy entries
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Reset the date filters or log backtests to compare results.
        </p>
      </section>
    );
  return (
    <div className="space-y-4">
      <section className="surface min-w-0 p-4 sm:p-6">
        <h2 className="text-base font-semibold">Strategy equity comparison</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The horizontal axis follows the saved entries in date order. Combined
          adds every logged 5m and 15m result, including separate entries on the
          same day.
        </p>
        <div
          className="my-4 flex flex-wrap gap-2"
          aria-label="Visible equity series"
        >
          {comparisonLines.map(({ key, name, color }) => (
            <button
              type="button"
              key={key}
              aria-pressed={visible[key]}
              className="workspace-section rounded-lg border border-border px-3 py-2 text-sm"
              onClick={() =>
                setVisible((current) => ({ ...current, [key]: !current[key] }))
              }
            >
              <span
                className="mr-2 inline-block size-2 rounded-full"
                style={{ backgroundColor: color }}
              />
              {name}
            </button>
          ))}
        </div>
        {Object.values(visible).some(Boolean) ? (
          <div className="h-64 min-w-0 sm:h-96">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ResearchLineChart
                data={points}
                margin={{ right: 12, top: 8 }}
                accessibilityLayer
              >
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="entry"
                  stroke="var(--muted-foreground)"
                  tick={{ fontSize: 11 }}
                  minTickGap={24}
                />
                <YAxis
                  width={48}
                  stroke="var(--muted-foreground)"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(r) => `${r}R`}
                />
                <ReferenceLine
                  y={0}
                  stroke="var(--muted-foreground)"
                  strokeDasharray="3 4"
                />
                <ChartTooltip
                  labelFormatter={(label) => {
                    const index = Number(label);
                    return index > 0 && entries[index - 1]
                      ? `Entry ${index} · ${formatBacktestDate(entries[index - 1].backtestDate)}`
                      : 'Start';
                  }}
                  formatter={(value) => signedResult(Number(value))}
                  contentStyle={{
                    background: 'var(--popover)',
                    borderColor: 'var(--border)',
                    borderRadius: 8,
                    color: 'var(--foreground)',
                  }}
                />
                {comparisonLines.map(
                  ({ key, name, color }) =>
                    visible[key] && (
                      <Line
                        key={key}
                        type="linear"
                        dataKey={key}
                        name={name}
                        stroke={color}
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    ),
                )}
              </ResearchLineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Select a series to see the equity curve.
          </p>
        )}
      </section>
      <section className="surface overflow-x-auto">
        <table className="min-w-[38rem] w-full text-left text-sm">
          <caption className="px-4 py-3 text-left text-base font-semibold">
            Strategy metrics
          </caption>
          <thead className="bg-muted text-xs text-muted-foreground">
            <tr>
              {[
                'Strategy',
                'Trades',
                'Net',
                'Expectancy',
                'Max drawdown',
                'Win streak',
                'Loss streak',
              ].map((name) => (
                <th key={name} scope="col" className="px-3 py-2">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-mono text-xs">
            {rows.map(({ name, count, stats, streaks }) => (
              <tr key={name}>
                <th scope="row" className="px-3 py-3">
                  {name === 'Combined' ? (
                    name
                  ) : (
                    <StrategyLabel timeframe={name} />
                  )}
                </th>
                <td className="px-3">{count}</td>
                <td className={`px-3 ${resultTone(stats.net)}`}>
                  {signedResult(stats.net)}
                </td>
                <td className="px-3">
                  {stats.expectancy === null
                    ? '—'
                    : signedResult(stats.expectancy, 2)}
                </td>
                <td className="px-3">{stats.maxDrawdown.toFixed(1)}R</td>
                <td className="px-3">{streaks.wins}</td>
                <td className="px-3">{streaks.losses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="surface overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <h2 className="text-base font-semibold">Period results</h2>
          <select
            aria-label="Group strategy results"
            className="workspace-select"
            value={group}
            onChange={(event) =>
              setGroup(event.target.value === 'year' ? 'year' : 'month')
            }
          >
            <option value="month">Monthly</option>
            <option value="year">Annual</option>
          </select>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-xs text-muted-foreground">
            <tr>
              {['Period', '5m', '15m', 'Combined'].map((name) => (
                <th key={name} scope="col" className="px-3 py-2">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-mono text-xs">
            {Array.from(groups)
              .reverse()
              .map(([period, result]) => (
                <tr key={period}>
                  <th scope="row" className="px-3 py-2">
                    {period}
                  </th>
                  <td className="px-3">{signedResult(result.five)}</td>
                  <td className="px-3">{signedResult(result.fifteen)}</td>
                  <td
                    className={`px-3 ${resultTone(result.five + result.fifteen)}`}
                  >
                    {signedResult(result.five + result.fifteen)}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>
    </div>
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

          <div className="metric-strip grid grid-cols-2 xl:grid-cols-4">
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
  onChange,
}: {
  value: BacktestTab;
  historyCount: number;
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
    <SectionSwitcher
      label="Backtesting sections"
      items={tabs.map((tab) => ({
        ...tab,
        count: tab.value === 'history' ? historyCount : undefined,
      }))}
      value={value}
      onChange={onChange}
    />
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
      <div className="metric-strip grid grid-cols-2 xl:grid-cols-4">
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
      <div className="metric-strip grid grid-cols-2 xl:grid-cols-4">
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
function CalendarWorkspace({
  liveTrades,
  ...calendar
}: Omit<React.ComponentProps<typeof BacktestCalendar>, 'onResultSelect'> & {
  liveTrades?: SavedTrade[];
}) {
  const wide = useWideReview();
  const [day, setDay] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; label: string } | null>(
    null,
  );
  const date = day?.startsWith(`${calendar.month}-`) ? day : null;
  const entries = liveTrades
    ? liveTrades
        .filter((trade) => trade.tradeDate === date)
        .map((trade) => ({
          id: trade.id,
          title: `${trade.timeframe} · ${trade.direction} · ${trade.tradeTime}`,
          result: trade.outcome ? signedResult(trade.resultR) : 'Open',
          resultR: trade.outcome ? trade.resultR : undefined,
          maePips: trade.outcome === 'Loss' ? null : trade.maePips,
          notes: trade.notes,
          screenshots: [
            { label: 'Entry', url: trade.imageUrl },
            { label: 'Exit', url: trade.postImageUrl },
          ],
        }))
    : calendar.backtests
        .filter((item) => item.backtestDate === date)
        .map((item) => ({
          id: item.id,
          title: `${item.timeframe} backtest`,
          result: signedResult(item.resultR),
          resultR: item.resultR,
          maePips: null,
          notes: null,
          screenshots: [{ label: 'Chart', url: item.imageUrl }],
        }));
  const total = entries.reduce((sum, trade) => sum + (trade.resultR ?? 0), 0);
  const title = date ? formatBacktestDate(date) : 'Day inspector';
  const summary = date
    ? `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} · ${signedResult(total)} total`
    : 'Select a day with results to review it.';
  const content = (
    <>
      <div key={date} className="divide-y divide-border">
        {entries.map((entry) => (
          <article key={entry.id} className="space-y-3 px-4 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-medium">{entry.title}</h3>
              <span
                className={`font-mono text-sm ${resultTone(entry.resultR)}`}
              >
                {entry.result}
              </span>
            </div>
            {entry.maePips !== null && (
              <p className="text-xs text-muted-foreground">
                MAE {entry.maePips} pips
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {entry.screenshots.map(
                ({ label, url }) =>
                  url && (
                    <figure
                      key={label}
                      className={
                        entry.screenshots.length === 1 ? 'sm:col-span-2' : ''
                      }
                    >
                      <button
                        type="button"
                        className="review-frame"
                        aria-label={`Enlarge ${label.toLowerCase()} screenshot`}
                        onClick={() =>
                          setPreview({ url, label: `${label} · ${title}` })
                        }
                      >
                        <Image
                          src={url}
                          alt={`${label} trade screenshot`}
                          fill
                          sizes={
                            wide ? '320px' : '(min-width: 640px) 380px, 85vw'
                          }
                          className="object-contain"
                        />
                      </button>
                      <figcaption className="mt-1 text-xs text-muted-foreground">
                        {label}
                      </figcaption>
                    </figure>
                  ),
              )}
            </div>
            {entry.screenshots.every(({ url }) => !url) && (
              <p className="text-xs text-muted-foreground">
                No screenshots saved.
              </p>
            )}
            {entry.notes && (
              <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                {entry.notes}
              </p>
            )}
          </article>
        ))}
      </div>
      <Dialog
        open={Boolean(preview)}
        onOpenChange={(open) => !open && setPreview(null)}
      >
        <DialogContent className="max-h-[92vh] overflow-hidden p-3 sm:max-w-5xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Trade screenshot</DialogTitle>
            <DialogDescription>{preview?.label}</DialogDescription>
          </DialogHeader>
          {preview && (
            <div className="relative min-h-52 w-full overflow-hidden rounded-xl bg-muted sm:min-h-[70vh]">
              <Image
                src={preview.url}
                alt={preview.label}
                fill
                sizes="(max-width: 1024px) 95vw, 960px"
                className="object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );

  return (
    <div className="review-workspace calendar-workspace">
      <BacktestCalendar
        {...calendar}
        selectedDate={date ?? calendar.selectedDate}
        onMonthChange={(month) => {
          setDay(null);
          setPreview(null);
          calendar.onMonthChange(month);
        }}
        onResultSelect={(selected) => {
          setDay(selected);
          setPreview(null);
        }}
      />
      {wide ? (
        <aside
          className="surface review-sidebar min-w-0 overflow-y-auto"
          aria-label="Day inspector"
        >
          <header className="border-b border-border px-4 py-4">
            <h2 className="text-base font-semibold">{title}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{summary}</p>
          </header>
          {content}
        </aside>
      ) : (
        <Dialog
          open={Boolean(date)}
          onOpenChange={(open) => {
            if (!open) {
              setDay(null);
              setPreview(null);
            }
          }}
        >
          <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{summary}</DialogDescription>
            </DialogHeader>
            {content}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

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
  const currentMonth = (mode === 'live' ? londonToday() : manilaToday()).slice(
    0,
    7,
  );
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
        <div className="flex flex-wrap items-center gap-1.5">
          {month !== currentMonth && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onMonthChange(currentMonth)}
            >
              This month
            </Button>
          )}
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
          <div
            aria-live="polite"
            className="min-w-28 text-center text-sm font-semibold sm:min-w-36"
          >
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
      <div className="mt-5 grid grid-cols-7 overflow-hidden rounded-xl border-l border-t border-border text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div
            key={day}
            className="border-b border-r border-border bg-muted/45 py-2.5"
          >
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
              aria-pressed={result ? selectedDate === date : undefined}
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
  dates,
  title,
  description,
  countLabel,
}: {
  values: number[];
  dates: string[];
  title: string;
  description: string;
  countLabel: string;
}) {
  const chartId = `equity-${useId().replaceAll(':', '')}`;
  const [cursor, setCursor] = useState<number | null>(null);
  const width = 1000;
  const height = 300;
  const chart = useMemo(() => {
    const series = [{ equity: 0, drawdown: 0 }];
    let equity = 0;
    let peak = 0;
    let min = 0;
    let maxDrawdown = 0;
    for (const result of values) {
      equity += result;
      peak = Math.max(peak, equity);
      min = Math.min(min, equity);
      const drawdown = peak - equity;
      maxDrawdown = Math.max(maxDrawdown, drawdown);
      series.push({ equity, drawdown });
    }
    const padding = Math.max(0.5, (peak - min) * 0.08);
    const low = min - padding;
    const high = peak + padding;
    const xFor = (i: number) => (i / Math.max(1, values.length)) * width;
    const yFor = (value: number) => ((high - value) / (high - low)) * height;
    const ticks = Array.from(
      { length: 5 },
      (_, i) => high - ((high - low) * i) / 4,
    );
    const line = series
      .map(
        (point, i) => `${xFor(i).toFixed(1)},${yFor(point.equity).toFixed(1)}`,
      )
      .join(' ');
    return { series, equity, peak, maxDrawdown, xFor, yFor, ticks, line };
  }, [values]);
  const { series, equity, peak, maxDrawdown, xFor, yFor, ticks, line } = chart;
  const index = Math.min(cursor ?? values.length, values.length);
  const selected = series[index];
  const position =
    index === 0
      ? 'Start'
      : `Trade ${index} of ${values.length} · ${formatBacktestDate(dates[index - 1])}`;

  return (
    <article className="surface equity-card overflow-hidden p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            {description}
          </p>
        </div>
        {values.length > 0 && (
          <dl className="flex flex-wrap gap-x-5 gap-y-2">
            {[
              {
                label: 'Net',
                value: signedResult(equity),
                tone: resultTone(equity),
              },
              { label: 'Peak', value: signedResult(peak) },
              { label: 'Max drawdown', value: `${maxDrawdown.toFixed(1)}R` },
            ].map((metric) => (
              <div key={metric.label} className="border-l border-border pl-3">
                <dt className="text-xs text-muted-foreground">
                  {metric.label}
                </dt>
                <dd
                  className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${metric.tone ?? ''}`}
                >
                  {metric.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </header>
      {values.length ? (
        <>
          <div className="mt-7 flex gap-3 sm:gap-4">
            <div
              aria-hidden="true"
              className="-my-2 flex w-12 shrink-0 flex-col justify-between text-right font-mono text-[10px] tabular-nums text-muted-foreground"
            >
              {ticks.map((tick) => (
                <span key={tick}>{tick.toFixed(1)}R</span>
              ))}
            </div>
            <div
              className="relative h-64 min-w-0 flex-1 cursor-crosshair sm:h-80 xl:h-96"
              onPointerMove={(event) => {
                const { left, width: plotWidth } =
                  event.currentTarget.getBoundingClientRect();
                if (!plotWidth) return;
                const progress = Math.min(
                  1,
                  Math.max(0, (event.clientX - left) / plotWidth),
                );
                setCursor(Math.round(progress * values.length));
              }}
            >
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="h-full w-full overflow-visible"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={chartId} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="var(--primary)"
                      stopOpacity=".18"
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--primary)"
                      stopOpacity="0"
                    />
                  </linearGradient>
                </defs>
                {ticks.map((tick) => (
                  <line
                    key={tick}
                    x1="0"
                    x2={width}
                    y1={yFor(tick)}
                    y2={yFor(tick)}
                    stroke="var(--border)"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <line
                  x1="0"
                  x2={width}
                  y1={yFor(0)}
                  y2={yFor(0)}
                  stroke="var(--muted-foreground)"
                  strokeOpacity=".4"
                  strokeDasharray="3 5"
                  vectorEffect="non-scaling-stroke"
                />
                <polygon
                  points={`0,${height} ${line} ${width},${height}`}
                  fill={`url(#${chartId})`}
                />
                <polyline
                  points={line}
                  pathLength={1}
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="equity-line"
                />
                <line
                  x1={xFor(index)}
                  x2={xFor(index)}
                  y1="0"
                  y2={height}
                  stroke="var(--primary)"
                  strokeOpacity=".55"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary"
                style={{
                  left: `${(xFor(index) / width) * 100}%`,
                  top: `${(yFor(selected.equity) / height) * 100}%`,
                }}
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <label className="flex min-w-36 flex-1 items-center gap-3 text-xs text-muted-foreground sm:max-w-72">
              Trade position
              <input
                type="range"
                min={0}
                max={values.length}
                value={index}
                aria-valuetext={`${position}, equity ${signedResult(selected.equity)}, drawdown ${selected.drawdown.toFixed(1)}R`}
                onChange={(event) => setCursor(Number(event.target.value))}
                className="min-w-0 flex-1 accent-primary"
              />
            </label>
            <p className="font-mono text-xs tabular-nums text-muted-foreground">
              <span className="text-foreground">{position}</span> · Equity{' '}
              {signedResult(selected.equity)} · Drawdown{' '}
              {selected.drawdown.toFixed(1)}R
            </p>
          </div>
          <div className="mt-2 flex justify-between gap-2 font-mono text-xs text-muted-foreground">
            <span>{formatBacktestDate(dates[0])}</span>
            <span>{formatBacktestDate(dates.at(-1)!)}</span>
          </div>
        </>
      ) : (
        <p className="mt-5 grid min-h-36 place-items-center border-t border-border text-sm text-muted-foreground">
          {countLabel}
        </p>
      )}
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
      dates={chronological.map((item) => item.backtestDate)}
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

function completedTradesInOrder(trades: SavedTrade[]) {
  return trades
    .filter((trade) => trade.outcome !== null)
    .toSorted(
      (a, b) =>
        a.tradeDate.localeCompare(b.tradeDate) ||
        a.tradeTime.localeCompare(b.tradeTime) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
}

function LiveEquityCurve({ trades }: { trades: SavedTrade[] }) {
  const chronological = completedTradesInOrder(trades);
  return (
    <EquityCurveCard
      values={chronological.map((trade) => trade.resultR)}
      dates={chronological.map((trade) => trade.tradeDate)}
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
    <div className="metric-cell p-4 sm:p-5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 break-words font-mono text-lg font-semibold tracking-tight tabular-nums sm:text-xl">
        {value}
      </p>
    </div>
  );
}
function WorkspaceFilters({
  range,
  onRangeChange,
  ...year
}: React.ComponentProps<typeof YearFilter> & {
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-2">
      <YearFilter {...year} />
      <DateRangeFilter value={range} onChange={onRangeChange} />
      {(year.value !== 'all' || range.from || range.to) && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            year.onChange('all');
            onRangeChange(allDates);
          }}
        >
          Reset filters
        </Button>
      )}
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
    <div className="flex justify-end">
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
  const [journalRange, setJournalRange] = useState<DateRange>(allDates);
  const [journalDate, setJournalDate] = useState(londonToday);
  const [calendarMonth, setCalendarMonth] = useState(() =>
    londonToday().slice(0, 7),
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<SavedTrade | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedTrade | null>(null);
  const [deleting, setDeleting] = useState(false);
  const analyticsYears = availableYears(trades.map((item) => item.tradeDate));
  const filteredTrades = trades.filter(
    (item) =>
      isInYear(item.tradeDate, journalYear) &&
      inDateRange(item.tradeDate, journalRange),
  );
  const completed = filteredTrades.filter((item) => item.outcome !== null);
  const wins = completed.filter((item) => item.outcome === 'Win').length;
  const losses = completed.filter((item) => item.outcome === 'Loss').length;
  const netR = completed.reduce((total, item) => total + item.resultR, 0);
  const liveStreaks = longestOutcomeStreaks(
    completed.map((item) => item.outcome!),
  );
  const chronologicalCompleted = completedTradesInOrder(filteredTrades);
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
      {journalTab !== 'calendar' ? (
        <WorkspaceFilters
          value={journalYear}
          years={analyticsYears}
          onChange={setJournalYear}
          range={journalRange}
          onRangeChange={setJournalRange}
        />
      ) : null}
      {journalTab === 'calendar' ? (
        <CalendarWorkspace
          backtests={calendarTrades}
          liveTrades={trades}
          month={calendarMonth}
          selectedDate={journalDate}
          onMonthChange={setCalendarMonth}
          mode="live"
          onDateSelect={(date) => {
            setJournalTab('trades');
            openTrade(date);
          }}
        />
      ) : null}
      {journalTab === 'analytics' && loading && (
        <WorkspaceLoading kind="chart" />
      )}
      {journalTab === 'analytics' && !loading ? (
        <>
          <div className="metric-strip mb-4 grid grid-cols-2 xl:grid-cols-4">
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
          trades={filteredTrades}
          allTradeCount={trades.length}
          onResetPeriod={() => {
            setJournalYear('all');
            setJournalRange(allDates);
          }}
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
    <SectionSwitcher
      label="Journal sections"
      items={tabs.map((tab) => ({
        ...tab,
        count: tab.value === 'trades' ? tradeCount : undefined,
      }))}
      value={value}
      onChange={onChange}
    />
  );
}

function LiveTradeHistory({
  trades,
  allTradeCount,
  onResetPeriod,
  loading,
  onAdd,
  onComplete,
  onDelete,
}: {
  trades: SavedTrade[];
  allTradeCount: number;
  onResetPeriod: () => void;
  loading: boolean;
  onAdd: () => void;
  onComplete: (trade: SavedTrade) => void;
  onDelete: (trade: SavedTrade) => void;
}) {
  const wide = useWideReview();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [strategyFilter, setStrategyFilter] = useState('all');
  const [outcomeFilter, setOutcomeFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(0);
  const pageSize = 30;
  const sortedTrades = trades
    .filter(
      (trade) =>
        (strategyFilter === 'all' || strategyFilter === trade.timeframe) &&
        (outcomeFilter === 'all' ||
          outcomeFilter === (trade.outcome ?? 'Open')),
    )
    .toSorted((a, b) => {
      const dateOrder =
        b.tradeDate.localeCompare(a.tradeDate) ||
        b.tradeTime.localeCompare(a.tradeTime) ||
        Date.parse(b.createdAt) - Date.parse(a.createdAt);
      if (sort === 'best' || sort === 'worst') {
        if (Boolean(a.outcome) !== Boolean(b.outcome))
          return a.outcome ? -1 : 1;
        return (
          (sort === 'best' ? b.resultR - a.resultR : a.resultR - b.resultR) ||
          dateOrder
        );
      }
      return sort === 'oldest' ? -dateOrder : dateOrder;
    });
  const pageCount = Math.max(1, Math.ceil(sortedTrades.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleTrades = sortedTrades.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );
  const selected =
    visibleTrades.find((trade) => trade.id === selectedId) ??
    (wide ? visibleTrades[0] : undefined);
  const selectTrade = (id: string) => {
    setSelectedId(id);
    if (!wide) setMobileOpen(true);
  };
  const review = selected && (
    <TradeReview
      key={selected.id}
      trade={selected}
      onComplete={(trade) => {
        setMobileOpen(false);
        onComplete(trade);
      }}
      onDelete={(trade) => {
        setMobileOpen(false);
        onDelete(trade);
      }}
    />
  );

  return (
    <div className="review-workspace trades-workspace">
      <section className="surface min-w-0 overflow-hidden">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
          <h2 className="text-base font-semibold">Trade history</h2>
          <p className="text-xs text-muted-foreground">
            {loading
              ? 'Loading…'
              : `${sortedTrades.length} of ${allTradeCount} entries`}
          </p>
        </header>
        {!loading && trades.length > 0 && (
          <div className="flex flex-wrap items-end gap-3 border-b border-border px-4 py-3 sm:px-6">
            <label className="grid gap-1 text-xs font-medium">
              Strategy
              <select
                value={strategyFilter}
                onChange={(event) => {
                  setStrategyFilter(event.target.value);
                  setPage(0);
                }}
                className="workspace-select"
              >
                <option value="all">All strategies</option>
                <option value="5m">5m</option>
                <option value="15m">15m</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Result
              <select
                value={outcomeFilter}
                onChange={(event) => {
                  setOutcomeFilter(event.target.value);
                  setPage(0);
                }}
                className="workspace-select"
              >
                <option value="all">All results</option>
                <option value="Open">Open</option>
                <option value="Win">Wins</option>
                <option value="Loss">Losses</option>
                <option value="Breakeven">Breakeven</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Sort
              <select
                value={sort}
                className="workspace-select"
                onChange={(event) => {
                  setSort(event.target.value);
                  setPage(0);
                }}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="best">Highest R</option>
                <option value="worst">Lowest R</option>
              </select>
            </label>
            {(strategyFilter !== 'all' || outcomeFilter !== 'all') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStrategyFilter('all');
                  setOutcomeFilter('all');
                  setPage(0);
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
        {loading ? (
          <WorkspaceLoading kind="table" />
        ) : visibleTrades.length ? (
          <div className="max-h-[37rem] overflow-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Live trades</caption>
              <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium sm:px-6">
                    Trade
                  </th>
                  <th
                    scope="col"
                    className="hidden px-3 py-3 font-medium sm:table-cell"
                  >
                    Strategy
                  </th>
                  <th scope="col" className="px-3 py-3 font-medium">
                    Result
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right font-medium sm:px-6"
                  >
                    <span className="sr-only">Review</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleTrades.map((trade) => (
                  <tr
                    key={trade.id}
                    className={`transition-colors hover:bg-muted/40 ${wide && selected?.id === trade.id ? 'bg-accent/65' : ''}`}
                  >
                    <th scope="row" className="px-4 py-3 font-medium sm:px-6">
                      <button
                        type="button"
                        aria-label={`Review ${trade.timeframe} trade on ${formatBacktestDate(trade.tradeDate)} at ${trade.tradeTime}`}
                        aria-haspopup={wide ? undefined : 'dialog'}
                        aria-pressed={
                          wide ? selected?.id === trade.id : undefined
                        }
                        onClick={() => selectTrade(trade.id)}
                        className="rounded-sm text-left hover:text-primary"
                      >
                        <span className="block">
                          {formatBacktestDate(trade.tradeDate)}
                        </span>
                        <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                          {trade.tradeTime} · {trade.direction}
                          <span className="sm:hidden">
                            {' '}
                            · {trade.timeframe}
                          </span>
                        </span>
                      </button>
                    </th>
                    <td className="hidden px-3 py-3 sm:table-cell">
                      <StrategyLabel timeframe={trade.timeframe} />
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-3 font-mono text-sm font-medium tabular-nums ${resultTone(trade.outcome ? trade.resultR : undefined)}`}
                    >
                      {trade.outcome ? (
                        signedResult(trade.resultR)
                      ) : (
                        <span className="font-sans text-xs text-muted-foreground">
                          Open
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right sm:px-6">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Open trade details for ${trade.tradeTime}`}
                        aria-haspopup={wide ? undefined : 'dialog'}
                        onClick={() => selectTrade(trade.id)}
                      >
                        <ChevronRight />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : trades.length ? (
          <p className="px-5 py-12 text-center text-sm text-muted-foreground">
            No trades match these filters.
          </p>
        ) : allTradeCount > 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm text-muted-foreground">
              No live trades in this period.
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={onResetPeriod}
            >
              Reset dates
            </Button>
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
        {pageCount > 1 && (
          <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-2 text-xs text-muted-foreground">
            <Button
              size="sm"
              variant="ghost"
              disabled={currentPage === 0}
              onClick={() => {
                setPage(currentPage - 1);
                setMobileOpen(false);
              }}
            >
              Previous
            </Button>
            <span>
              Page {currentPage + 1} of {pageCount}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={currentPage + 1 === pageCount}
              onClick={() => {
                setPage(currentPage + 1);
                setMobileOpen(false);
              }}
            >
              Next
            </Button>
          </div>
        )}
      </section>
      {wide ? (
        <aside
          className="surface review-sidebar flex min-h-64 min-w-0 flex-col overflow-hidden"
          aria-label="Trade review"
        >
          {selected ? (
            <>
              <header className="border-b border-border px-6 py-5">
                <h2 className="text-base font-semibold">
                  GBPUSD · {selected.timeframe} {selected.direction}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatBacktestDate(selected.tradeDate)} ·{' '}
                  {selected.tradeTime} London time
                </p>
              </header>
              {review}
            </>
          ) : (
            <p className="m-auto p-5 text-sm text-muted-foreground">
              Select a trade to review.
            </p>
          )}
        </aside>
      ) : (
        <Sheet
          open={mobileOpen && Boolean(selected)}
          onOpenChange={setMobileOpen}
        >
          <SheetContent
            side="right"
            className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[46rem] motion-reduce:transition-none"
          >
            {selected && (
              <>
                <SheetHeader className="border-b border-border px-5 py-5 pr-14 sm:px-6">
                  <SheetTitle className="text-lg font-semibold">
                    GBPUSD · {selected.timeframe} {selected.direction}
                  </SheetTitle>
                  <SheetDescription>
                    {formatBacktestDate(selected.tradeDate)} ·{' '}
                    {selected.tradeTime} London time
                  </SheetDescription>
                </SheetHeader>
                {review}
              </>
            )}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

function TradeReview({
  trade,
  onComplete,
  onDelete,
}: {
  trade: SavedTrade;
  onComplete: (trade: SavedTrade) => void;
  onDelete: (trade: SavedTrade) => void;
}) {
  const [imagePreview, setImagePreview] = useState<{
    url: string;
    label: string;
  } | null>(null);
  return (
    <>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-3">
          <TradeValue
            label="Result"
            value={
              trade.outcome
                ? `${signedResult(trade.resultR)} · ${trade.outcome}`
                : 'Open'
            }
            tone={trade.outcome ? trade.resultR : undefined}
          />
          <TradeValue
            label="MAE"
            value={trade.maePips === null ? '—' : `${trade.maePips} pips`}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { label: 'Entry screenshot', url: trade.imageUrl },
            { label: 'Exit screenshot', url: trade.postImageUrl },
          ].map(({ label, url }) => (
            <div key={label} className="space-y-2">
              <h3 className="text-xs font-medium">{label}</h3>
              {url ? (
                <button
                  type="button"
                  aria-label={`Enlarge ${label.toLowerCase()}`}
                  onClick={() => setImagePreview({ url, label })}
                  className="review-frame"
                >
                  <Image
                    src={url}
                    alt={label}
                    fill
                    sizes="(max-width: 639px) 90vw, 345px"
                    className="object-contain"
                  />
                </button>
              ) : (
                <p className="grid aspect-video place-items-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                  No screenshot
                </p>
              )}
            </div>
          ))}
        </div>
        <div>
          <h3 className="text-xs font-medium">Notes</h3>
          <p className="mt-2 whitespace-pre-wrap break-words border-l-2 border-accent pl-3 text-sm leading-relaxed text-muted-foreground">
            {trade.notes || 'No notes for this trade.'}
          </p>
        </div>
      </div>
      <footer className="flex flex-wrap justify-between gap-2 border-t border-border p-4 sm:px-6">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            onDelete(trade);
          }}
        >
          <Trash2 /> Delete trade
        </Button>
        <Button
          type="button"
          onClick={() => {
            onComplete(trade);
          }}
        >
          {trade.outcome ? <Pencil /> : <Check />}
          {trade.outcome ? 'Edit result' : 'Complete trade'}
        </Button>
      </footer>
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
  const submitLock = useRef(false);
  const outcome =
    resultR === String(reward) ? 'Win' : resultR === '-1' ? 'Loss' : null;
  const save = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trade || !outcome || submitLock.current) return;
    submitLock.current = true;
    setSaving(true);
    setError('');
    const payload = new FormData();
    payload.set('resultR', resultR);
    if (outcome !== 'Loss') payload.set('maePips', maePips);
    payload.set('notes', notes);
    if (postImage) payload.set('postImage', postImage);
    try {
      const response = await fetch(`/api/trades/${trade.id}`, {
        method: 'PATCH',
        body: payload,
      });
      if (!response.ok) {
        setError(
          response.status === 401
            ? 'Your session expired. Sign in again before saving.'
            : response.status === 400
              ? 'Check the outcome, MAE and optional image.'
              : 'Unable to save this result. Try again.',
        );
        return;
      }
      await onSaved();
      toast.add({ title: 'Trade result saved', type: 'success' });
      onOpenChange(false);
    } catch {
      setError(
        'The connection was interrupted. Check Trade History before trying again.',
      );
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };
  return (
    <Dialog
      open={Boolean(trade)}
      onOpenChange={(open) => {
        if (!saving) onOpenChange(open);
      }}
    >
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
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [touched, setTouched] = useState(false);
  const submitLock = useRef(false);
  const requestClose = (nextOpen: boolean) => {
    if (nextOpen || saving) return;
    if (touched || imageFile) setConfirmDiscard(true);
    else onOpenChange(false);
  };
  const save = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    setSaving(true);
    setError('');
    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.set(key, value));
    if (imageFile) payload.set('image', imageFile);
    try {
      const response = await fetch('/api/trades', {
        method: 'POST',
        body: payload,
      });
      if (!response.ok) {
        setError(
          response.status === 401
            ? 'Your session expired. Sign in again before saving.'
            : response.status === 400
              ? 'Check your date, time and optional image, then try again.'
              : 'Unable to save this trade. Please try again.',
        );
        return;
      }
      await onSaved();
      toast.add({ title: 'Trade logged', type: 'success' });
      onOpenChange(false);
    } catch {
      setError(
        'The connection was interrupted. Check Trade History before trying again.',
      );
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };
  return (
    <Sheet open={open} onOpenChange={requestClose}>
      <SheetContent
        side="right"
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[36rem]"
      >
        <SheetHeader className="border-b border-border p-5 pr-14">
          <SheetTitle>Log live trade</SheetTitle>
          <SheetDescription>
            GBPUSD · London session · choose the 5m or 15m strategy
          </SheetDescription>
        </SheetHeader>
        <form
          onSubmit={save}
          onChange={() => setTouched(true)}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Strategy">
              <Select
                value={form.timeframe}
                onValueChange={(value) => {
                  if (!value) return;
                  setTouched(true);
                  setForm({
                    ...form,
                    timeframe: value as '5m' | '15m',
                  });
                }}
              >
                <SelectTrigger aria-label="Strategy" className="w-full">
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
                onValueChange={(value) => {
                  if (!value) return;
                  setTouched(true);
                  setForm({ ...form, direction: value as 'Buy' | 'Sell' });
                }}
              >
                <SelectTrigger aria-label="Direction" className="w-full">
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
                aria-label="Trade date (London)"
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
                aria-label="Trade time (London)"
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
              aria-label="Trade notes"
              maxLength={5000}
              rows={5}
              placeholder="Why you entered, what you saw, execution mistakes, and what to repeat next time…"
              value={form.notes}
              onChange={(event) =>
                setForm({ ...form, notes: event.target.value })
              }
            />
          </Field>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => requestClose(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save live trade'}
            </Button>
          </DialogFooter>
        </form>
        <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Discard this trade draft?</AlertDialogTitle>
              <AlertDialogDescription>
                The entry and its screenshot have not been saved.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep editing</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  setConfirmDiscard(false);
                  onOpenChange(false);
                }}
              >
                Discard draft
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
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
        className={`text-right font-mono font-semibold tabular-nums ${tone === 'win' ? 'text-emerald-700 dark:text-emerald-400' : tone === 'loss' ? 'text-destructive' : ''}`}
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
    <header className="workspace-heading mb-5 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border px-4 py-5 sm:px-6 sm:py-6">
      <div>
        <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[.15em] text-primary">
          {eyebrow}
        </p>
        <h1 className="text-2xl font-semibold tracking-[-.045em] sm:text-[34px]">
          {title}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {description}
        </p>
      </div>
      {action}
    </header>
  );
}

function SectionSwitcher<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly {
    value: T;
    label: string;
    icon: typeof CalendarDays;
    count?: number;
  }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="mb-5 flex min-w-0 flex-wrap gap-1 rounded-xl border border-border bg-card p-1.5">
      <legend className="sr-only">{label}</legend>
      {items.map(({ value: key, label: name, icon: Icon, count }) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className="workspace-section flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-medium sm:text-sm"
        >
          <Icon className="size-4 shrink-0" />
          {name}
          {count !== undefined && (
            <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              {count}
            </span>
          )}
        </button>
      ))}
    </fieldset>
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
  const options = [
    {
      value: reward === 2 ? '2' : '3',
      title: `+${reward}R`,
      label: 'Win',
      tone: 'win',
    },
    { value: '-1', title: '-1R', label: 'Loss', tone: 'loss' },
  ] as const;
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-2 gap-3">
        {options.map((option) => (
          <label
            key={option.value}
            className={`result-choice result-choice-${option.tone} ${value === option.value ? 'is-active' : ''}`}
          >
            <input
              className="result-choice-input"
              type="radio"
              name={`${fieldId}-result`}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span className="font-mono text-lg font-semibold">
              {option.title}
            </span>
            <span className="text-xs">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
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
