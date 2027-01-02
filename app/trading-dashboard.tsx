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
import CausewayDashboard from './causeway-dashboard';
import { CoastIcon, type CoastIconName } from './coast/icons';
import { AppWheel, type WheelSlot } from './coast/wheel';
import {
  CoastLineVehicle,
  CoastScenery,
  type CoastSceneName,
} from './coast/art';
import { CoastSunrise } from './coast/sunrise';
import { CoastWeather } from './coast/weather';
import { CoastUploadPreview } from './coast/upload';
import { coastSelected, coastStill } from './coast/clock';
import { coastCue } from './coast/life';
import { CoastSound } from './coast/sound';
import { CoastDeep } from './coast/deep';
import { installApp, useInstallChoice } from './coast/install';
import { CoastMilestones } from './coast/milestones';
import {
  CoastEffectsMenu,
  saveCoastSetting,
  useCoastSettings,
} from './coast/settings';
import { effectsPreference } from './coast/sky';
import { CoastTide } from './coast/tide';
import {
  coastDelete,
  CoastEffects,
  coastFeedback,
  coastMutationId,
  coastOrigin,
  coastRowExit,
  coastRowOrigin,
  coastSubmitOrigin,
} from './coast/feedback';
import {
  CoastCrab,
  CoastHeatmapStreet,
  CoastSurfboard,
} from './coast/research-art';
import { AppPreview, PotatoBrand, potatoApps } from './app-library';
import Home, { type HomePlace } from './os/home';
import Reminders from './os/reminders';
import { ReminderAlerts } from './os/alerts';
import Links from './os/links';
import Arcade from './os/arcade';
import Trivia from './os/trivia';
import Shows, { ShowSchedules } from './os/shows';
import BringOver from './os/bring-over';
import { CausewayTradeForm } from './causeway-forms';
import Finance from './finance';
import { MessageBottle } from './coast/bottle';
import { LondonWatch } from './coast/session';
import JournalReview, { PlanChoice, ReviewNotice } from './journal-review';
import type { ReviewTest, ReviewTrade } from '@/lib/review';
import {
  journalSetup,
  journalSetups,
  type JournalBalance,
  type JournalSetup,
  type CausewayRecord,
} from '@/lib/causeway';
import JournalStart from './journal-start';
import { landmarksReached } from '@/lib/city';
import { nextEpisodes, playedFor, siteHost, streakOf } from '@/lib/os';
import { dueNow } from '@/lib/os-day';
import { currentOs, loadOs, settleOs, useOs } from '@/lib/os-store';
import { dayOf, untilText } from '@/lib/os-words';
import { MonthlyHeatmap, TradeStrip, type OverviewEntry } from './overview';
import WorkspaceDateFilter from './workspace-date-filter';
import EquityCurve from './overview-equity';
import PerformanceSummary from './performance-summary';
import {
  CartesianGrid,
  Line,
  LineChart as ResearchLineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
  ReferenceDot,
  ReferenceLine,
} from 'recharts';
import {
  Activity,
  BellRing,
  CircleHelp,
  Download,
  Gamepad2,
  Link2,
  Tv,
  Smartphone,
  Waves,
  BarChart3,
  BookOpenCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  LayoutDashboard,
  House,
  ImagePlus,
  LockKeyhole,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  WalletCards,
  X,
  ZoomIn,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { backupCsv, financeCsv } from '@/lib/backup';
import { monthName, monthOf, monthSummary, peso } from '@/lib/finance';
import {
  changePasscode,
  currentFinance,
  loadFinance,
  settleFinance,
  useFinance,
  useFinancePasscode,
  useFinanceStatus,
} from '@/lib/finance-store';
import {
  hiddenEntries,
  noHiddenEntries,
  settleDeletes,
  watchHiddenEntries,
} from '@/lib/deferred-delete';
import { backtestReward, type BacktestTimeframe } from '@/lib/backtests';
import {
  allDates,
  inDateRange,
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

type JournalView =
  | 'overview'
  | 'backtesting'
  | 'backtesting-15m'
  | 'backtesting-combined'
  | 'journal';
/** The apps around the journal, each with its own address. */
const osViews = {
  reminders: { label: 'Reminders', icon: 'Reminders' },
  links: { label: 'Links', icon: 'Links' },
  arcade: { label: 'Arcade', icon: 'Arcade' },
  trivia: { label: 'Daily trivia', icon: 'Trivia' },
  shows: { label: 'TV shows', icon: 'TV shows' },
} as const satisfies Record<string, { label: string; icon: CoastIconName }>;
type OsView = keyof typeof osViews;
const osLucide = {
  reminders: BellRing,
  links: Link2,
  arcade: Gamepad2,
  trivia: CircleHelp,
  shows: Tv,
};
const isOsView = (view: string): view is OsView => Object.hasOwn(osViews, view);
type View = JournalView | 'apps' | 'finance' | 'workout' | OsView;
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
  variables?: { journalSetup?: JournalSetup };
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
  setup?: JournalSetup | null;
  stopPips?: number | null;
  resultPips?: number | null;
  pnlUsd?: number | null;
  entryPrice: number | null;
  stopLoss: number | null;
  lotSize: number | null;
  exitPrice: number | null;
  resultR: number;
  maePips: number | null;
  notes: string;
  followedPlan: boolean | null;
  imageUrl: string | null;
  postImageUrl: string | null;
  outcome: 'Win' | 'Loss' | 'Breakeven' | null;
  completedAt: string | null;
  createdAt: string;
};
type BacktestTab = 'log' | 'calendar' | 'analytics' | 'history';
type JournalTab = 'trades' | 'calendar' | 'analytics' | 'review';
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
const londonDay = (moment: string) =>
  new Date(moment).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
/** The newest month with an entry, or this month when there are none. */
const latestMonth = (dates: string[], today: string) =>
  (dates.length
    ? dates.reduce((latest, date) => (date > latest ? date : latest))
    : today
  ).slice(0, 7);
const availableYears = (dates: string[]) =>
  [...new Set(dates.map((date) => date.slice(0, 4)))]
    .filter((year) => /^\d{4}$/.test(year))
    .sort((a, b) => b.localeCompare(a));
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

type NavItem = {
  id: 'overview' | 'journal' | 'backtesting';
  label: string;
  icon: typeof LayoutDashboard;
  coastIcon: CoastIconName;
};
const nav: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    coastIcon: 'Overview',
  },
  {
    id: 'journal',
    label: 'Journal',
    icon: BookOpenCheck,
    coastIcon: 'Journal',
  },
  {
    id: 'backtesting',
    label: 'Backtests',
    icon: FlaskConical,
    coastIcon: 'Combined backtest',
  },
];

/** The Backtests page, one address for each choice on its switch. */
const strategies: {
  view: Extract<JournalView, `backtesting${string}`>;
  label: string;
  command: string;
  icon: CoastIconName;
}[] = [
  {
    view: 'backtesting',
    label: '5m',
    command: '5m backtests',
    icon: '5m backtest',
  },
  {
    view: 'backtesting-15m',
    label: '15m',
    command: '15m backtests',
    icon: '15m backtest',
  },
  {
    view: 'backtesting-combined',
    label: 'Both',
    command: '5m and 15m backtests together',
    icon: 'Combined backtest',
  },
];
const isBacktests = (view: View) => view.startsWith('backtesting');
/** The menu item a page belongs to. */
const sectionOf = (view: View) =>
  nav.find(({ id }) => id === (isBacktests(view) ? 'backtesting' : view));
const money = (value: number, currency = 'USD') =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);

const themeEvent = 'potato-journal-theme-change';
function subscribeToTheme(change: () => void) {
  window.addEventListener('storage', change);
  window.addEventListener(themeEvent, change);
  return () => {
    window.removeEventListener('storage', change);
    window.removeEventListener(themeEvent, change);
  };
}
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

export default function TradingDashboard({
  userEmail,
  initialBalance,
}: {
  userEmail: string;
  initialBalance: JournalBalance;
}) {
  const [view, setView] = useState<View>('apps');
  const [savedBacktests, setBacktests] = useState<SavedBacktest[]>([]);
  // Entries inside their undo window leave every list, chart and total at once.
  const deleting = useSyncExternalStore(
    watchHiddenEntries,
    hiddenEntries,
    noHiddenEntries,
  );
  const backtests = useMemo(
    () => savedBacktests.filter(({ id }) => !deleting.has(id)),
    [deleting, savedBacktests],
  );
  const forexBacktests = useMemo(
    () => backtests.filter((backtest) => backtest.instrument === 'GBPUSD'),
    [backtests],
  );
  const [backtestsLoading, setBacktestsLoading] = useState(true);
  const [savedTrades, setSavedTrades] = useState<SavedTrade[]>([]);
  const trades = useMemo(
    () => savedTrades.filter(({ id }) => !deleting.has(id)),
    [deleting, savedTrades],
  );
  const [tradesLoading, setTradesLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [railPreference, setRailPreference] =
    useWorkspacePreference('potato-sidebar');
  const collapsed = railPreference === 'compact';
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [causewayCompletion, setCausewayCompletion] =
    useState<SavedTrade | null>(null);
  const [causewayScreenshot, setCausewayScreenshot] =
    useState<ScreenshotPreview | null>(null);
  const [overviewSource, setOverviewSource] = useWorkspacePreference(
    'potato-overview-source',
  );
  const [sourcePicked, setSourcePicked] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadErrors, setLoadErrors] = useState<{
    trades?: boolean;
    backtests?: boolean;
  }>({});
  const { effects } = useCoastSettings();
  const installChoice = useInstallChoice();
  const financeStatus = useFinanceStatus();
  const financePasscode = useFinancePasscode();
  const install = () => {
    if (installChoice === 'prompt') void installApp();
    else
      toast.add({
        title: 'Tap Share in Safari, then Add to Home Screen',
        type: 'info',
        timeout: 9000,
      });
  };
  const [journalStart, setJournalStart] = useState({
    tab: 'analytics' as JournalTab,
    visit: 0,
  });
  const [backtestTab, setBacktestTab] = useState<BacktestTab>('log');
  const [savedStrategy, saveStrategy] = useWorkspacePreference(
    'potato-backtest-strategy',
  );
  const lastStrategy =
    strategies.find((item) => item.view === savedStrategy)?.view ??
    'backtesting';
  /** When the wheel's facts were last worked out. */
  const [moment, setMoment] = useState(() => Date.now());
  useEffect(() => {
    const back = () => !document.hidden && setMoment(Date.now());
    const arrived = setTimeout(back, 0);
    document.addEventListener('visibilitychange', back);
    return () => {
      clearTimeout(arrived);
      document.removeEventListener('visibilitychange', back);
    };
  }, [view]);
  const changeView = (next: View) => {
    setMenuOpen(false);
    if (next === view) return;
    // Also on the way out: a bookmark or Back may have opened this one.
    if (isBacktests(view)) saveStrategy(view);
    if (isBacktests(next)) {
      saveStrategy(next);
      // Switching strategy keeps the tab; coming from elsewhere starts fresh.
      if (!isBacktests(view))
        setBacktestTab(next === 'backtesting-combined' ? 'analytics' : 'log');
    }
    setJournalStart(({ visit }) => ({ tab: 'analytics', visit }));
    window.history.pushState(null, '', next === 'apps' ? '/' : `#${next}`);
    setView(next);
    coastCue('go');
    window.scrollTo(0, 0);
  };
  /** From the menu, Backtests opens on the strategy used last. */
  const openSection = (id: NavItem['id']) => {
    if (id === 'backtesting' && isBacktests(view)) setMenuOpen(false);
    else changeView(id === 'backtesting' ? lastStrategy : id);
  };
  const openReview = () => {
    changeView('journal');
    setJournalStart(({ visit }) => ({ tab: 'review', visit: visit + 1 }));
  };
  const os = useOs();
  const [homeSettings, setHomeSettings] = useState(false);
  const [bringing, setBringing] = useState(false);
  /** A game chosen in the search box. */
  const [wantedGame, setWantedGame] = useState('');
  useEffect(() => {
    const leave = () => void settleDeletes(true);
    window.addEventListener('pagehide', leave);
    return () => window.removeEventListener('pagehide', leave);
  }, []);
  const saveFile = (
    name: string,
    content: string,
    total: number,
    kind = 'csv',
  ) => {
    const url = URL.createObjectURL(
      new Blob([content], {
        type:
          (kind === 'csv' ? 'text/csv' : 'application/json') + ';charset=utf-8',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name}-${manilaToday()}.${kind}`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return `Backup saved, ${total} ${total === 1 ? 'entry' : 'entries'}`;
  };
  const downloadBackup = async () => {
    if (view === 'apps' || isOsView(view)) {
      const { status, reminders, links, shows, trivia, games } = currentOs();
      if (status !== 'ready') {
        toast.add({
          title: 'Your things are still loading. Try again in a moment.',
          type: 'error',
        });
        return;
      }
      toast.add({
        title: saveFile(
          'potato-os',
          JSON.stringify(
            { potatoOs: 1, reminders, links, shows, trivia, games },
            null,
            2,
          ),
          reminders.length + links.length + shows.length + games.length,
          'json',
        ),
        description: 'Each game’s file downloads from its own details.',
        type: 'success',
      });
      return;
    }
    if (view === 'finance') {
      const { status, debts, bills, entries } = currentFinance();
      if (status !== 'ready') {
        toast.add({
          title: 'Open Potato Finance first, then download the backup.',
          type: 'error',
        });
        return;
      }
      toast.add({
        title: saveFile(
          'potato-finance',
          financeCsv(debts, bills, entries),
          debts.length + bills.length + entries.length,
        ),
        type: 'success',
      });
      return;
    }
    if (backtestsLoading || tradesLoading) {
      toast.add({
        title: 'Your journal is still loading. Try again in a moment.',
        type: 'error',
      });
      return;
    }
    if (loadErrors.backtests || loadErrors.trades) {
      toast.add({
        title: 'The backup needs your whole journal. Press Retry first.',
        type: 'error',
      });
      return;
    }
    toast.add({
      title: saveFile(
        'potato-journal',
        backupCsv(backtests, trades),
        backtests.length + trades.length,
      ),
      description: 'Screenshots stay in your journal and are not in the file.',
      type: 'success',
    });
  };
  const signOut = async () => {
    await settleDeletes();
    await settleFinance();
    await settleOs();
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign('/login');
  };
  const refreshLiveJournal = async () => {
    try {
      setSavedTrades(await fetchTrades());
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
      if (hash === 'finance' || hash === 'workout' || isOsView(hash)) {
        setView(hash);
      } else if (hash === 'workspace-content' || hash.startsWith('causeway-')) {
        setView('overview');
      } else if (hash === 'analytics-overview') {
        // This page became part of Backtests; old bookmarks still work.
        window.history.replaceState(null, '', '#backtesting-combined');
        setView('backtesting-combined');
      } else {
        setView(
          strategies.find((item) => item.view === hash)?.view ??
            nav.find((item) => item.id === hash)?.id ??
            'apps',
        );
      }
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
        if (!canceled) setSavedTrades(data);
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
  const activeSection = sectionOf(view);
  const preview = view === 'workout' ? view : null;
  useEffect(() => loadOs(), []);
  // Read ahead, so Finance opens with its numbers ready.
  useEffect(() => {
    if (!backtestsLoading && !tradesLoading) loadFinance();
  }, [backtestsLoading, tradesLoading]);
  const appName = activeSection
    ? potatoApps.journal.name
    : view === 'finance' || view === 'workout'
      ? potatoApps[view].name
      : isOsView(view)
        ? osViews[view].label
        : '';
  useEffect(() => {
    const page = activeSection?.label ?? appName;
    document.title = page ? page + ' | Potato OS' : 'Potato OS';
  }, [activeSection, appName]);
  const causeway = view === 'overview';
  const finance = useFinance();
  const osSlots = useMemo<WheelSlot[]>(() => {
    const ready = os.status === 'ready';
    const count = (things: number) => (ready ? String(things) : undefined);
    const today = dayOf(new Date(moment));
    const due = dueNow(os.reminders, today).length;
    const played = os.games.reduce((sum, { seconds }) => sum + seconds, 0);
    const quiz = os.trivia.find(({ id }) => id === today)?.score ?? null;
    const streak = streakOf(os.trivia, today);
    const [next] = nextEpisodes(os.shows, moment);
    return [
      [
        {
          id: 'reminders',
          ...osViews.reminders,
          fact: due ? String(due) : undefined,
          note: due ? 'for today' : 'Nothing due today',
        },
      ],
      [
        {
          id: 'links',
          ...osViews.links,
          fact: count(os.links.length),
          note: os.links.length === 1 ? 'website' : 'websites',
        },
      ],
      [
        {
          id: 'arcade',
          ...osViews.arcade,
          fact: played ? playedFor(played) : count(os.games.length),
          note: played ? 'played' : os.games.length === 1 ? 'game' : 'games',
        },
        {
          id: 'trivia',
          ...osViews.trivia,
          fact: quiz === null ? undefined : quiz + ' / 5',
          note:
            streak > 1
              ? streak + ' days in a row'
              : quiz === null
                ? 'Five new questions'
                : 'today',
        },
      ],
      [
        {
          id: 'shows',
          ...osViews.shows,
          fact: next ? untilText(next.at, moment) : undefined,
          note: next ? 'until ' + next.show.name : 'Keep your place',
        },
      ],
    ];
  }, [os, moment]);
  /** Each app keeps its place on the wheel, so the hand can learn it. */
  const wheel = useMemo<WheelSlot[]>(() => {
    const month = monthOf(manilaToday());
    const money =
      finance.status === 'ready' &&
      (finance.debts.length || finance.bills.length || finance.entries.length)
        ? monthSummary(month, finance.debts, finance.bills, finance.entries)
        : null;
    const total = forexBacktests.reduce((sum, { resultR }) => sum + resultR, 0);
    const closed = trades.filter(({ outcome }) => outcome !== null).length;
    return [
      [{ id: 'apps', label: 'Home', icon: 'Home', note: 'Your day' }],
      [
        {
          id: 'overview',
          label: 'Overview',
          icon: 'Overview',
          note: 'How it is going',
        },
        {
          id: 'journal',
          label: 'Journal',
          icon: 'Journal',
          fact: tradesLoading ? undefined : String(closed),
          note: closed === 1 ? 'live trade closed' : 'live trades closed',
        },
        {
          id: 'backtesting',
          label: 'Backtests',
          icon: 'Combined backtest',
          fact: backtestsLoading ? undefined : signedResult(total),
          note: `${forexBacktests.length} saved`,
        },
      ],
      [
        {
          id: 'finance',
          label: 'Finance',
          icon: 'Finance',
          fact: money ? peso(money.extra) : undefined,
          note: money
            ? (money.extra < 0 ? 'short in ' : 'left in ') +
              monthName(month, false)
            : 'Debts, bills, and what’s left',
        },
      ],
      ...osSlots,
      [{ id: 'workout', label: 'Workout', icon: 'Workout', note: 'A preview' }],
    ];
  }, [
    finance,
    forexBacktests,
    trades,
    tradesLoading,
    backtestsLoading,
    osSlots,
  ]);
  // A remembered "Live trading" would open on an empty bridge until there is a
  // live trade, so it only counts once there is one or it is picked this visit.
  const remembered =
    overviewSource === 'live' && !sourcePicked && !trades.length
      ? null
      : overviewSource;
  const source =
    remembered === 'live' || remembered === 'backtests'
      ? remembered
      : !tradesLoading &&
          !trades.some(({ outcome }) => outcome !== null) &&
          forexBacktests.length
        ? 'backtests'
        : 'live';
  const liveRecords = useMemo(() => trades.map(causewayTrade), [trades]);
  const reviewTrades = useMemo<ReviewTrade[]>(
    () =>
      completedTradesInOrder(trades).map((trade) => ({
        date: trade.tradeDate,
        timeframe: trade.timeframe,
        r: trade.resultR,
        outcome: trade.outcome!,
        notes: trade.notes,
        followedPlan: trade.followedPlan,
      })),
    [trades],
  );
  const reviewTests = useMemo<ReviewTest[]>(
    () =>
      forexBacktests.toSorted(compareBacktestEntries).flatMap((entry) =>
        entry.timeframe === 'ES1!'
          ? []
          : [
              {
                date: entry.backtestDate,
                loggedOn: londonDay(entry.createdAt),
                timeframe: entry.timeframe,
                r: entry.resultR,
                hasImage: Boolean(entry.imageUrl),
              },
            ],
      ),
    [forexBacktests],
  );
  const journalReady =
    !tradesLoading &&
    !backtestsLoading &&
    !loadErrors.trades &&
    !loadErrors.backtests;
  const reviewNotice = (onOpen: () => void) =>
    journalReady && (
      <ReviewNotice
        trades={reviewTrades}
        tests={reviewTests}
        today={londonToday()}
        onOpen={onOpen}
      />
    );
  const backtestRecords = useMemo(
    () =>
      forexBacktests.flatMap((entry) =>
        entry.timeframe === 'ES1!'
          ? []
          : [causewayBacktest(entry, entry.timeframe)],
      ),
    [forexBacktests],
  );
  const landmarks = useMemo(
    () => landmarksReached(liveRecords, backtestRecords),
    [liveRecords, backtestRecords],
  );
  return (
    <main className="workspace-shell potato-shell min-h-screen bg-background text-foreground">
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
      <header className="workspace-topbar potato-topbar">
        {activeSection && (
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-lg"
                  className="lg:hidden"
                  aria-label="Open navigation"
                />
              }
            >
              <Menu aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px] bg-popover">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <Logo /> Potato Journal
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Choose a journal section.
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-1 px-3">
                <WorkspaceNav
                  section={activeSection.id}
                  onSection={openSection}
                />
                <Button
                  variant="outline"
                  className="mt-5 h-10 w-full justify-start"
                  onClick={() => changeView('apps')}
                >
                  <House aria-hidden="true" /> Home
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        )}
        <button
          type="button"
          className="potato-brand-button"
          onClick={() => changeView('apps')}
          aria-label="Potato OS home"
        >
          <PotatoBrand />
        </button>
        {appName && (
          <nav className="potato-breadcrumb" aria-label="Breadcrumb">
            <button
              type="button"
              className="potato-crumb-button"
              onClick={() => changeView('apps')}
            >
              <House size={15} aria-hidden="true" /> Home
            </button>
            <span aria-hidden="true">/</span>
            {activeSection ? (
              <>
                <button type="button" onClick={() => changeView('overview')}>
                  Potato Journal
                </button>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{activeSection.label}</span>
              </>
            ) : (
              <span aria-current="page">{appName}</span>
            )}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-1">
          <AppWheel
            slots={wheel}
            current={isBacktests(view) ? 'backtesting' : view}
            onPick={(id) =>
              id === 'apps' ||
              id === 'finance' ||
              id === 'workout' ||
              isOsView(id)
                ? changeView(id)
                : openSection(id as NavItem['id'])
            }
          />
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
          <CoastSound />
          <CoastEffectsMenu />
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Account menu"
                  className="ml-1"
                />
              }
            >
              <span className="grid size-6 place-items-center rounded-full bg-accent text-[10px] font-semibold">
                {userEmail.slice(0, 2).toUpperCase()}
              </span>
              <span className="hidden max-w-32 truncate text-[11px] text-muted-foreground xl:block">
                {userEmail}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="max-w-52 truncate">
                  {userEmail}
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={() => void downloadBackup()}>
                  <Download /> Download backup
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    changeView('apps');
                    setHomeSettings(true);
                  }}
                >
                  <House /> Home settings
                </DropdownMenuItem>
                {installChoice !== 'none' && (
                  <DropdownMenuItem onClick={install}>
                    <Smartphone /> Install app
                  </DropdownMenuItem>
                )}
                {view === 'finance' && financeStatus === 'ready' && (
                  <DropdownMenuItem onClick={() => changePasscode(true)}>
                    <LockKeyhole />
                    {financePasscode === 'new'
                      ? 'Add a passcode'
                      : 'Change passcode'}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={signOut}>
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {activeSection && view !== 'journal' && (
          <Button
            size="sm"
            className="potato-log-button"
            onClick={() => setLogOpen(true)}
            aria-label="Log trade"
          >
            <CoastIcon
              name="Log trade"
              fallback={<Plus aria-hidden="true" />}
            />{' '}
            <span>Log trade</span>
          </Button>
        )}
      </header>
      <div
        className="potato-workspace-layout"
        style={
          {
            '--rail-size': activeSection ? (collapsed ? '72px' : '224px') : 0,
          } as React.CSSProperties
        }
      >
        {activeSection && (
          <DesktopSidebar
            section={activeSection.id}
            onSection={openSection}
            collapsed={collapsed}
            onToggle={() =>
              setRailPreference(collapsed ? 'expanded' : 'compact')
            }
          />
        )}
        <div
          id="workspace-content"
          tabIndex={-1}
          data-view={view}
          className="potato-workspace-content min-w-0 flex-1"
        >
          {activeSection && (loadErrors.trades || loadErrors.backtests) && (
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
          {(activeSection || view === 'finance' || isOsView(view)) && (
            <CoastDeep />
          )}
          {activeSection && <LondonWatch />}
          <div key={activeSection?.id ?? view} className="potato-page min-w-0">
            {view === 'apps' && (
              <Home
                lights={journalReady ? trades.length + backtests.length : null}
                landmarks={landmarks}
                bills={finance.bills}
                entries={finance.entries}
                open={(place: HomePlace) => changeView(place)}
                bring={() => {
                  setHomeSettings(false);
                  setBringing(true);
                }}
                settings={homeSettings}
                setSettings={setHomeSettings}
              />
            )}
            {view === 'reminders' && (
              <Reminders openShows={() => changeView('shows')} />
            )}
            {view === 'links' && <Links />}
            {view === 'shows' && <Shows />}
            {view === 'trivia' && (
              <Trivia openArcade={() => changeView('arcade')} />
            )}
            {view === 'arcade' && (
              <Arcade
                openTrivia={() => changeView('trivia')}
                wanted={wantedGame}
                opened={() => setWantedGame('')}
              />
            )}
            {view === 'finance' && <Finance />}
            {preview && (
              <AppPreview app={preview} onBack={() => changeView('apps')} />
            )}
            {causeway && (
              <CausewayDashboard
                userEmail={userEmail}
                coast
                trades={liveRecords}
                backtests={backtestRecords}
                source={source}
                setSource={(next) => {
                  setSourcePicked(true);
                  setOverviewSource(next);
                }}
                today={londonToday()}
                loading={source === 'live' ? tradesLoading : backtestsLoading}
                failed={Boolean(
                  source === 'live' ? loadErrors.trades : loadErrors.backtests,
                )}
                initialBalance={initialBalance}
                openBacktests={() => changeView('backtesting-combined')}
                openJournal={() => changeView('journal')}
                openTrade={() => setLogOpen(true)}
                completeTrade={(id) =>
                  setCausewayCompletion(
                    trades.find((trade) => trade.id === id) ?? null,
                  )
                }
                showScreenshot={setCausewayScreenshot}
                saved={refreshLiveJournal}
                ready={journalReady}
                notice={reviewNotice(openReview)}
                message={
                  journalReady && (
                    <MessageBottle
                      closed={reviewTrades}
                      openDates={trades
                        .filter(({ outcome }) => outcome === null)
                        .map(({ tradeDate }) => tradeDate)}
                      savedDates={reviewTests.map(({ loggedOn }) => loggedOn)}
                    />
                  )
                }
              />
            )}
            {isBacktests(view) && (
              <Backtests
                view={view}
                onView={changeView}
                tab={backtestTab}
                onTab={setBacktestTab}
                backtests={forexBacktests}
                setBacktests={setBacktests}
                loading={backtestsLoading}
              />
            )}
            {view === 'journal' && (
              <Journal
                key={journalStart.visit}
                start={journalStart.tab}
                notice={reviewNotice}
                review={
                  tradesLoading || backtestsLoading ? (
                    <WorkspaceLoading kind="chart" />
                  ) : (
                    <JournalReview
                      trades={reviewTrades}
                      tests={reviewTests}
                      today={londonToday()}
                    />
                  )
                }
                trades={trades}
                tests={reviewTests}
                // Without trades the first page waits for the backtests too, so
                // empty figures never flash up before it.
                loading={tradesLoading || (!trades.length && backtestsLoading)}
                ready={journalReady}
                onChanged={refreshLiveJournal}
                onDeleted={(id) =>
                  setSavedTrades((current) =>
                    current.filter((trade) => trade.id !== id),
                  )
                }
              />
            )}
          </div>
        </div>
      </div>
      <Dialog open={commandsOpen} onOpenChange={setCommandsOpen}>
        <DialogContent className="overflow-hidden p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Search workspace</DialogTitle>
            <DialogDescription>
              Find a page, a link, a reminder or an action.
            </DialogDescription>
          </DialogHeader>
          <Command>
            <CommandInput placeholder="Find anything…" />
            <CommandList>
              <CommandEmpty>Nothing with that name.</CommandEmpty>
              <CommandGroup heading="Apps">
                <CommandItem
                  onSelect={() => {
                    setCommandsOpen(false);
                    changeView('apps');
                  }}
                >
                  <House /> Home
                </CommandItem>
                {(['finance', 'workout'] as const).map((app) => {
                  const { icon: Icon, name } = potatoApps[app];
                  return (
                    <CommandItem
                      key={app}
                      onSelect={() => {
                        setCommandsOpen(false);
                        changeView(app);
                      }}
                    >
                      <Icon /> {name}
                    </CommandItem>
                  );
                })}
                {(Object.keys(osViews) as OsView[]).map((app) => {
                  const Icon = osLucide[app];
                  return (
                    <CommandItem
                      key={app}
                      onSelect={() => {
                        setCommandsOpen(false);
                        changeView(app);
                      }}
                    >
                      <Icon /> {osViews[app].label}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
              <CommandGroup heading="Journal">
                {nav.map(({ id, label, icon: Icon }) => (
                  <CommandItem
                    key={id}
                    onSelect={() => {
                      setCommandsOpen(false);
                      openSection(id);
                    }}
                  >
                    <Icon /> {label}
                  </CommandItem>
                ))}
                {strategies.map(({ view: strategy, command }) => (
                  <CommandItem
                    key={strategy}
                    onSelect={() => {
                      setCommandsOpen(false);
                      changeView(strategy);
                    }}
                  >
                    <FlaskConical /> {command}
                  </CommandItem>
                ))}
              </CommandGroup>
              {os.links.length > 0 && (
                <CommandGroup heading="Your websites">
                  {os.links
                    .filter(({ id }) => !deleting.has(id))
                    .map((link) => (
                      <CommandItem
                        key={link.id}
                        value={`${link.title} ${siteHost(link.url)} ${link.id}`}
                        onSelect={() => {
                          setCommandsOpen(false);
                          window.open(
                            link.url,
                            '_blank',
                            'noopener,noreferrer',
                          );
                        }}
                      >
                        <Link2 /> {link.title}
                      </CommandItem>
                    ))}
                </CommandGroup>
              )}
              {os.games.length > 0 && (
                <CommandGroup heading="Your games">
                  {os.games
                    .filter(({ id }) => !deleting.has(id))
                    .map((game) => (
                      <CommandItem
                        key={game.id}
                        value={`Play ${game.title} ${game.id}`}
                        onSelect={() => {
                          setCommandsOpen(false);
                          changeView('arcade');
                          setWantedGame(game.id);
                        }}
                      >
                        <Gamepad2 /> {game.title}
                      </CommandItem>
                    ))}
                </CommandGroup>
              )}
              {os.reminders.some(({ done }) => !done) && (
                <CommandGroup heading="Your reminders">
                  {os.reminders
                    .filter(({ id, done }) => !done && !deleting.has(id))
                    .map((item) => (
                      <CommandItem
                        key={item.id}
                        value={`${item.title} ${item.id}`}
                        onSelect={() => {
                          setCommandsOpen(false);
                          changeView('reminders');
                        }}
                      >
                        <BellRing /> {item.title}
                      </CommandItem>
                    ))}
                </CommandGroup>
              )}
              <CommandGroup heading="Actions">
                <CommandItem
                  onSelect={() => {
                    setCommandsOpen(false);
                    openReview();
                  }}
                >
                  <Activity /> Weekly review
                </CommandItem>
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
                    setCommandsOpen(false);
                    void downloadBackup();
                  }}
                >
                  <Download /> Download backup
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setCommandsOpen(false);
                    saveCoastSetting(
                      effectsPreference,
                      effects === 'calm' ? 'full' : 'calm',
                    );
                  }}
                >
                  <Waves />{' '}
                  {effects === 'calm' ? 'Turn on full effects' : 'Calm effects'}
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
      {logOpen && (
        <CausewayTradeForm
          close={() => setLogOpen(false)}
          saved={refreshLiveJournal}
        />
      )}
      {causewayCompletion && (
        <CompleteTradeDialog
          key={causewayCompletion.id}
          trade={causewayCompletion}
          onOpenChange={(open) => {
            if (!open) setCausewayCompletion(null);
          }}
          onSaved={refreshLiveJournal}
        />
      )}
      <ScreenshotDialog
        preview={causewayScreenshot}
        onClose={() => setCausewayScreenshot(null)}
        unoptimized
      />
      <ReminderAlerts open={() => changeView('reminders')} />
      <ShowSchedules />
      {bringing && <BringOver close={() => setBringing(false)} />}
      <CoastEffects />
      <CoastMilestones
        name="backtesting"
        total={backtestRecords.reduce((sum, { r }) => sum + r, 0)}
        ready={!backtestsLoading && !loadErrors.backtests}
      />
      <CoastMilestones
        name="live trading"
        total={liveRecords.reduce(
          (sum, { r, outcome }) => sum + (outcome === null ? 0 : r),
          0,
        )}
        ready={!tradesLoading && !loadErrors.trades}
      />
      <Toaster />
    </main>
  );
}

function Logo() {
  return (
    <span className="workspace-brand-mark relative block size-9 shrink-0 overflow-hidden rounded-md">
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
  section,
  onSection,
  compact = false,
}: {
  section: NavItem['id'];
  onSection: (section: NavItem['id']) => void;
  compact?: boolean;
}) {
  return (
    <nav
      aria-label="Workspace"
      className="space-y-1"
      data-workspace-nav={compact ? 'compact' : 'expanded'}
    >
      {nav.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-current={section === item.id ? 'page' : undefined}
          aria-label={compact ? item.label : undefined}
          title={compact ? item.label : undefined}
          onClick={() => onSection(item.id)}
          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground aria-[current=page]:bg-primary/12 aria-[current=page]:font-semibold aria-[current=page]:text-primary"
        >
          <CoastIcon
            name={item.coastIcon}
            fallback={
              <item.icon className="workspace-nav-icon size-4 shrink-0" />
            }
          />
          {!compact && item.label}
        </button>
      ))}
    </nav>
  );
}

function DesktopSidebar({
  section,
  onSection,
  collapsed,
  onToggle,
}: {
  section: NavItem['id'];
  onSection: (section: NavItem['id']) => void;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <aside
      className="potato-rail hidden shrink-0 flex-col p-3 transition-[width] duration-150 lg:flex motion-reduce:transition-none"
      style={{ width: collapsed ? 72 : 224 }}
    >
      <CoastTide />
      <div className="flex h-12 items-center gap-2.5 px-1">
        <Logo />
        {!collapsed && (
          <div>
            <p className="text-sm font-semibold">Potato Journal</p>
          </div>
        )}
      </div>
      <div className="mt-7">
        <WorkspaceNav
          section={section}
          onSection={onSection}
          compact={collapsed}
        />
      </div>
      <div className="mt-auto space-y-2">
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

function causewayTrade(trade: SavedTrade): CausewayRecord {
  return {
    id: trade.id,
    date: trade.tradeDate,
    time: trade.tradeTime,
    timeframe: trade.timeframe,
    setup: trade.setup ?? null,
    direction: trade.direction,
    lots: trade.lotSize,
    stopPips: trade.stopPips,
    usd: trade.pnlUsd,
    pips: trade.resultPips,
    r: trade.resultR,
    outcome: trade.outcome,
    notes: trade.notes,
    images: liveTradeSnapshot(trade).images,
  };
}

function causewayBacktest(
  entry: SavedBacktest,
  timeframe: '5m' | '15m',
): CausewayRecord {
  return {
    id: entry.id,
    date: entry.backtestDate,
    time: '',
    timeframe,
    setup: journalSetup(entry.variables?.journalSetup),
    r: entry.resultR,
    outcome:
      entry.resultR > 0 ? 'Win' : entry.resultR < 0 ? 'Loss' : 'Breakeven',
    images: backtestSnapshot(entry).images,
  };
}

function liveTradeSnapshot(trade: SavedTrade): OverviewEntry {
  const images = [];
  if (trade.imageUrl)
    images.push({ url: trade.imageUrl, label: 'Entry screenshot' });
  if (trade.postImageUrl)
    images.push({ url: trade.postImageUrl, label: 'Post-trade screenshot' });
  return {
    id: trade.id,
    date: trade.tradeDate,
    resultR: trade.resultR,
    won: trade.outcome === 'Win',
    timeframe: trade.timeframe,
    images,
  };
}

function backtestSnapshot(entry: SavedBacktest): OverviewEntry {
  return {
    id: entry.id,
    date: entry.backtestDate,
    resultR: entry.resultR,
    won: entry.resultR > 0,
    timeframe: entry.timeframe,
    images: entry.imageUrl
      ? [{ url: entry.imageUrl, label: 'Chart screenshot' }]
      : [],
  };
}

function resultTone(value?: number) {
  if (value === undefined || value === 0) return '';
  return value > 0 ? 'text-profit' : 'text-destructive';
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

function compareBacktestEntries(a: SavedBacktest, b: SavedBacktest) {
  return (
    a.backtestDate.localeCompare(b.backtestDate) ||
    Date.parse(a.createdAt) - Date.parse(b.createdAt)
  );
}

function signedResult(value: number, digits = 1) {
  return `${value > 0 ? '+' : ''}${value.toFixed(digits)}R`;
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
                    className={`mt-1 text-[11px] ${growth >= 0 ? 'text-profit' : 'text-red-500'}`}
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

/** Everything about backtests: pick a strategy, then a tab. */
function Backtests({
  view,
  onView,
  tab,
  onTab,
  backtests,
  setBacktests,
  loading,
}: {
  view: View;
  onView: (view: JournalView) => void;
  tab: BacktestTab;
  onTab: (tab: BacktestTab) => void;
  backtests: SavedBacktest[];
  setBacktests: React.Dispatch<React.SetStateAction<SavedBacktest[]>>;
  loading: boolean;
}) {
  const timeframe =
    view === 'backtesting' ? '5m' : view === 'backtesting-15m' ? '15m' : null;
  const own = timeframe
    ? backtests.filter((backtest) => backtest.timeframe === timeframe)
    : backtests;
  // Logging and history belong to one strategy, so Both has neither.
  const shown =
    timeframe || tab === 'calendar' || tab === 'analytics' ? tab : 'analytics';
  return (
    <>
      <PageHeading
        title="Backtests"
        coastScene={
          timeframe === '5m'
            ? 'five'
            : timeframe === '15m'
              ? 'fifteen'
              : 'combined'
        }
        description={
          timeframe
            ? `GBPUSD ${timeframe} · +${backtestReward(timeframe)}R win / -1R loss`
            : 'GBPUSD 5m and 15m together'
        }
        action={
          <fieldset className="strategy-switch">
            <legend className="sr-only">Strategy</legend>
            {strategies.map((item) => (
              <button
                key={item.view}
                type="button"
                aria-pressed={view === item.view}
                onClick={() => onView(item.view)}
              >
                <CoastIcon name={item.icon} />
                {item.label}
              </button>
            ))}
          </fieldset>
        }
      />
      <BacktestTabs
        value={shown}
        historyCount={own.length}
        timeframe={timeframe}
        onChange={onTab}
      />
      {timeframe ? (
        <Backtesting
          key={timeframe}
          backtests={own}
          setBacktests={setBacktests}
          loading={loading}
          timeframe={timeframe}
          tab={shown}
          onTab={onTab}
        />
      ) : (
        <CombinedBacktesting
          backtests={own}
          loading={loading}
          tab={shown === 'calendar' ? 'calendar' : 'analytics'}
          onTab={onTab}
        />
      )}
    </>
  );
}

function Backtesting({
  backtests,
  setBacktests,
  loading,
  timeframe,
  tab: backtestTab,
  onTab: setBacktestTab,
}: {
  tab: BacktestTab;
  onTab: (tab: BacktestTab) => void;
  backtests: SavedBacktest[];
  setBacktests: React.Dispatch<React.SetStateAction<SavedBacktest[]>>;
  loading: boolean;
  timeframe: Exclude<BacktestTimeframe, 'ES1!'>;
}) {
  const instrument = 'GBPUSD';
  const marketLabel = `${instrument} ${timeframe}`;
  const reward = backtestReward(timeframe);
  const [backtestRange, setBacktestRange] = useState<DateRange>(allDates);
  const [historyOutcome, setHistoryOutcome] = useState('all');
  const [resultRInput, setResultRInput] = useState<'-1' | '2' | '3'>(
    reward === 2 ? '2' : '3',
  );
  const [backtestDate, setBacktestDate] = useState(manilaToday);
  const [pickedMonth, setCalendarMonth] = useState<string | null>(null);
  const calendarMonth =
    pickedMonth ??
    latestMonth(
      backtests.map((item) => item.backtestDate),
      manilaToday(),
    );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [setup, setSetup] = useState('');
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SavedBacktest | null>(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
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
    const origin = coastSubmitOrigin(e.nativeEvent);
    setSaveError('');
    setSaveState('saving');
    try {
      await settleDeletes();
      const formData = new FormData();
      formData.set(
        'variables',
        JSON.stringify(coastSelected() ? {} : { journalSetup: setup || null }),
      );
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
      if (!response.ok) {
        const body: { error?: string } =
          response.status === 400
            ? await response.json().catch(() => ({}))
            : {};
        throw new Error(
          body.error ?? 'Could not save this backtest. Please try again.',
        );
      }
      const id = await coastMutationId(response);
      const nextDate = editingId
        ? manilaToday()
        : nextCalendarDate(backtestDate);
      try {
        setBacktests(await fetchBacktests());
      } catch {
        toast.add({
          title: 'Backtest saved',
          description:
            'The journal could not refresh the history. Try again to see the saved entry.',
          actionProps: {
            children: 'Retry',
            onClick: () => {
              void fetchBacktests()
                .then(setBacktests)
                .catch(() => {
                  coastFeedback(
                    'error',
                    'Could not refresh the backtest history. Try again.',
                  );
                });
            },
          },
        });
      }
      setCalendarMonth(nextDate.slice(0, 7));
      resetEditor(nextDate);
      setSaveState('saved');
      if (editingId && coastSelected()) setBacktestTab('history');
      const label = signedResult(Number(resultRInput), 0);
      coastFeedback(
        editingId ? 'save' : resultRInput === '-1' ? 'loss' : 'win',
        editingId ? 'Backtest updated' : 'Backtest saved · ' + label,
        { origin, label: editingId ? undefined : label, rowId: id },
      );
    } catch (error) {
      const message =
        error instanceof Error && error.name !== 'TypeError'
          ? error.message
          : 'Could not reach the journal. Check the connection and try again.';
      setSaveError(message);
      setSaveState('error');
      coastFeedback('error', message);
    }
  };

  const resetEditor = (nextDate = manilaToday()) => {
    setResultRInput(reward === 2 ? '2' : '3');
    setBacktestDate(nextDate);
    setImageFile(null);
    setPreviewUrl(null);
    setEditingId(null);
    setSetup('');
    setRemoveExistingImage(false);
  };
  const editBacktest = (item: SavedBacktest) => {
    setResultRInput(item.resultR > 0 ? (reward === 2 ? '2' : '3') : '-1');
    setBacktestDate(item.backtestDate);
    setImageFile(null);
    setPreviewUrl(item.imageUrl);
    setEditingId(item.id);
    setSetup(item.variables?.journalSetup ?? '');
    setRemoveExistingImage(false);
    setSaveState('idle');
    setBacktestTab('log');
    requestAnimationFrame(() => {
      document.getElementById('backtest-form')?.scrollIntoView({
        behavior: coastStill() ? 'instant' : 'smooth',
        block: 'start',
      });
    });
  };
  const deleteBacktest = async (origin: ReturnType<typeof coastOrigin>) => {
    const target = deleteTarget;
    if (!target) return;
    setDeleteTarget(null);
    if (editingId === target.id) resetEditor();
    await coastRowExit(target.id);
    coastDelete(
      'Backtest deleted',
      'Backtest restored',
      {
        ids: [target.id],
        url: `/api/backtests/${target.id}`,
        done: () =>
          setBacktests((current) =>
            current.filter((item) => item.id !== target.id),
          ),
      },
      origin,
    );
  };
  const deleteAllBacktests = async (origin: ReturnType<typeof coastOrigin>) => {
    if (deletingAll) return;
    setDeletingAll(true);
    // Anything still waiting goes first, so nothing is deleted twice.
    await settleDeletes();
    const ids = backtests.map((item) => item.id);
    setDeletingAll(false);
    setDeleteAllOpen(false);
    resetEditor();
    coastDelete(
      `All ${timeframe} backtests deleted`,
      `${ids.length} backtests restored`,
      {
        ids,
        url: `/api/backtests?timeframe=${timeframe}`,
        done: () =>
          setBacktests((current) =>
            current.filter((item) => item.timeframe !== timeframe),
          ),
      },
      origin,
      15_000,
    );
  };

  const analyticsYears = availableYears(
    backtests.map((item) => item.backtestDate),
  );
  const filteredBacktests = backtests.filter((item) =>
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

  return (
    <>
      {(backtestTab === 'analytics' || backtestTab === 'history') && (
        <WorkspaceFilters
          years={analyticsYears}
          range={backtestRange}
          onRangeChange={setBacktestRange}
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
        <div className="workspace-performance space-y-5">
          <PerformanceSummary
            stats={filteredBacktests.length ? backtestPerformance : null}
            winRate={backtestWinRate}
            formatR={signedResult}
          />
          <BacktestEquityCurve
            backtests={chronologicalBacktests}
            emptyMessage={
              backtestRange.from || backtestRange.to
                ? 'No backtests in this date range.'
                : 'Save a backtest to start your equity curve.'
            }
          />
          <OutcomeAnalytics
            title="Backtest outcomes"
            wins={winCount}
            losses={lossCount}
            rows={[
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
                label: 'Recovery factor',
                value: formatRatio(backtestPerformance.recoveryFactor),
              },
              { label: 'Best weekday', value: bestBacktestDay },
            ]}
          />
          {filteredBacktests.length > 0 && (
            <>
              <BacktestMonthlyHeatmap
                backtests={filteredBacktests}
                onMonthSelect={(month) => {
                  setCalendarMonth(month);
                  setBacktestTab('calendar');
                  window.scrollTo(0, 0);
                }}
              />
              <BacktestWeekdayAnalytics
                backtests={filteredBacktests}
                reward={reward}
              />
            </>
          )}
        </div>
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
            <div className="border-b border-border pb-4">
              <div>
                <p className="mt-1 text-lg font-semibold tracking-tight">
                  {instrument} · {timeframe}
                </p>
              </div>
            </div>
            <div className="border-t border-border pt-5">
              <div className="coast-legacy-setup">
                <Field label="Setup (optional)">
                  <select
                    aria-label="Setup (optional)"
                    className="workspace-select"
                    value={setup}
                    onChange={(event) => setSetup(event.target.value)}
                  >
                    <option value="">Untagged</option>
                    {journalSetups.map((label) => (
                      <option key={label}>{label}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Backtest date">
                <Input
                  aria-label="Backtest date"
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
                  if (file) coastCue('tap');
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
                    coastCue('tap');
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
              <p className="text-center text-xs font-medium text-profit">
                {instrument} backtest saved successfully.
              </p>
            )}
            {saveState === 'error' && (
              <p className="text-center text-xs font-medium text-destructive">
                {saveError || 'Could not save this backtest. Please try again.'}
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
            <div className="mt-5 max-h-[40rem] overflow-auto rounded-xl border border-border">
              <table className="history-table w-full text-sm">
                <caption className="sr-only">
                  {timeframe} backtest history
                </caption>
                <thead className="sticky top-0 z-20">
                  <tr>
                    <th scope="col" className="history-date">
                      Date
                    </th>
                    <th scope="col" className="history-result">
                      Result
                    </th>
                    <th scope="col">Chart</th>
                    <th scope="col" className="text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {historyEntries.map((item, index) => {
                    const month = item.backtestDate.slice(0, 7);
                    return (
                      <Fragment key={item.id}>
                        {month !==
                          historyEntries[index - 1]?.backtestDate.slice(
                            0,
                            7,
                          ) && <HistoryMonth month={month} columns={4} />}
                        <tr
                          data-strategy={item.timeframe}
                          className="history-entry"
                          data-coast-row={item.id}
                        >
                          <th scope="row" className="history-date">
                            {formatBacktestDate(item.backtestDate)}
                          </th>
                          <td
                            className={`history-result font-mono font-semibold tabular-nums ${resultTone(item.resultR)}`}
                          >
                            {signedResult(item.resultR)}
                          </td>
                          <td>
                            {item.imageUrl ? (
                              <HistoryThumbnail
                                url={item.imageUrl}
                                label={`${instrument} backtest chart from ${formatBacktestDate(item.backtestDate)}`}
                                onOpen={setHistoryImagePreview}
                              />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td>
                            <div className="flex justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => editBacktest(item)}
                              >
                                <Pencil /> Edit
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive"
                                aria-label={`Delete backtest from ${formatBacktestDate(item.backtestDate)}`}
                                onClick={() => {
                                  setDeleteTarget(item);
                                }}
                              >
                                <Trash2 />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      <ScreenshotDialog
        preview={historyImagePreview}
        onClose={() => setHistoryImagePreview(null)}
      />
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this backtest?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the {instrument} entry and its chart image. You can
              undo it for a few seconds.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                void deleteBacktest(
                  coastRowOrigin(deleteTarget?.id) ??
                    coastOrigin(event.currentTarget),
                );
              }}
            >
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
              This removes all {backtests.length} saved backtests and their
              chart screenshots, including entries outside the selected year.
              You can undo it for 15 seconds.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingAll}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletingAll}
              onClick={(event) => {
                event.preventDefault();
                void deleteAllBacktests(coastOrigin(event.currentTarget));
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
function CombinedBacktesting({
  backtests,
  loading,
  tab,
  onTab,
}: {
  backtests: SavedBacktest[];
  loading: boolean;
  tab: 'calendar' | 'analytics';
  onTab: (tab: BacktestTab) => void;
}) {
  const [range, setRange] = useState<DateRange>(allDates);
  const [pickedMonth, setCalendarMonth] = useState<string | null>(null);
  const calendarMonth =
    pickedMonth ??
    latestMonth(
      backtests.map((item) => item.backtestDate),
      manilaToday(),
    );
  const years = availableYears(backtests.map((item) => item.backtestDate));
  const filteredBacktests = backtests.filter((item) =>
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
  return (
    <>
      {tab === 'analytics' && (
        <WorkspaceFilters
          years={years}
          range={range}
          onRangeChange={setRange}
        />
      )}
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
        <div className="workspace-performance space-y-5">
          <PerformanceSummary
            stats={filteredBacktests.length ? stats : null}
            winRate={winRate}
            formatR={signedResult}
          />
          <BacktestEquityCurve
            backtests={chronologicalBacktests}
            title="Combined equity curve"
            emptyMessage={
              range.from || range.to
                ? 'No backtests in this date range.'
                : 'Save a 5m or 15m backtest to start the combined curve.'
            }
          />
          <OutcomeAnalytics
            title="Combined backtest outcomes"
            wins={wins}
            losses={losses}
            rows={[
              {
                label: 'Profit factor',
                value: formatRatio(stats.profitFactor),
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
          {filteredBacktests.length > 0 && (
            <>
              <BacktestMonthlyHeatmap
                backtests={filteredBacktests}
                onMonthSelect={(month) => {
                  setCalendarMonth(month);
                  onTab('calendar');
                  window.scrollTo(0, 0);
                }}
              />
              <StrategyComparison entries={chronologicalBacktests} />
            </>
          )}
        </div>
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
                {comparisonLines.map(
                  ({ key }) =>
                    visible[key] &&
                    points.length > 1 && (
                      <ReferenceDot
                        key={key + '-vehicle'}
                        x={points[points.length - 1].entry}
                        y={points[points.length - 1][key]}
                        ifOverflow="visible"
                        shape={({ cx, cy }: { cx?: number; cy?: number }) => (
                          <CoastLineVehicle series={key} x={cx} y={cy} />
                        )}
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

function BacktestTabs({
  value,
  historyCount,
  timeframe,
  onChange,
}: {
  value: BacktestTab;
  historyCount: number;
  /** Null for both strategies together. */
  timeframe: '5m' | '15m' | null;
  onChange: (tab: BacktestTab) => void;
}) {
  const tabs = [
    { value: 'log', label: 'Log Backtest', icon: FlaskConical },
    { value: 'calendar', label: 'Calendar', icon: CalendarDays },
    { value: 'analytics', label: 'Analytics', icon: BarChart3 },
    { value: 'history', label: 'History', icon: BookOpenCheck },
  ] as const;

  return (
    <SectionSwitcher
      label="Backtesting sections"
      timeframe={timeframe ?? undefined}
      items={tabs
        .filter(
          ({ value: id }) =>
            timeframe || id === 'calendar' || id === 'analytics',
        )
        .map((tab) => ({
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
        <div className="coast-weekday-grid mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {weekdays.map((day) => {
            const positive = day.netR > 0;
            const negative = day.netR < 0;
            return (
              <article
                key={day.key}
                className={`rounded-2xl border p-4 ${positive ? 'border-profit/25 bg-profit/[.045]' : negative ? 'border-destructive/25 bg-destructive/[.035]' : 'border-border bg-muted/20'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">{day.label}</h3>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {day.entries} entries · {confidenceLabel(day.entries)}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-semibold tabular-nums ${positive ? 'text-profit' : negative ? 'text-destructive' : ''}`}
                  >
                    {day.netR > 0 ? '+' : ''}
                    {day.netR.toFixed(1)}R
                  </span>
                </div>
                <CoastSurfboard
                  rate={day.winRate}
                  breakeven={requiredWinRate}
                />
                <div className="coast-weekday-rate mt-4">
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
                      className={`h-full rounded-full transition-all duration-500 ${day.winRate !== null && day.winRate >= requiredWinRate ? 'bg-profit' : 'bg-destructive'}`}
                      style={{ width: `${day.winRate ?? 0}%` }}
                    />
                  </div>
                </div>
                <div className="coast-weekday-dunes mt-4 grid grid-cols-2 gap-2">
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
          <CoastCrab />
        </div>
        <p className="overview-strip-touch">Swipe for the other days.</p>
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
                    className={`px-3 py-3 font-semibold tabular-nums ${day.netR > 0 ? 'text-profit' : day.netR < 0 ? 'text-destructive' : ''}`}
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
              <span
                className="size-2.5 rounded-sm bg-rose-500/60"
                data-heat-key="loss"
              />{' '}
              Loss
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm bg-muted"
                data-heat-key="empty"
              />{' '}
              No trades
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm bg-profit/60"
                data-heat-key="win"
              />{' '}
              Profit
            </span>
          </div>
        </div>
        {activeMonths.length ? (
          <div className="coast-heat-scroll mt-5 overflow-x-auto pb-2">
            <div className="coast-heat-building min-w-[880px]">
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
                            data-heat={
                              cell.trades === 0
                                ? 'empty'
                                : cell.netR > 0
                                  ? 'win'
                                  : cell.netR < 0
                                    ? 'loss'
                                    : 'flat'
                            }
                            style={{
                              backgroundColor,
                              ['--coast-window-light' as string]:
                                35 + intensity * 65 + '%',
                            }}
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
              <CoastHeatmapStreet />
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
  backtests,
  liveTrades,
  ...calendar
}: Omit<
  React.ComponentProps<typeof BacktestCalendar>,
  'onResultSelect' | 'inspectedDate'
>) {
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
          timeframe: trade.timeframe,
          title: `${trade.direction} · ${trade.tradeTime}`,
          result: trade.outcome ? signedResult(trade.resultR) : 'Open',
          resultR: trade.outcome ? trade.resultR : undefined,
          maePips: trade.outcome === 'Loss' ? null : trade.maePips,
          notes: trade.notes,
          screenshots: [
            { label: 'Entry', url: trade.imageUrl },
            { label: 'Exit', url: trade.postImageUrl },
          ],
        }))
    : (backtests ?? [])
        .filter((item) => item.backtestDate === date)
        .map((item) => ({
          id: item.id,
          timeframe: item.timeframe,
          title: `${item.instrument} backtest`,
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
              <h3 className="flex flex-wrap items-center gap-2 text-sm font-medium">
                <StrategyLabel timeframe={entry.timeframe} /> {entry.title}
              </h3>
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
                        <ZoomIn aria-hidden="true" className="review-zoom" />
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
              <div className="rounded-lg bg-muted/40 p-3">
                <h4 className="mb-1 text-xs font-medium">Notes</h4>
                <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                  {entry.notes}
                </p>
              </div>
            )}
          </article>
        ))}
      </div>
      <ScreenshotDialog preview={preview} onClose={() => setPreview(null)} />
    </>
  );

  return (
    <div className="review-workspace calendar-workspace">
      <BacktestCalendar
        {...calendar}
        backtests={backtests}
        liveTrades={liveTrades}
        inspectedDate={date}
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
          <header className="flex items-start justify-between gap-2 border-b border-border px-4 py-4">
            <div>
              <h2 className="text-base font-semibold">{title}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{summary}</p>
            </div>
            {date && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Close day details"
                onClick={() => setDay(null)}
              >
                <X />
              </Button>
            )}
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
  backtests = [],
  liveTrades,
  month,
  selectedDate,
  inspectedDate,
  onMonthChange,
  onDateSelect,
  onResultSelect,
  mode = 'backtest',
  instrument = 'GBPUSD',
}: {
  backtests?: SavedBacktest[];
  liveTrades?: SavedTrade[];
  month: string;
  selectedDate: string;
  inspectedDate?: string | null;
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
  const entries = liveTrades
    ? liveTrades.map((trade) => ({
        date: trade.tradeDate,
        result: trade.outcome === null ? null : trade.resultR,
      }))
    : backtests.map((entry) => ({
        date: entry.backtestDate,
        result: entry.resultR,
      }));
  const resultsByDate = new Map<string, CalendarDayResult & { open: number }>();
  for (const entry of entries) {
    if (!entry.date.startsWith(`${month}-`)) continue;
    const day = resultsByDate.get(entry.date) ?? {
      trades: 0,
      wins: 0,
      losses: 0,
      netR: 0,
      open: 0,
    };
    const result = entry.result ?? 0;
    day.trades++;
    day.wins += result > 0 ? 1 : 0;
    day.losses += result < 0 ? 1 : 0;
    day.netR += result;
    day.open += entry.result === null ? 1 : 0;
    resultsByDate.set(entry.date, day);
  }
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
    <section className="surface coast-calendar mb-5 overflow-hidden p-4 sm:p-6">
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
            className="flex min-w-28 flex-wrap items-center justify-center gap-x-2 text-sm font-semibold sm:min-w-36"
          >
            {monthLabel}
            <span
              aria-label={`Monthly net ${signedResult(monthResults.netR)}`}
              className={`rounded-md bg-muted/60 px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${resultTone(monthResults.netR)}`}
            >
              {signedResult(monthResults.netR)}
            </span>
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
      <div className="mt-4 grid grid-cols-3 gap-2 sm:max-w-md">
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
      </div>
      <div className="coast-month mt-5 grid grid-cols-7 overflow-hidden rounded-xl border-l border-t border-border text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        <CoastSunrise />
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
          const net = result?.netR ?? 0;
          const onlyOpen = result && result.open === result.trades;
          const tint =
            net === 0
              ? undefined
              : `color-mix(in srgb, var(${net > 0 ? '--profit' : '--destructive'}) ${Math.min(32, 6 + Math.abs(net) * 4)}%, transparent)`;
          return (
            <button
              key={date}
              type="button"
              disabled={mode === 'combined' && !result}
              aria-pressed={result ? inspectedDate === date : undefined}
              aria-label={`${formatBacktestDate(date)}${result ? `, ${result.wins} wins, ${result.losses} losses, ${result.netR.toFixed(1)} R${result.open ? `, ${result.open} open` : ''}` : ', no trades'}`}
              onClick={() =>
                result && onResultSelect
                  ? onResultSelect(date)
                  : onDateSelect?.(date)
              }
              style={{ backgroundColor: tint }}
              data-coast-net={net}
              data-coast-result={
                result && !onlyOpen
                  ? net > 0
                    ? 'win'
                    : net < 0
                      ? 'loss'
                      : 'flat'
                  : undefined
              }
              className={`calendar-day flex min-h-17 min-w-0 flex-col items-start border-b border-r border-border p-1 text-left normal-case sm:min-h-22 sm:p-2 ${result && net === 0 ? 'bg-muted/45' : ''} ${mode === 'combined' && !result ? 'cursor-default' : ''} ${selectedDate === date ? 'relative z-10 ring-2 ring-inset ring-primary' : ''}`}
            >
              <span className="text-[10px] font-semibold text-muted-foreground sm:text-xs">
                {day}
              </span>
              {result && !onlyOpen && <CoastWeather value={net} />}
              {result && (
                <span className="mt-1 flex min-w-0 flex-col gap-0.5">
                  <span
                    className={`calendar-net font-mono font-semibold tabular-nums ${resultTone(net) || 'text-foreground'}`}
                  >
                    {onlyOpen
                      ? 'Open'
                      : signedResult(net, Number.isInteger(net) ? 0 : 1)}
                  </span>
                  {!onlyOpen && (
                    <span className="whitespace-nowrap font-mono text-[8px] tabular-nums text-muted-foreground sm:text-[10px]">
                      {result.wins}W{' '}
                      <span className="hidden sm:inline">· </span>
                      {result.losses}L
                    </span>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-[10px] text-muted-foreground">
        <CalendarLegend className="bg-profit" label="Winning day" />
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
        className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${tone === 'win' ? 'text-profit' : tone === 'loss' ? 'text-destructive' : ''}`}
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
function BacktestEquityCurve({
  backtests,
  title = 'Backtest equity curve',
  emptyMessage,
}: {
  backtests: SavedBacktest[];
  title?: string;
  emptyMessage: string;
}) {
  const entries = useMemo(() => backtests.map(backtestSnapshot), [backtests]);
  return (
    <div>
      <h2 className="workspace-chart-heading">{title}</h2>
      {entries.length ? (
        <>
          <EquityCurve
            entries={entries}
            title={title}
            formatDate={formatBacktestDate}
            formatR={signedResult}
            showDrawdown
          />
          <TradeStrip
            entries={entries}
            isLive={false}
            formatDate={formatBacktestDate}
            formatR={signedResult}
          />
        </>
      ) : (
        <p className="workspace-chart-empty">{emptyMessage}</p>
      )}
    </div>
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

function LiveEquityCurve({
  trades,
  emptyMessage,
}: {
  trades: SavedTrade[];
  emptyMessage: string;
}) {
  const entries = useMemo(() => trades.map(liveTradeSnapshot), [trades]);
  return (
    <div>
      <h2 className="workspace-chart-heading">Live equity curve</h2>
      {entries.length ? (
        <>
          <EquityCurve
            entries={entries}
            title="Live equity curve"
            formatDate={formatBacktestDate}
            formatR={signedResult}
            showDrawdown
          />
          <TradeStrip
            entries={entries}
            isLive
            formatDate={formatBacktestDate}
            formatR={signedResult}
          />
        </>
      ) : (
        <p className="workspace-chart-empty">{emptyMessage}</p>
      )}
    </div>
  );
}

function BacktestStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: number;
}) {
  return (
    <div className="metric-cell p-3.5 sm:px-5 sm:py-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p
        className={`mt-1.5 break-words font-mono text-lg font-semibold tracking-tight tabular-nums sm:text-2xl ${resultTone(tone)}`}
      >
        {value}
      </p>
    </div>
  );
}

function WorkspaceFilters({
  range,
  years,
  onRangeChange,
}: {
  range: DateRange;
  years: string[];
  onRangeChange: (range: DateRange) => void;
}) {
  return (
    <div className="workspace-filters">
      <WorkspaceDateFilter
        value={range}
        onChange={onRangeChange}
        years={years}
        earliest={years.at(-1) && years.at(-1) + '-01-01'}
        latest={years[0] && years[0] + '-12-31'}
        today={londonToday()}
        formatDate={formatBacktestDate}
      />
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
  onDeleted,
  start,
  notice,
  review,
  tests,
  ready,
}: {
  start: JournalTab;
  tests: ReviewTest[];
  /** Trades and backtests both loaded without an error. */
  ready: boolean;
  notice: (onOpen: () => void) => React.ReactNode;
  review: React.ReactNode;
  trades: SavedTrade[];
  loading: boolean;
  onChanged: () => Promise<void>;
  onDeleted: (id: string) => void;
}) {
  const [journalTab, setJournalTab] = useState<JournalTab>(start);
  const [journalRange, setJournalRange] = useState<DateRange>(allDates);
  const [journalDate, setJournalDate] = useState(londonToday);
  const [pickedMonth, setCalendarMonth] = useState<string | null>(null);
  const calendarMonth =
    pickedMonth ??
    latestMonth(
      trades.map((item) => item.tradeDate),
      londonToday(),
    );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<SavedTrade | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedTrade | null>(null);
  const analyticsYears = availableYears(trades.map((item) => item.tradeDate));
  const filteredTrades = trades.filter((item) =>
    inDateRange(item.tradeDate, journalRange),
  );
  const completed = filteredTrades.filter((item) => item.outcome !== null);
  const wins = completed.filter((item) => item.outcome === 'Win').length;
  const losses = completed.filter((item) => item.outcome === 'Loss').length;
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

  // With nothing to measure yet, Analytics would be a page of dashes.
  const starting = ready && !trades.length && journalTab === 'analytics';
  const openTrade = (date = londonToday()) => {
    setJournalDate(date);
    setDialogOpen(true);
  };
  const deleteTrade = async (origin: ReturnType<typeof coastOrigin>) => {
    const target = deleteTarget;
    if (!target) return;
    setDeleteTarget(null);
    await coastRowExit(target.id);
    coastDelete(
      'Trade deleted',
      'Trade restored',
      {
        ids: [target.id],
        url: `/api/trades/${target.id}`,
        done: () => onDeleted(target.id),
      },
      origin,
    );
  };
  return (
    <>
      <PageHeading
        title="Trading journal"
        coastScene="journal"
        description="GBPUSD · London session · 5m and 15m"
        action={
          starting ? undefined : (
            <Button onClick={() => openTrade()}>
              <Plus /> Log trade
            </Button>
          )
        }
      />
      <JournalTabs
        value={journalTab}
        tradeCount={trades.length}
        onChange={setJournalTab}
      />
      {journalTab === 'review' ? review : notice(() => setJournalTab('review'))}
      {starting && <JournalStart tests={tests} onLog={() => openTrade()} />}
      {journalTab !== 'calendar' && journalTab !== 'review' && !starting ? (
        <WorkspaceFilters
          years={analyticsYears}
          range={journalRange}
          onRangeChange={setJournalRange}
        />
      ) : null}
      {journalTab === 'calendar' ? (
        <CalendarWorkspace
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
      {journalTab === 'analytics' && !loading && !starting ? (
        <div className="workspace-performance space-y-5">
          <PerformanceSummary
            stats={completed.length ? livePerformance : null}
            winRate={completed.length ? (wins / completed.length) * 100 : null}
            formatR={signedResult}
            extra={[
              { label: 'Live trades', value: String(filteredTrades.length) },
              {
                label: 'Open trades',
                value: String(filteredTrades.length - completed.length),
              },
            ]}
          />
          <LiveEquityCurve
            trades={completedTradesInOrder(filteredTrades)}
            emptyMessage={
              journalRange.from || journalRange.to
                ? 'No closed trades in this date range.'
                : 'Close a live trade to start your equity curve.'
            }
          />
          <OutcomeAnalytics
            title="Live trade outcomes"
            wins={wins}
            losses={losses}
            rows={[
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
            ]}
          />
          {chronologicalCompleted.length > 0 && (
            <MonthlyHeatmap
              entries={chronologicalCompleted.map(liveTradeSnapshot)}
              formatR={signedResult}
            />
          )}
        </div>
      ) : null}
      {journalTab === 'trades' ? (
        <LiveTradeHistory
          trades={filteredTrades}
          allTradeCount={trades.length}
          onResetPeriod={() => setJournalRange(allDates)}
          loading={loading}
          onAdd={() => openTrade()}
          onComplete={setCompleteTarget}
          onDelete={(trade) => {
            setDeleteTarget(trade);
          }}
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
              This removes the trade, its notes and its chart images. You can
              undo it for a few seconds.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void deleteTrade(
                  coastRowOrigin(deleteTarget?.id) ??
                    coastOrigin(event.currentTarget),
                );
              }}
            >
              Delete trade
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
    { value: 'review', label: 'Review', icon: Activity },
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
  const [preview, setPreview] = useState<ScreenshotPreview | null>(null);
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
            <table className="history-table w-full text-sm">
              <caption className="sr-only">Live trades</caption>
              <thead className="sticky top-0 z-20">
                <tr>
                  <th scope="col" className="history-date">
                    Trade
                  </th>
                  <th scope="col" className="history-result">
                    Result
                  </th>
                  <th scope="col">Screenshots</th>
                  <th scope="col" className="text-right">
                    <span className="sr-only">Review</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleTrades.map((trade, index) => {
                  const month = trade.tradeDate.slice(0, 7);
                  const grouped = sort === 'oldest' || sort === 'newest';
                  return (
                    <Fragment key={trade.id}>
                      {grouped &&
                        month !==
                          visibleTrades[index - 1]?.tradeDate.slice(0, 7) && (
                          <HistoryMonth month={month} columns={4} />
                        )}
                      <tr
                        data-strategy={trade.timeframe}
                        data-selected={
                          wide && selected?.id === trade.id ? '' : undefined
                        }
                        className="history-entry"
                        data-coast-row={trade.id}
                      >
                        <th scope="row" className="history-date">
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
                            <span className="block whitespace-nowrap">
                              {formatBacktestDate(trade.tradeDate)}
                            </span>
                            <span className="mt-1 flex flex-wrap items-center gap-1 text-[10px] font-normal text-muted-foreground">
                              <StrategyLabel timeframe={trade.timeframe} />{' '}
                              {trade.tradeTime} · {trade.direction}
                            </span>
                          </button>
                        </th>
                        <td
                          className={`history-result whitespace-nowrap font-mono font-semibold tabular-nums ${resultTone(trade.outcome ? trade.resultR : undefined)}`}
                        >
                          {trade.outcome ? (
                            signedResult(trade.resultR)
                          ) : (
                            <span className="font-sans text-xs text-muted-foreground">
                              Open
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="flex gap-1.5">
                            {[
                              {
                                label: 'entry screenshot',
                                url: trade.imageUrl,
                              },
                              {
                                label: 'exit screenshot',
                                url: trade.postImageUrl,
                              },
                            ].map(
                              ({ label, url }) =>
                                url && (
                                  <HistoryThumbnail
                                    key={label}
                                    url={url}
                                    label={`${label} from ${formatBacktestDate(trade.tradeDate)}`}
                                    onOpen={setPreview}
                                  />
                                ),
                            )}
                            {!trade.imageUrl && !trade.postImageUrl && (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </div>
                        </td>
                        <td className="text-right">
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
                    </Fragment>
                  );
                })}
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
                  <span className="inline-flex items-center gap-2">
                    GBPUSD <StrategyLabel timeframe={selected.timeframe} />{' '}
                    {selected.direction}
                  </span>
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
                    <span className="inline-flex items-center gap-2">
                      GBPUSD <StrategyLabel timeframe={selected.timeframe} />{' '}
                      {selected.direction}
                    </span>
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
      <ScreenshotDialog preview={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

type ScreenshotPreview = { url: string; label: string };

function ScreenshotDialog({
  preview,
  onClose,
  unoptimized,
}: {
  preview: ScreenshotPreview | null;
  onClose: () => void;
  unoptimized?: boolean;
}) {
  return (
    <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="screenshot-dialog overflow-hidden p-2 sm:p-3">
        <DialogHeader className="sr-only">
          <DialogTitle>Trade screenshot</DialogTitle>
          <DialogDescription>{preview?.label}</DialogDescription>
        </DialogHeader>
        {preview && (
          <div className="relative h-full min-h-0 w-full overflow-hidden rounded-lg bg-background">
            <Image
              src={preview.url}
              alt={preview.label}
              fill
              unoptimized={unoptimized}
              sizes="96vw"
              className="object-contain"
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function HistoryThumbnail({
  url,
  label,
  onOpen,
}: ScreenshotPreview & { onOpen: (preview: ScreenshotPreview) => void }) {
  return (
    <button
      type="button"
      aria-label={`Enlarge ${label}`}
      className="review-frame history-thumbnail"
      onClick={() => onOpen({ url, label })}
    >
      <Image src={url} alt="" fill sizes="64px" className="object-cover" />
      <ZoomIn aria-hidden="true" className="review-zoom" />
    </button>
  );
}

function HistoryMonth({ month, columns }: { month: string; columns: number }) {
  const label = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));

  return (
    <tr className="history-month">
      <th colSpan={columns}>
        <span>{label}</span>
      </th>
    </tr>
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
          {trade.followedPlan !== null && (
            <TradeValue
              label="Plan"
              value={trade.followedPlan ? 'Followed' : 'Didn’t follow'}
            />
          )}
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
                  <ZoomIn aria-hidden="true" className="review-zoom" />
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
      <ScreenshotDialog
        preview={imagePreview}
        onClose={() => setImagePreview(null)}
      />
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
        className={`mt-0.5 font-semibold ${tone && tone > 0 ? 'text-profit' : tone && tone < 0 ? 'text-destructive' : ''}`}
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
  const [followedPlan, setFollowedPlan] = useState(trade?.followedPlan ?? null);
  const [postImage, setPostImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submitLock = useRef(false);
  const outcome =
    resultR === String(reward) ? 'Win' : resultR === '-1' ? 'Loss' : null;
  const save = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const origin = coastSubmitOrigin(event.nativeEvent);
    if (!trade || !outcome || submitLock.current) return;
    submitLock.current = true;
    setSaving(true);
    setError('');
    const payload = new FormData();
    payload.set('resultR', resultR);
    if (outcome !== 'Loss') payload.set('maePips', maePips);
    payload.set('notes', notes);
    payload.set(
      'followedPlan',
      followedPlan === null ? '' : followedPlan ? 'yes' : 'no',
    );
    if (postImage) payload.set('postImage', postImage);
    try {
      await settleDeletes();
      const response = await fetch(`/api/trades/${trade.id}`, {
        method: 'PATCH',
        body: payload,
      });
      if (!response.ok) {
        coastFeedback(
          'error',
          'Could not save this trade result. Check the details and try again.',
        );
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
      const label = signedResult(Number(resultR), 0);
      if (
        !coastFeedback(
          trade.outcome ? 'save' : outcome === 'Loss' ? 'loss' : 'win',
          trade.outcome ? 'Trade result updated' : 'Trade closed · ' + label,
          { origin, label: trade.outcome ? undefined : label, rowId: trade.id },
        )
      ) {
        toast.add({ title: 'Trade result saved', type: 'success' });
      }
      onOpenChange(false);
    } catch {
      coastFeedback(
        'error',
        'Could not reach the journal. Check the connection and try again.',
      );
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
                  ? 'bg-profit/10 text-profit'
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
                  aria-label="MAE (pips)"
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
          <PlanChoice value={followedPlan} onChange={setFollowedPlan} />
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
              onChange={(event) => {
                setPostImage(event.target.files?.[0] ?? null);
                if (event.target.files?.length) coastCue('tap');
              }}
            />
          </Field>
          <CoastUploadPreview
            file={postImage}
            saved={trade?.postImageUrl}
            label="Post-trade screenshot preview"
          />
          <Field label="Post-trade notes">
            <Textarea
              aria-label="Post-trade notes"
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
      await settleDeletes();
      const response = await fetch('/api/trades', {
        method: 'POST',
        body: payload,
      });
      if (!response.ok) {
        coastFeedback(
          'error',
          'Could not save this trade. Check the details and try again.',
        );
        setError(
          response.status === 401
            ? 'Your session expired. Sign in again before saving.'
            : response.status === 400
              ? 'Check your date, time and optional image, then try again.'
              : 'Unable to save this trade. Please try again.',
        );
        return;
      }
      const id = await coastMutationId(response);
      await onSaved();
      if (!coastFeedback('save', 'Trade logged', { rowId: id })) {
        toast.add({ title: 'Trade logged', type: 'success' });
      }
      onOpenChange(false);
    } catch {
      coastFeedback(
        'error',
        'Could not reach the journal. Check the connection and try again.',
      );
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
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null;
                setImageFile(selected);
                if (selected) coastCue('tap');
              }}
            />
          </Field>
          <CoastUploadPreview
            file={imageFile}
            label="Entry screenshot preview"
          />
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
    <article className="surface py-5">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="mt-4 flex flex-wrap gap-y-3">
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
    <div className="workspace-outcome-total">
      <p className="text-[9px] text-muted-foreground">{label}</p>
      <p
        className={`mt-1 text-xl font-semibold ${tone === 'win' ? 'text-profit' : tone === 'loss' ? 'text-destructive' : ''}`}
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
        className={`text-right font-mono font-semibold tabular-nums ${tone === 'win' ? 'text-profit' : tone === 'loss' ? 'text-destructive' : ''}`}
      >
        {value}
      </span>
    </div>
  );
}
function PageHeading({
  title,
  description,
  action,
  coastScene,
}: {
  coastScene?: CoastSceneName;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="workspace-heading" data-coast-heading={coastScene}>
      {coastScene && <CoastScenery scene={coastScene} />}
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}

const coastTabIcons: Partial<Record<string, CoastIconName>> = {
  'Log Backtest': 'Log trade',
  Calendar: 'Calendar',
  Analytics: 'Analytics',
  History: 'History',
  Trades: 'Journal',
  Review: 'Compare',
};

function SectionSwitcher<T extends string>({
  label,
  items,
  value,
  onChange,
  timeframe,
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
  timeframe?: BacktestTimeframe;
}) {
  return (
    <fieldset data-strategy={timeframe} className="workspace-tabs">
      <legend className="sr-only">{label}</legend>
      {items.map(({ value: key, label: name, count }) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className="workspace-tab"
        >
          {coastTabIcons[name] && <CoastIcon name={coastTabIcons[name]} />}
          {name}
          {count !== undefined && (
            <span className="workspace-tab-count">{count}</span>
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
            <span className="coast-result-art coast-only" aria-hidden="true">
              <CoastIcon name={option.value === '-1' ? 'Loss' : 'Win'} />
            </span>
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
