// The sums behind Potato Finance. Everything is added in centavos, so totals
// never pick up rounding errors.

export const spendLabels = [
  'Food',
  'Transport',
  'Home',
  'Health',
  'Fun',
  'Other',
] as const;
export const billKinds = ['Bill', 'Subscription'] as const;
export const entryKinds = ['in', 'spent', 'bill', 'debt'] as const;
export const largestAmount = 999_999_999.99;

export type BillKind = (typeof billKinds)[number];
export type EntryKind = (typeof entryKinds)[number];
export type Debt = {
  id: string;
  name: string;
  /** What is owed once every recorded payment is added back. */
  amount: number;
  monthly: number | null;
  /** Percent a month. Used for the date only, never added to the balance. */
  interest: number | null;
  createdAt: string;
};
export type Bill = {
  id: string;
  name: string;
  kind: BillKind;
  amount: number;
  dueDay: number | null;
  createdAt: string;
};
export type Entry = {
  id: string;
  date: string;
  kind: EntryKind;
  amount: number;
  label: string;
  debtId: string | null;
  billId: string | null;
  createdAt: string;
};

const cents = (amount: number) => Math.round(amount * 100);
const total = (amounts: number[]) =>
  amounts.reduce((sum, amount) => sum + cents(amount), 0) / 100;
const minus = (a: number, b: number) => (cents(a) - cents(b)) / 100;

export const monthOf = (date: string) => date.slice(0, 7);

export function addMonths(month: string, count: number) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + count;
  return (
    String(Math.floor(index / 12)).padStart(4, '0') +
    '-' +
    String((index % 12) + 1).padStart(2, '0')
  );
}

export function monthName(month: string, year = true) {
  return new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    ...(year ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(month + '-01T00:00:00Z'));
}

export function peso(amount: number) {
  const whole = cents(amount) % 100 === 0;
  return (
    (amount < 0 ? '-' : '') +
    '₱' +
    Math.abs(amount).toLocaleString('en-PH', {
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

/** Reads what was typed: "₱1,250.50" is 1250.5. Anything unclear is null. */
export function readAmount(value: unknown) {
  const text =
    typeof value === 'number'
      ? String(value)
      : typeof value === 'string'
        ? value.replace(/[₱,\s]/g, '')
        : '';
  if (!/^\d{1,9}(\.\d{1,2})?$|^\.\d{1,2}$/.test(text)) return null;
  const amount = Number(text);
  return amount > 0 && amount <= largestAmount ? amount : null;
}

const paidOn = (debt: Debt, entries: Entry[], month?: string) =>
  total(
    entries
      .filter(
        ({ debtId, date }) =>
          debtId === debt.id && (!month || monthOf(date) === month),
      )
      .map(({ amount }) => amount),
  );

export const debtPaid = (debt: Debt, entries: Entry[]) => paidOn(debt, entries);

export const debtLeft = (debt: Debt, entries: Entry[]) =>
  Math.max(0, minus(debt.amount, paidOn(debt, entries)));

/** What is still planned for a debt this month, after what was already paid. */
export function debtDue(debt: Debt, entries: Entry[], month: string) {
  if (!debt.monthly) return 0;
  const paid = paidOn(debt, entries, month);
  const left = debtLeft(debt, entries);
  return Math.max(0, Math.min(left, minus(debt.monthly, paid)));
}

export const billPayment = (bill: Bill, entries: Entry[], month: string) =>
  entries.find(
    ({ billId, date }) => billId === bill.id && monthOf(date) === month,
  );

const moneyIn = (entries: Entry[]) =>
  total(
    entries.filter(({ kind }) => kind === 'in').map(({ amount }) => amount),
  );
const moneyOut = (entries: Entry[]) =>
  total(
    entries.filter(({ kind }) => kind !== 'in').map(({ amount }) => amount),
  );

/**
 * Money left at the end of earlier months. A month that ended short starts the
 * next one at zero, because that money came from somewhere that was not logged.
 */
export function carriedInto(month: string, entries: Entry[]) {
  const months = [
    ...new Set(
      entries.map(({ date }) => monthOf(date)).filter((each) => each < month),
    ),
  ].sort();
  return months.reduce((carried, each) => {
    const own = entries.filter(({ date }) => monthOf(date) === each);
    return Math.max(0, minus(total([carried, moneyIn(own)]), moneyOut(own)));
  }, 0);
}

export function monthSummary(
  month: string,
  debts: Debt[],
  bills: Bill[],
  entries: Entry[],
) {
  const own = entries.filter(({ date }) => monthOf(date) === month);
  const carried = carriedInto(month, entries);
  const income = moneyIn(own);
  const out = moneyOut(own);
  const billsLeft = total(
    bills
      .filter((bill) => !billPayment(bill, entries, month))
      .map(({ amount }) => amount),
  );
  const debtsLeft = total(debts.map((debt) => debtDue(debt, entries, month)));
  const available = total([carried, income]);
  const needed = total([out, billsLeft, debtsLeft]);
  return {
    carried,
    income,
    out,
    billsLeft,
    debtsLeft,
    available,
    needed,
    extra: minus(available, needed),
  };
}

/**
 * A debt's monthly payment: the planned one, or the average actually paid over
 * the last three months when there is no plan.
 */
export function debtPace(debt: Debt, entries: Entry[], month: string) {
  if (debt.monthly) return { amount: debt.monthly, planned: true };
  const first = addMonths(month, -2);
  const recent = entries.filter(
    ({ debtId, date }) =>
      debtId === debt.id && monthOf(date) >= first && monthOf(date) <= month,
  );
  if (!recent.length) return { amount: 0, planned: false };
  const months = [first, addMonths(month, -1), month];
  const started = months.findIndex((each) =>
    recent.some(({ date }) => monthOf(date) === each),
  );
  return {
    amount: total(recent.map(({ amount }) => amount)) / (3 - started),
    planned: false,
  };
}

const longest = 600;

/**
 * Walks the debts forward a month at a time. `more` is extra money every month,
 * given to the smallest debt first. A debt that never ends is null.
 */
export function debtEnds(
  debts: Debt[],
  entries: Entry[],
  month: string,
  more = 0,
) {
  const dueNow = (id: string, pace: number) => {
    const debt = debts.find((each) => each.id === id)!;
    return debt.monthly
      ? debtDue(debt, entries, month)
      : Math.max(0, minus(pace, paidOn(debt, entries, month)));
  };
  const open = debts
    .map((debt) => ({
      id: debt.id,
      left: debtLeft(debt, entries),
      rate: (debt.interest ?? 0) / 100,
      pace: debtPace(debt, entries, month),
      end: null as string | null,
    }))
    .map((debt) => ({ ...debt, now: dueNow(debt.id, debt.pace.amount) }))
    .filter(({ left }) => left > 0);
  for (let step = 0; step <= longest; step += 1) {
    const at = addMonths(month, step);
    let pool = more;
    for (const debt of open) {
      if (debt.end) continue;
      // This month only what is still planned, so nothing is counted twice.
      if (step) debt.left *= 1 + debt.rate;
      debt.left -= step ? debt.pace.amount : debt.now;
    }
    for (const debt of open
      .filter(({ end, left }) => !end && left > 0.004)
      .sort((a, b) => a.left - b.left)) {
      const extra = Math.min(pool, debt.left);
      debt.left -= extra;
      pool -= extra;
    }
    for (const debt of open) if (!debt.end && debt.left <= 0.004) debt.end = at;
    if (open.every(({ end }) => end)) break;
  }
  return new Map(open.map(({ id, end }) => [id, end]));
}

/** The month the last debt ends, or null while one of them has no end yet. */
export function freeFrom(ends: Map<string, string | null>) {
  const months = [...ends.values()];
  if (!months.length || months.includes(null)) return null;
  return (months as string[]).reduce((last, each) =>
    each > last ? each : last,
  );
}

export function monthsBetween(from: string, to: string) {
  const index = (month: string) => {
    const [year, number] = month.split('-').map(Number);
    return year * 12 + number;
  };
  return index(to) - index(from);
}

export function monthlyTotals(entries: Entry[], last: string, count = 6) {
  return Array.from({ length: count }, (_, index) => {
    const month = addMonths(last, index - count + 1);
    const own = entries.filter(({ date }) => monthOf(date) === month);
    const income = moneyIn(own);
    const out = moneyOut(own);
    return { month, income, out, net: minus(income, out) };
  });
}

/** Where a month's money went, largest first. */
export function spendingGroups(entries: Entry[], bills: Bill[], month: string) {
  const groups = new Map<string, number[]>();
  for (const entry of entries) {
    if (entry.kind === 'in' || monthOf(entry.date) !== month) continue;
    const name =
      entry.kind === 'debt'
        ? 'Debt payments'
        : entry.kind === 'bill'
          ? bills.find(({ id }) => id === entry.billId)?.kind === 'Subscription'
            ? 'Subscriptions'
            : 'Bills'
          : (spendLabels as readonly string[]).includes(entry.label)
            ? entry.label
            : 'Other';
    groups.set(name, [...(groups.get(name) ?? []), entry.amount]);
  }
  return [...groups]
    .map(([name, amounts]) => ({ name, amount: total(amounts) }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
}

export const billsTotal = (bills: Bill[], kind?: BillKind) =>
  total(
    bills
      .filter((bill) => !kind || bill.kind === kind)
      .map(({ amount }) => amount),
  );

function ordinal(day: number) {
  const tens = day % 100;
  const ending =
    tens > 10 && tens < 14
      ? 'th'
      : (['th', 'st', 'nd', 'rd'][day % 10] ?? 'th');
  return day + ending;
}

export function dueText(dueDay: number | null, today: string) {
  if (!dueDay) return 'Every month';
  const [year, month, day] = today.split('-').map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const due = Math.min(dueDay, last);
  if (due === day) return 'Due today';
  if (due === day + 1) return 'Due tomorrow';
  return (due < day ? 'Was due on the ' : 'Due on the ') + ordinal(due);
}
