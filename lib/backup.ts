// One spreadsheet with every backtest and live trade.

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
        entry.imageUrl ? 'Yes' : 'No',
        null,
        entry.createdAt,
        null,
        entry.id,
      ],
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  // The mark at the start tells Excel to read accents and symbols correctly.
  return (
    '\uFEFF' +
    [columns, ...rows.map(({ cells }) => cells)]
      .map((row) => row.map(cell).join(','))
      .join('\r\n') +
    '\r\n'
  );
}
