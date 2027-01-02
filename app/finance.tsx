'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { Check, Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  hiddenEntries,
  noHiddenEntries,
  watchHiddenEntries,
} from '@/lib/deferred-delete';
import {
  billPayment,
  billsTotal,
  debtDue,
  debtEnds,
  debtLeft,
  debtPace,
  debtPaid,
  dueText,
  freeFrom,
  monthlyTotals,
  monthName,
  monthOf,
  monthsBetween,
  monthSummary,
  peso,
  readAmount,
  spendingGroups,
  spendLabels,
  type Bill,
  type BillKind,
  type Debt,
  type Entry,
  type EntryKind,
} from '@/lib/finance';
import { cleanFinance } from '@/lib/finance-rows';
import {
  financeHeaders,
  forgetFinance,
  loadFinance,
  removeFinance,
  saveFinance,
  useFinance,
} from '@/lib/finance-store';
import { CoastVehicle } from './coast/art';
import { coastStill } from './coast/clock';
import {
  coastDelete,
  coastFeedback,
  coastNotice,
  coastOrigin,
} from './coast/feedback';
import { coastCue, CoastLife } from './coast/life';
import { CoastCount } from './coast/motion';
import Passcode from './finance-passcode';

type Origin = ReturnType<typeof coastOrigin>;
type Panel =
  | { kind: 'add' }
  | { kind: 'pay'; debt: Debt }
  | { kind: 'debt'; debt?: Debt }
  | { kind: 'bill'; bill?: Bill }
  | { kind: 'entry'; entry: Entry };

const localToday = () => new Date().toLocaleDateString('en-CA');

const shortDay = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'));

const billIdeas: [string, BillKind][] = [
  ['Rent', 'Bill'],
  ['Internet', 'Bill'],
  ['Electricity', 'Bill'],
  ['Water', 'Bill'],
  ['Phone', 'Bill'],
  ['Streaming', 'Subscription'],
];

function newEntry(
  kind: EntryKind,
  amount: number,
  label: string,
  date: string,
  link: { debtId?: string; billId?: string } = {},
): Entry {
  return {
    id: crypto.randomUUID(),
    date,
    kind,
    amount,
    label,
    debtId: link.debtId ?? null,
    billId: link.billId ?? null,
    createdAt: new Date().toISOString(),
  };
}

function report(
  failure: Awaited<ReturnType<typeof saveFinance>>,
  again: () => void,
) {
  if (!failure || failure.status === 401) return;
  if (failure.status === 409 || failure.status === 400)
    coastFeedback('error', failure.message);
  else
    coastNotice('error', failure.message, { label: 'Try again', run: again });
}

/** Saves money in or out, with Undo in the notice. */
async function record(
  entry: Entry,
  title: string,
  effect: 'win' | 'save' | 'milestone',
  label?: string,
  origin?: Origin,
) {
  const saving = saveFinance('entries', entry);
  const takeDown = coastNotice(
    effect,
    title,
    {
      label: 'Undo',
      run: () => {
        coastFeedback('undo', peso(entry.amount) + ' taken back');
        void removeFinance('entries', entry.id).then((failure) =>
          report(failure, () => void removeFinance('entries', entry.id)),
        );
      },
    },
    { label, origin },
  );
  const failure = await saving;
  if (failure) takeDown();
  report(failure, () => void record(entry, title, effect, label, origin));
}

async function change<T extends 'debts' | 'bills' | 'entries'>(
  table: T,
  item: Parameters<typeof saveFinance<T>>[1],
) {
  report(await saveFinance(table, item), () => void change(table, item));
}

export default function Finance() {
  const finance = useFinance();
  const hidden = useSyncExternalStore(
    watchHiddenEntries,
    hiddenEntries,
    noHiddenEntries,
  );
  const [panel, setPanel] = useState<Panel | null>(null);
  const [today, setToday] = useState(localToday);
  useEffect(() => {
    loadFinance(true);
    // A page left open overnight moves on to the new day by itself.
    const wake = () => {
      if (!document.hidden) setToday(localToday());
    };
    document.addEventListener('visibilitychange', wake);
    return () => document.removeEventListener('visibilitychange', wake);
  }, []);

  const debts = useMemo(
    () => finance.debts.filter(({ id }) => !hidden.has(id)),
    [finance.debts, hidden],
  );
  const bills = useMemo(
    () => finance.bills.filter(({ id }) => !hidden.has(id)),
    [finance.bills, hidden],
  );
  const entries = useMemo(
    () => finance.entries.filter(({ id }) => !hidden.has(id)),
    [finance.entries, hidden],
  );
  const month = monthOf(today);
  const summary = useMemo(
    () => monthSummary(month, debts, bills, entries),
    [month, debts, bills, entries],
  );

  if (finance.status === 'failed' || finance.status === 'signed-out') {
    const out = finance.status === 'signed-out';
    return (
      <div className="finance">
        <Hero covered={0}>
          <h1>{out ? 'You’re signed out' : 'Couldn’t load your money'}</h1>
          <p role="alert">
            {out
              ? 'Sign in again to see your numbers.'
              : 'Nothing is lost. Check your connection and try again.'}
          </p>
          <button
            type="button"
            className="finance-button"
            onClick={() =>
              out ? window.location.assign('/login') : loadFinance(true)
            }
          >
            {out ? 'Sign in' : 'Try again'}
          </button>
        </Hero>
      </div>
    );
  }
  if (finance.status === 'locked' || finance.changing)
    return (
      <div className="finance">
        <Hero covered={0} tall>
          <Passcode
            key={finance.changing ? 'change' : finance.passcode}
            start={
              !finance.changing
                ? 'enter'
                : finance.passcode === 'new'
                  ? 'choose'
                  : 'current'
            }
          />
        </Hero>
      </div>
    );
  if (finance.status !== 'ready')
    return (
      <div className="finance" aria-busy="true">
        <Hero covered={0}>
          <h1>One moment</h1>
          <p>Getting your numbers.</p>
        </Hero>
      </div>
    );

  const { extra, available, needed, carried } = summary;
  const started = available > 0 || needed > 0;
  const name = monthName(month, false);
  const close = () => setPanel(null);
  const add = () => setPanel({ kind: 'add' });

  return (
    <div className="finance">
      <Hero
        covered={needed > 0 ? Math.min(1, available / needed) : started ? 1 : 0}
      >
        <h1>
          {!started ? (
            'Let’s see where you stand'
          ) : extra === 0 ? (
            name + ' is exactly covered'
          ) : (
            <CoastCount>
              {peso(Math.abs(extra)) +
                (extra > 0 ? ' extra this month' : ' short this month')}
            </CoastCount>
          )}
        </h1>
        <p>
          {started ? (
            <>
              {peso(available)} in
              {carried > 0 && <>, with {peso(carried)} left from before</>}.{' '}
              {peso(needed)} needed for everything in {name}.
            </>
          ) : (
            'Add what you owe and what you pay every month. Then log money as it comes and goes.'
          )}
        </p>
        <button
          type="button"
          className="finance-button finance-add-wide"
          onClick={add}
        >
          <Plus aria-hidden="true" size={18} /> Add money in or out
        </button>
      </Hero>
      <div className="finance-cards">
        <Debts debts={debts} entries={entries} month={month} open={setPanel} />
        <Bills
          bills={bills}
          entries={entries}
          month={month}
          today={today}
          open={setPanel}
        />
      </div>
      {entries.length > 0 && (
        <Trends
          debts={debts}
          bills={bills}
          entries={entries}
          month={month}
          open={setPanel}
        />
      )}
      <div className="finance-add-bar">
        <button type="button" className="finance-button" onClick={add}>
          <Plus aria-hidden="true" size={20} /> Add money in or out
        </button>
      </div>
      {panel?.kind === 'add' && (
        <AddPanel debts={debts} entries={entries} today={today} close={close} />
      )}
      {panel?.kind === 'pay' && (
        <PayPanel
          debt={panel.debt}
          entries={entries}
          today={today}
          close={close}
        />
      )}
      {panel?.kind === 'debt' && (
        <DebtPanel debt={panel.debt} entries={entries} close={close} />
      )}
      {panel?.kind === 'bill' && (
        <BillPanel bill={panel.bill} bills={bills} close={close} />
      )}
      {panel?.kind === 'entry' && (
        <EntryPanel entry={panel.entry} close={close} />
      )}
    </div>
  );
}

/** The boat reaches the island when the whole month is covered. */
function Hero({
  covered,
  tall = false,
  children,
}: {
  covered: number;
  tall?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="finance-hero" data-tall={tall || undefined}>
      <div className="finance-scene" aria-hidden="true">
        <div className="finance-sky">
          <i className="finance-sun" />
          <i className="finance-moon" />
        </div>
        <svg
          className="finance-hills"
          viewBox="0 0 1100 120"
          preserveAspectRatio="none"
        >
          <path
            d="M0 120V92C90 70 150 84 230 62S360 34 450 58S590 96 690 72S850 20 960 44S1060 74 1100 66V120Z"
            fill="#773878"
            opacity=".75"
          />
          <path
            d="M0 120V108C120 92 200 110 320 98S500 72 620 92S820 112 930 84S1060 92 1100 88V120Z"
            fill="#3d2478"
          />
        </svg>
        <CoastLife
          horizon={0.74}
          quiet={tall}
          sun={0.7}
          sign={covered ? Math.round(covered * 100) + '%' : ''}
        />
        <div
          className="finance-route"
          style={{ '--covered': covered } as CSSProperties}
        >
          <i className="finance-line" />
          <svg className="finance-island" viewBox="0 0 170 130">
            <path d="M8 108C24 84 60 76 92 76S146 84 162 108Z" fill="#ffc98a" />
            <path
              d="M8 108C44 102 124 102 162 108C150 122 22 122 8 108Z"
              fill="#e79a5e"
            />
            <path d="M92 62H136V94H92Z" fill="#8a4a2a" />
            <path
              d="M92 62C92 50 100 46 114 46S136 50 136 62Z"
              fill="#b8683a"
            />
            <path
              d="M92 62H136M103 47V94M125 47V94"
              stroke="#1b0a38"
              strokeWidth="3"
              fill="none"
            />
            <path d="M109 59H119V69H109Z" fill="#ffd23f" />
            <g transform="translate(46 90) scale(.3)" fill="#1b0a38">
              <path d="M-7 30C-2 -30 2 -130 24 -214L33 -212C18 -130 14 -30 15 30Z" />
              <path d="M26 -208C-6 -257 -57 -267 -110 -250C-60 -248 -35 -229 3 -217C-46 -233 -73 -217 -96 -198C-47 -211 -15 -204 20 -206C-22 -197 -43 -180 -93 -159C-53 -168 -19 -180 26 -202C32 -177 21 -155 9 -136C43 -150 53 -175 34 -205C63 -203 95 -177 117 -157C110 -183 82 -206 40 -210C85 -213 111 -207 140 -194C125 -229 81 -233 42 -218C59 -244 52 -260 41 -280C29 -263 20 -227 26 -208Z" />
            </g>
          </svg>
          <svg className="finance-boat" viewBox="-50 -72 100 90">
            <CoastVehicle name="sail" />
          </svg>
        </div>
      </div>
      <div className="finance-hero-copy">{children}</div>
    </section>
  );
}

function Debts({
  debts,
  entries,
  month,
  open,
}: {
  debts: Debt[];
  entries: Entry[];
  month: string;
  open: (panel: Panel) => void;
}) {
  const ends = debtEnds(debts, entries, month);
  const free = freeFrom(ends);
  const rows = debts
    .map((debt) => ({ debt, left: debtLeft(debt, entries) }))
    .sort((a, b) => Number(!a.left) - Number(!b.left) || a.left - b.left);
  const left = rows.reduce((sum, row) => sum + row.left, 0);
  const owed = debts.reduce((sum, { amount }) => sum + amount, 0);
  return (
    <section className="finance-card" aria-labelledby="finance-debts">
      <h2 id="finance-debts">
        {!debts.length
          ? 'What do you owe?'
          : !left
            ? 'You’re debt-free'
            : free
              ? 'Debt-free by ' + monthName(free)
              : peso(left) + ' left to pay'}
      </h2>
      <p className="finance-note">
        {!debts.length
          ? 'Add each debt once. You’ll see the month you’re free of them.'
          : !left
            ? 'Every debt here is paid.'
            : free
              ? peso(left) + ' left, ' + peso(owed - left) + ' already paid.'
              : 'Tap a debt and add a monthly payment to see your debt-free month.'}
      </p>
      {debts.length > 0 && <Meter value={(owed - left) / owed} big />}
      <ul className="finance-list">
        {rows.map(({ debt, left: remaining }) => (
          <li key={debt.id} data-coast-row={debt.id}>
            <button
              type="button"
              className="finance-item"
              onClick={() => open({ kind: 'debt', debt })}
            >
              <strong>{debt.name}</strong>
              <span>
                {remaining ? peso(remaining) + ' left' : 'Paid off'}
                <small>{debtHint(debt, remaining, ends, entries, month)}</small>
              </span>
              <span className="sr-only">Edit this debt</span>
            </button>
            {remaining ? (
              <button
                type="button"
                className="finance-button finance-pay"
                onClick={() => open({ kind: 'pay', debt })}
              >
                Pay<span className="sr-only"> {debt.name}</span>
              </button>
            ) : (
              <span className="finance-done" aria-hidden="true">
                <Check size={18} />
              </span>
            )}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="finance-quiet"
        onClick={() => open({ kind: 'debt' })}
      >
        <Plus aria-hidden="true" size={16} /> Add a debt
      </button>
    </section>
  );
}

function debtHint(
  debt: Debt,
  left: number,
  ends: Map<string, string | null>,
  entries: Entry[],
  month: string,
) {
  if (!left) return '';
  const end = ends.get(debt.id);
  const pace = debtPace(debt, entries, month);
  if (end)
    return 'Done by ' + monthName(end) + (pace.planned ? '' : ' at this pace');
  return pace.amount
    ? peso(pace.amount) + ' a month doesn’t cover the interest yet'
    : 'No monthly payment yet';
}

function Bills({
  bills,
  entries,
  month,
  today,
  open,
}: {
  bills: Bill[];
  entries: Entry[];
  month: string;
  today: string;
  open: (panel: Panel) => void;
}) {
  const rows = bills
    .map((bill) => ({ bill, paid: billPayment(bill, entries, month) }))
    .sort(
      (a, b) =>
        (a.bill.dueDay ?? 32) - (b.bill.dueDay ?? 32) ||
        a.bill.name.localeCompare(b.bill.name),
    );
  const left = billsTotal(
    rows.filter(({ paid }) => !paid).map(({ bill }) => bill),
  );

  function tick(bill: Bill, paid: Entry | undefined) {
    if (paid) {
      coastCue('tap');
      void removeFinance('entries', paid.id).then((failure) =>
        report(failure, () => void removeFinance('entries', paid.id)),
      );
      return;
    }
    coastCue('save');
    void change(
      'entries',
      newEntry('bill', bill.amount, bill.name, today, { billId: bill.id }),
    );
  }

  return (
    <section className="finance-card" aria-labelledby="finance-bills">
      <h2 id="finance-bills">
        {!bills.length
          ? 'What do you pay every month?'
          : left
            ? peso(left) + ' of bills to go'
            : 'All bills paid'}
      </h2>
      <p className="finance-note">
        {bills.length
          ? 'Tick each one when you pay it. They come back next month.'
          : 'Rent, internet, subscriptions. Add each one once.'}
      </p>
      <ul className="finance-list">
        {rows.map(({ bill, paid }) => (
          <li key={bill.id} data-coast-row={bill.id} data-paid={Boolean(paid)}>
            <input
              type="checkbox"
              className="finance-tick"
              checked={Boolean(paid)}
              aria-label={bill.name + ' paid'}
              onChange={() => tick(bill, paid)}
            />
            <button
              type="button"
              className="finance-item"
              onClick={() => open({ kind: 'bill', bill })}
            >
              <strong>{bill.name}</strong>
              <span>
                {peso(paid?.amount ?? bill.amount)}
                <small>
                  {paid
                    ? 'Paid ' + shortDay(paid.date)
                    : dueText(bill.dueDay, today)}
                </small>
              </span>
              <span className="sr-only">Edit this bill</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="finance-quiet"
        onClick={() => open({ kind: 'bill' })}
      >
        <Plus aria-hidden="true" size={16} /> Add a bill or subscription
      </button>
    </section>
  );
}

function Meter({ value, big = false }: { value: number; big?: boolean }) {
  return (
    <span
      className="finance-meter"
      data-big={big || undefined}
      aria-hidden="true"
    >
      <i
        style={{ '--value': Math.max(0, Math.min(1, value)) } as CSSProperties}
      />
    </span>
  );
}

const trendsKey = 'potato-finance-trends';

function Trends({
  debts,
  bills,
  entries,
  month,
  open,
}: {
  debts: Debt[];
  bills: Bill[];
  entries: Entry[];
  month: string;
  open: (panel: Panel) => void;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [more, setMore] = useState(0);
  const [all, setAll] = useState(false);
  useEffect(() => {
    try {
      if (details.current && localStorage.getItem(trendsKey) === 'open')
        details.current.open = true;
    } catch {}
  }, []);

  const shown = picked ?? month;
  const months = monthlyTotals(entries, month);
  const most = Math.max(
    1,
    ...months.flatMap(({ income, out }) => [income, out]),
  );
  const chosen = months.find((each) => each.month === shown) ?? months[5];
  const groups = spendingGroups(entries, bills, chosen.month);
  const spent = groups.reduce((sum, { amount }) => sum + amount, 0);
  const subscriptions = billsTotal(bills, 'Subscription');
  const history = [...entries].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );

  const ends = debtEnds(debts, entries, month);
  const free = freeFrom(ends);
  const faster = freeFrom(debtEnds(debts, entries, month, more));
  const monthly = debts.reduce(
    (sum, debt) => sum + debtPace(debt, entries, month).amount,
    0,
  );
  const mostMore = Math.max(5000, Math.ceil((monthly * 2) / 1000) * 1000);
  const sooner = free && faster ? monthsBetween(faster, free) : 0;

  return (
    <details
      className="finance-trends"
      ref={details}
      onToggle={(event) => {
        try {
          localStorage.setItem(
            trendsKey,
            event.currentTarget.open ? 'open' : 'closed',
          );
        } catch {}
      }}
    >
      <summary>Trends and history</summary>
      <div className="finance-trend-grid">
        <section aria-labelledby="finance-months">
          <h3 id="finance-months">Money in and out</h3>
          <div className="finance-legend" aria-hidden="true">
            <span data-flow="in">In</span>
            <span data-flow="out">Out</span>
          </div>
          <div className="finance-months">
            {months.map(({ month: each, income, out }) => (
              <button
                key={each}
                type="button"
                aria-pressed={each === chosen.month}
                aria-label={
                  monthName(each) +
                  ', ' +
                  peso(income) +
                  ' in, ' +
                  peso(out) +
                  ' out'
                }
                title={peso(income) + ' in, ' + peso(out) + ' out'}
                onClick={() => setPicked(each)}
              >
                <span className="finance-bars" aria-hidden="true">
                  <i data-flow="in" style={{ height: bar(income, most) }} />
                  <i data-flow="out" style={{ height: bar(out, most) }} />
                </span>
                {monthName(each, false).slice(0, 3)}
              </button>
            ))}
          </div>
          <p className="finance-note" aria-live="polite">
            {monthName(chosen.month)}: {peso(chosen.income)} in,{' '}
            {peso(chosen.out)} out.{' '}
            {chosen.net === 0
              ? 'It came out even.'
              : peso(Math.abs(chosen.net)) +
                (chosen.net > 0 ? ' kept.' : ' more went out than came in.')}
          </p>
        </section>
        <section aria-labelledby="finance-groups">
          <h3 id="finance-groups">
            Where {monthName(chosen.month, false)} went
          </h3>
          {groups.length ? (
            <ul className="finance-groups">
              {groups.map(({ name, amount }) => (
                <li key={name}>
                  <span>{name}</span>
                  <span>{peso(amount)}</span>
                  <Meter value={amount / spent} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="finance-note">Nothing went out this month.</p>
          )}
          {subscriptions > 0 && (
            <p className="finance-note">
              Subscriptions cost {peso(subscriptions)} a month, or{' '}
              {peso(subscriptions * 12)} a year.
            </p>
          )}
        </section>
        {free && free > month && (
          <section aria-labelledby="finance-faster">
            <h3 id="finance-faster">What if you paid more?</h3>
            <label className="finance-slider">
              <span>{peso(more)} more every month</span>
              <input
                type="range"
                min={0}
                max={mostMore}
                step={500}
                value={more}
                onChange={(event) => setMore(Number(event.target.value))}
              />
            </label>
            <p className="finance-note" aria-live="polite">
              {!more
                ? 'Slide to see what it would change.'
                : 'Debt-free by ' +
                  monthName(faster!) +
                  (sooner
                    ? ', ' +
                      sooner +
                      (sooner === 1 ? ' month' : ' months') +
                      ' sooner.'
                    : ', the same month as now.') +
                  ' This puts the extra on your smallest debt first.'}
            </p>
          </section>
        )}
        <section aria-labelledby="finance-history">
          <h3 id="finance-history">Latest entries</h3>
          <ul className="finance-list finance-history">
            {(all ? history : history.slice(0, 6)).map((entry) => (
              <li key={entry.id} data-coast-row={entry.id}>
                <button
                  type="button"
                  className="finance-item"
                  onClick={() => open({ kind: 'entry', entry })}
                >
                  <strong>{entry.label}</strong>
                  <span data-flow={entry.kind === 'in' ? 'in' : 'out'}>
                    {(entry.kind === 'in' ? '+' : '-') + peso(entry.amount)}
                    <small>{shortDay(entry.date)}</small>
                  </span>
                  <span className="sr-only">Edit this entry</span>
                </button>
              </li>
            ))}
          </ul>
          {history.length > 6 && (
            <button
              type="button"
              className="finance-quiet"
              onClick={() => setAll(!all)}
            >
              {all ? 'Show fewer' : 'Show all ' + history.length}
            </button>
          )}
        </section>
      </div>
    </details>
  );
}

const bar = (amount: number, most: number) =>
  amount ? Math.max(3, (amount / most) * 100) + '%' : '0';

function PanelShell({
  title,
  note,
  focus,
  close,
  children,
}: {
  title: string;
  note?: string;
  focus: React.RefObject<HTMLInputElement | null>;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="finance-dialog" initialFocus={focus}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={note ? undefined : 'sr-only'}>
            {note ?? 'Fill in the details and save.'}
          </DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function Money({
  label,
  hint,
  name,
  value,
  input,
  big = false,
}: {
  label: string;
  hint?: string;
  name: string;
  value?: number | null;
  input?: React.RefObject<HTMLInputElement | null>;
  big?: boolean;
}) {
  return (
    <label className="finance-field" data-big={big || undefined}>
      <span className={big ? 'sr-only' : undefined}>
        {label}
        {hint && <small> {hint}</small>}
      </span>
      <span className="finance-money">
        <i aria-hidden="true">₱</i>
        <input
          ref={input}
          name={name}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          placeholder="0"
          defaultValue={value ?? ''}
        />
      </span>
    </label>
  );
}

const Problem = ({ children }: { children: string }) =>
  children ? (
    <p role="alert" className="finance-problem">
      {children}
    </p>
  ) : null;

/** One amount, then one tap on what it was. That tap saves it. */
function AddPanel({
  debts,
  entries,
  today,
  close,
}: {
  debts: Debt[];
  entries: Entry[];
  today: string;
  close: () => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState('');
  const open = debts.filter((debt) => debtLeft(debt, entries) > 0);

  function save(
    event: SyntheticEvent<HTMLElement>,
    kind: 'in' | 'spent' | 'debt',
    label: string,
    debt?: Debt,
  ) {
    const fields = new FormData(form.current!);
    const amount = readAmount(fields.get('amount'));
    if (!amount) {
      setProblem('Type the amount first.');
      input.current?.focus();
      return;
    }
    const typed = fields.get('date');
    const date = typeof typed === 'string' && typed ? typed : today;
    if (debt) {
      const wrong = payDebt(
        debt,
        amount,
        entries,
        date,
        coastOrigin(event.currentTarget),
      );
      if (wrong) {
        setProblem(wrong);
        return;
      }
    } else {
      void record(
        newEntry(kind, amount, label, date),
        (kind === 'in' ? '+' : '-') + peso(amount) + ' ' + label,
        kind === 'in' ? 'win' : 'save',
        kind === 'in' ? '+' + peso(amount) : undefined,
        coastOrigin(event.currentTarget),
      );
    }
    close();
    // Back up to the number, so the change is seen.
    window.scrollTo({ top: 0, behavior: coastStill() ? 'auto' : 'smooth' });
  }

  return (
    <PanelShell
      title="How much?"
      note="Type it, then tap what it was."
      focus={input}
      close={close}
    >
      <form
        ref={form}
        className="finance-form"
        onSubmit={(event) => {
          event.preventDefault();
          setProblem('Now tap what it was.');
        }}
      >
        <Money label="Amount" name="amount" input={input} big />
        <Problem>{problem}</Problem>
        <div className="finance-choices">
          <button
            type="button"
            data-flow="in"
            onClick={(event) => save(event, 'in', 'Money in')}
          >
            Money in
          </button>
        </div>
        <fieldset className="finance-choices">
          <legend>Spent on</legend>
          {spendLabels.map((label) => (
            <button
              key={label}
              type="button"
              onClick={(event) => save(event, 'spent', label)}
            >
              {label}
            </button>
          ))}
        </fieldset>
        {open.length > 0 && (
          <fieldset className="finance-choices">
            <legend>Paid a debt</legend>
            {open.map((debt) => (
              <button
                key={debt.id}
                type="button"
                onClick={(event) => save(event, 'debt', debt.name, debt)}
              >
                {debt.name}
              </button>
            ))}
          </fieldset>
        )}
        <label className="finance-date">
          Date
          <input type="date" name="date" defaultValue={today} max={today} />
        </label>
      </form>
    </PanelShell>
  );
}

/** Records a payment, or says why it can't. */
function payDebt(
  debt: Debt,
  amount: number,
  entries: Entry[],
  date: string,
  origin: Origin,
) {
  const left = debtLeft(debt, entries);
  if (amount > left)
    return 'Only ' + peso(left) + ' is left on ' + debt.name + '.';
  const over = amount === left;
  void record(
    newEntry('debt', amount, debt.name, date, { debtId: debt.id }),
    over ? debt.name + ' is paid off' : peso(amount) + ' paid on ' + debt.name,
    over ? 'milestone' : 'win',
    over ? 'Paid off' : peso(amount),
    origin,
  );
  return '';
}

function PayPanel({
  debt,
  entries,
  today,
  close,
}: {
  debt: Debt;
  entries: Entry[];
  today: string;
  close: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState('');
  const left = debtLeft(debt, entries);
  const due = debtDue(debt, entries, monthOf(today));
  return (
    <PanelShell
      title={'Pay ' + debt.name}
      note={peso(left) + ' left.'}
      focus={input}
      close={close}
    >
      <form
        className="finance-form"
        onSubmit={(event) => {
          event.preventDefault();
          const amount = readAmount(
            new FormData(event.currentTarget).get('amount'),
          );
          const wrong = amount
            ? payDebt(debt, amount, entries, today, undefined)
            : 'Type how much you paid.';
          if (wrong) setProblem(wrong);
          else close();
        }}
      >
        <Money
          label="How much did you pay?"
          name="amount"
          value={due || Math.min(left, debt.monthly ?? left)}
          input={input}
          big
        />
        <Problem>{problem}</Problem>
        <button type="submit" className="finance-button">
          I paid this
        </button>
      </form>
    </PanelShell>
  );
}

function DebtPanel({
  debt,
  entries,
  close,
}: {
  debt?: Debt;
  entries: Entry[];
  close: () => void;
}) {
  const name = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState('');
  const paid = debt ? debtPaid(debt, entries) : 0;
  const left = debt ? debtLeft(debt, entries) : null;

  function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const owed = readAmount(fields.get('left'));
    // A paid-off debt can still be renamed without owing something again.
    const nothing = Boolean(debt) && !left && !fields.get('left');
    if (!owed && !nothing) {
      setProblem('Enter how much you still owe.');
      return;
    }
    const row = cleanFinance('debts', {
      name: fields.get('name'),
      amount: nothing
        ? debt!.amount
        : (Math.round(owed! * 100) + Math.round(paid * 100)) / 100,
      monthly: fields.get('monthly'),
      interest: fields.get('interest'),
    });
    if (typeof row === 'string') {
      setProblem(row);
      return;
    }
    close();
    void change('debts', {
      id: debt?.id ?? crypto.randomUUID(),
      createdAt: debt?.createdAt ?? new Date().toISOString(),
      name: row.name as string,
      amount: row.amount as number,
      monthly: row.monthly as number | null,
      interest: row.interest as number | null,
    });
    coastCue('save');
  }

  return (
    <PanelShell
      title={debt ? debt.name : 'Add a debt'}
      focus={name}
      close={close}
    >
      <form className="finance-form" onSubmit={save}>
        <label className="finance-field">
          <span>Who or what is it for?</span>
          <input
            ref={name}
            name="name"
            maxLength={60}
            autoComplete="off"
            placeholder="Credit card"
            defaultValue={debt?.name}
          />
        </label>
        <Money
          label="How much do you still owe?"
          name="left"
          value={left || null}
        />
        <Money
          label="Monthly payment"
          hint="if you have one"
          name="monthly"
          value={debt?.monthly}
        />
        <details className="finance-more" open={Boolean(debt?.interest)}>
          <summary>It has interest</summary>
          <label className="finance-field">
            <span>
              Percent a month <small>used for the debt-free month only</small>
            </span>
            <input
              name="interest"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              defaultValue={debt?.interest ?? ''}
            />
          </label>
          <p className="finance-note">
            It isn’t added to what you owe. When a statement comes, update the
            amount above.
          </p>
        </details>
        <Problem>{problem}</Problem>
        <button type="submit" className="finance-button">
          {debt ? 'Save' : 'Add debt'}
        </button>
        {debt && (
          <RemoveButton
            table="debts"
            id={debt.id}
            name={debt.name}
            close={close}
          />
        )}
      </form>
    </PanelShell>
  );
}

function BillPanel({
  bill,
  bills,
  close,
}: {
  bill?: Bill;
  bills: Bill[];
  close: () => void;
}) {
  const nameInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(bill?.name ?? '');
  const [kind, setKind] = useState<BillKind>(bill?.kind ?? 'Bill');
  const [problem, setProblem] = useState('');
  const ideas = bill
    ? []
    : billIdeas.filter(
        ([idea]) =>
          !bills.some((each) => each.name.toLowerCase() === idea.toLowerCase()),
      );

  function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const row = cleanFinance('bills', {
      name,
      kind,
      amount: fields.get('amount'),
      dueDay: fields.get('dueDay'),
    });
    if (typeof row === 'string') {
      setProblem(row);
      return;
    }
    close();
    void change('bills', {
      id: bill?.id ?? crypto.randomUUID(),
      createdAt: bill?.createdAt ?? new Date().toISOString(),
      name: row.name as string,
      kind,
      amount: row.amount as number,
      dueDay: row.due_day as number | null,
    });
    coastCue('save');
  }

  return (
    <PanelShell
      title={bill ? bill.name : 'Add a bill or subscription'}
      focus={nameInput}
      close={close}
    >
      <form className="finance-form" onSubmit={save}>
        {ideas.length > 0 && !name && (
          <div className="finance-choices">
            {ideas.map(([idea, type]) => (
              <button
                key={idea}
                type="button"
                onClick={(event) => {
                  setName(idea);
                  setKind(type);
                  event.currentTarget.form
                    ?.querySelector<HTMLInputElement>('[name="amount"]')
                    ?.focus();
                }}
              >
                {idea}
              </button>
            ))}
          </div>
        )}
        <label className="finance-field">
          <span>What is it?</span>
          <input
            ref={nameInput}
            name="name"
            maxLength={60}
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <Money
          label="How much every month?"
          name="amount"
          value={bill?.amount}
        />
        <div className="finance-pair">
          <label className="finance-field">
            <span>
              Due on day <small>if it has one</small>
            </span>
            <input
              name="dueDay"
              inputMode="numeric"
              autoComplete="off"
              placeholder="1 to 31"
              defaultValue={bill?.dueDay ?? ''}
            />
          </label>
          <label className="finance-check">
            <input
              type="checkbox"
              checked={kind === 'Subscription'}
              onChange={(event) =>
                setKind(event.target.checked ? 'Subscription' : 'Bill')
              }
            />
            It’s a subscription
          </label>
        </div>
        <Problem>{problem}</Problem>
        <button type="submit" className="finance-button">
          {bill ? 'Save' : 'Add it'}
        </button>
        {bill && (
          <RemoveButton
            table="bills"
            id={bill.id}
            name={bill.name}
            close={close}
          />
        )}
      </form>
    </PanelShell>
  );
}

function EntryPanel({ entry, close }: { entry: Entry; close: () => void }) {
  const amount = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState('');
  const linked = entry.kind === 'debt' || entry.kind === 'bill';

  function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const row = cleanFinance('entries', {
      ...entry,
      amount: fields.get('amount'),
      date: fields.get('date'),
      label: linked ? entry.label : fields.get('label'),
    });
    if (typeof row === 'string') {
      setProblem(row);
      return;
    }
    close();
    void change('entries', {
      ...entry,
      amount: row.amount as number,
      date: row.entry_date as string,
      label: row.label as string,
    });
    coastCue('save');
  }

  return (
    <PanelShell title={entry.label} focus={amount} close={close}>
      <form className="finance-form" onSubmit={save}>
        <Money
          label="Amount"
          name="amount"
          value={entry.amount}
          input={amount}
        />
        {!linked && (
          <label className="finance-field">
            <span>What was it?</span>
            <input
              name="label"
              maxLength={60}
              autoComplete="off"
              defaultValue={entry.label}
            />
          </label>
        )}
        <label className="finance-field">
          <span>Date</span>
          <input type="date" name="date" defaultValue={entry.date} />
        </label>
        <Problem>{problem}</Problem>
        <button type="submit" className="finance-button">
          Save
        </button>
        <RemoveButton
          table="entries"
          id={entry.id}
          name={entry.label}
          close={close}
        />
      </form>
    </PanelShell>
  );
}

/** No "are you sure?" here, because Undo stays up for a few seconds. */
function RemoveButton({
  table,
  id,
  name,
  close,
}: {
  table: 'debts' | 'bills' | 'entries';
  id: string;
  name: string;
  close: () => void;
}) {
  return (
    <button
      type="button"
      className="finance-quiet finance-remove"
      onClick={() => {
        close();
        coastDelete(name + ' removed', name + ' is back', {
          ids: [id],
          url: '/api/finance/' + table + '/' + id,
          headers: financeHeaders,
          done: () => forgetFinance(table, id),
        });
      }}
    >
      Remove
    </button>
  );
}
