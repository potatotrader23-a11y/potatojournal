import {
  billKinds,
  entryKinds,
  readAmount,
  type Bill,
  type Debt,
  type Entry,
} from './finance.ts';

// Turns what the browser sends into safe rows, and rows back into entries.

export const financeTables = {
  debts: 'finance_debts',
  bills: 'finance_bills',
  entries: 'finance_entries',
} as const;
export type FinanceTable = keyof typeof financeTables;

type Row = Record<string, unknown>;

export const isFinanceTable = (value: string): value is FinanceTable =>
  Object.hasOwn(financeTables, value);

export const isId = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const cleanName = (value: unknown) => {
  const name = typeof value === 'string' ? value.trim() : '';
  return name && name.length <= 60 ? name : null;
};

export const cleanFinanceDate = (value: unknown) => {
  if (typeof value !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(value))
    return null;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.valueOf()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : null;
};

const empty = (value: unknown) =>
  value === null || value === undefined || value === '';

/** A row ready to save, or a sentence saying what to fix. */
export function cleanFinance(table: FinanceTable, body: Row): Row | string {
  const amount = readAmount(body.amount);
  if (!amount) return 'Enter an amount above zero.';
  if (table === 'entries') {
    const date = cleanFinanceDate(body.date);
    const label = cleanName(body.label);
    const kind = entryKinds.find((each) => each === body.kind);
    if (!date) return 'Choose a valid date.';
    if (!label) return 'Say what it was, in 60 characters or fewer.';
    if (!kind) return 'Choose what it was.';
    if (!empty(body.debtId) && (kind !== 'debt' || !isId(body.debtId)))
      return 'That debt was not found.';
    if (!empty(body.billId) && (kind !== 'bill' || !isId(body.billId)))
      return 'That bill was not found.';
    return {
      amount,
      entry_date: date,
      label,
      kind,
      debt_id: body.debtId || null,
      bill_id: body.billId || null,
    };
  }
  const name = cleanName(body.name);
  if (!name) return 'Enter a name of 60 characters or fewer.';
  if (table === 'debts') {
    const monthly = empty(body.monthly) ? null : readAmount(body.monthly);
    if (!empty(body.monthly) && !monthly)
      return 'Enter a monthly payment above zero, or leave it empty.';
    const interest = empty(body.interest) ? null : readAmount(body.interest);
    if (!empty(body.interest) && (!interest || interest > 100))
      return 'Enter interest between 0 and 100, or leave it empty.';
    return { name, amount, monthly, interest };
  }
  const kind = billKinds.find((each) => each === body.kind);
  const day = empty(body.dueDay) ? null : Number(body.dueDay);
  if (!kind) return 'Choose bill or subscription.';
  if (day !== null && (!Number.isInteger(day) || day < 1 || day > 31))
    return 'Choose a day from 1 to 31, or leave it empty.';
  return { name, amount, kind, due_day: day };
}

const number = (value: unknown) => (value === null ? null : Number(value));

export const readDebt = (row: Row): Debt => ({
  id: String(row.id),
  name: String(row.name),
  amount: Number(row.amount),
  monthly: number(row.monthly ?? null),
  interest: number(row.interest ?? null),
  createdAt: String(row.created_at),
});

export const readBill = (row: Row): Bill => ({
  id: String(row.id),
  name: String(row.name),
  kind: row.kind === 'Subscription' ? 'Subscription' : 'Bill',
  amount: Number(row.amount),
  dueDay: number(row.due_day ?? null),
  createdAt: String(row.created_at),
});

export const readEntry = (row: Row): Entry => ({
  id: String(row.id),
  date: String(row.entry_date),
  kind: entryKinds.find((each) => each === row.kind) ?? 'spent',
  amount: Number(row.amount),
  label: String(row.label),
  debtId: isId(row.debt_id) ? row.debt_id : null,
  billId: isId(row.bill_id) ? row.bill_id : null,
  createdAt: String(row.created_at),
});
