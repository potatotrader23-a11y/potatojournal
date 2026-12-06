import type { ReactNode } from 'react';
import type { NewsExclusions } from '@/lib/news-research';
import {
  performanceSummary,
  sampleWarning,
  type ResearchTrade,
} from '@/lib/research';

export const inputClass =
  'min-h-10 w-full rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary';
export const cell = 'whitespace-nowrap px-3 py-2 text-left';
export const initialRules: NewsExclusions = {
  announcement: '',
  eventId: '',
  currencies: [],
  families: [],
  timing: [],
  officialOnly: true,
};
export const strategyLabels = {
  '5m': '5M',
  '15m': '15M',
  combined: 'Combined',
};
export const count = (n: number) => n.toLocaleString('en-US');

export function Panel({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid min-w-0 gap-1 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

export function Metrics({
  rows,
}: {
  rows: { label: string; trades: readonly ResearchTrade[] }[];
}) {
  const r = (value: number) => (value > 0 ? '+' : '') + value.toFixed(2) + 'R';
  return (
    <div
      className="overflow-x-auto rounded-md border border-border"
      aria-label="Performance metrics"
    >
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
          <tr>
            {[
              'Sample',
              'Trades',
              'Wins',
              'Losses',
              'Win rate',
              'Net R',
              'Expectancy',
              'Profit factor',
              'Max drawdown',
              'Longest loss streak',
            ].map((name) => (
              <th scope="col" className={cell} key={name}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, trades }) => {
            const s = performanceSummary(trades);
            const values = [
              count(s.count),
              count(s.wins),
              count(s.losses),
              s.winRate === null ? '—' : (s.winRate * 100).toFixed(1) + '%',
              s.count ? r(s.net) : '—',
              s.expectancy === null ? '—' : r(s.expectancy),
              s.profitFactor === null
                ? '—'
                : s.profitFactor === Infinity
                  ? '∞'
                  : s.profitFactor.toFixed(2),
              s.count ? s.maxDrawdown.toFixed(2) + 'R' : '—',
              s.count ? count(s.longestLosingStreak) : '—',
            ];
            return (
              <tr key={label} className="border-b last:border-b-0">
                <th scope="row" className={cell + ' font-medium'}>
                  {label}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {sampleWarning(s.count)}
                  </span>
                </th>
                {values.map((value, index) => (
                  <td key={index} className={cell}>
                    {value}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
