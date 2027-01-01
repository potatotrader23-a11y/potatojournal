// Spreadsheets with everything in an app, to keep somewhere safe.

import { debtLeft, type Bill, type Debt, type Entry } from './finance.ts';

export type BackupBacktest = {
  id: string;
  instrument: string;
  timeframe: string;
  resultR: number;
  backtestDate: string;
  createdAt: string;
  imageUrl: string | null;
  variables?: { journalSetup?: string | null } | null;
};

export type BackupTrade = {
  id: string;
  instrument: string;
  timeframe: string;
  tradeDate: string;
  tradeTime: string;
  direction: string;
  setup?: string | null;
  stopPips?: number | null;
  resultPips?: number | null;
  pnlUsd?: number | null;
  lotSize: number | null;
  resultR: number;
  maePips: number | null;
  notes: string;
  followedPlan?: boolean | null;
  imageUrl: string | null;
  postImageUrl: string | null;
  outcome: string | null;
  completedAt: string | null;
  createdAt: string;
};

const columns = [
  'Type',
  'Market',
  'Strategy',
  'Date',
  'London time',
  'Direction',
  'Outcome',
  'Result R',
  'Result pips',
  'Result USD',
  'Lots',
  'Stop pips',
  'MAE pips',
  'Setup',
  'Notes',
  'Followed plan',
  'Entry or chart screenshot',
  'Exit screenshot',
  'Saved at',
  'Closed at',
  'ID',
];

function cell(value: string | number | null | undefined) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  // A note that starts like a formula must stay text when a spreadsheet opens it.
  const safe = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return /[",\r\n]/.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe;
}

function sheet(rows: (string | number | null | undefined)[][]) {
  // The mark at the start tells Excel to read accents and symbols correctly.
  return (
    '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
  );
}

export function backupCsv(backtests: BackupBacktest[], trades: BackupTrade[]) {
  const rows = [
    ...trades.map((trade) => ({
      at: trade.tradeDate + trade.tradeTime,
      cells: [
        'Live trade',
        trade.instrument,
        trade.timeframe,
        trade.tradeDate,
        trade.tradeTime,
        trade.direction,
        trade.outcome ?? 'Open',
        trade.outcome === null ? null : trade.resultR,
        trade.resultPips,
        trade.pnlUsd,
        trade.lotSize,
        trade.stopPips,
        trade.maePips,
        trade.setup,
        trade.notes,
        trade.followedPlan == null ? null : trade.followedPlan ? 'Yes' : 'No',
        trade.imageUrl ? 'Yes' : 'No',
        trade.postImageUrl ? 'Yes' : 'No',
        trade.createdAt,
        trade.completedAt,
        trade.id,
      ],
    })),
    ...backtests.map((entry) => ({
      at: entry.backtestDate,
      cells: [
        'Backtest',
        entry.instrument,
        entry.timeframe,
        entry.backtestDate,
        null,
        null,
        entry.resultR > 0 ? 'Win' : entry.resultR < 0 ? 'Loss' : 'Breakeven',
        entry.resultR,
        null,
        null,
        null,
        null,
        null,
        entry.variables?.journalSetup,
        null,
        null,
        entry.imageUrl ? 'Yes' : 'No',
        null,
        entry.createdAt,
        null,
        entry.id,
      ],
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return sheet([columns, ...rows.map(({ cells }) => cells)]);
}

/** Potato Finance: debts and bills first, then every entry by date. */
export function financeCsv(debts: Debt[], bills: Bill[], entries: Entry[]) {
  const kinds = {
    in: 'Money in',
    spent: 'Spent',
    bill: 'Bill paid',
    debt: 'Debt payment',
  };
  return sheet([
    [
      'Type',
      'Name',
      'Date',
      'Amount PHP',
      'Still owed PHP',
      'Monthly payment PHP',
      'Interest % a month',
      'Due day',
      'ID',
    ],
    ...debts.map((debt) => [
      'Debt',
      debt.name,
      null,
      debt.amount,
      debtLeft(debt, entries),
      debt.monthly,
      debt.interest,
      null,
      debt.id,
    ]),
    ...bills.map((bill) => [
      bill.kind,
      bill.name,
      null,
      bill.amount,
      null,
      null,
      null,
      bill.dueDay,
      bill.id,
    ]),
    ...entries
      .toSorted((a, b) => a.date.localeCompare(b.date))
      .map((entry) => [
        kinds[entry.kind],
        entry.label,
        entry.date,
        entry.amount,
        null,
        null,
        null,
        null,
        entry.id,
      ]),
  ]);
}
