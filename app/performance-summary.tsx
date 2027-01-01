import type { performanceStats } from '@/lib/journal-analytics';
import { CoastCount } from './coast/motion';

export default function PerformanceSummary({
  stats,
  winRate,
  formatR,
  extra = [],
}: {
  stats: ReturnType<typeof performanceStats> | null;
  winRate: number | null;
  formatR: (value: number, digits?: number) => string;
  extra?: { label: string; value: string }[];
}) {
  const metrics = [
    {
      label: 'Win rate',
      value: winRate === null ? '—' : winRate.toFixed(1) + '%',
    },
    {
      label: 'Expectancy',
      value: stats?.expectancy == null ? '—' : formatR(stats.expectancy, 2),
    },
    {
      label: 'Max drawdown',
      value: stats === null ? '—' : stats.maxDrawdown.toFixed(1) + 'R',
    },
    ...extra,
  ];
  return (
    <div>
      <p className="overview-net-label">Net R</p>
      <p className="overview-net">
        <CoastCount>{stats === null ? '—' : formatR(stats.net)}</CoastCount>
      </p>
      <dl className="overview-metrics" data-count={metrics.length}>
        {metrics.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <CoastCount>{value}</CoastCount>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
