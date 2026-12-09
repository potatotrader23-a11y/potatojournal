'use client';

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
import type { strategySeries } from '@/lib/journal-analytics';

type SeriesKey = 'five' | 'fifteen' | 'combined';
const dateLabel = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export default function StrategyEquityChart({
  points,
  dates,
  lines,
  visible,
}: {
  points: ReturnType<typeof strategySeries>;
  dates: string[];
  lines: readonly { key: SeriesKey; name: string; color: string }[];
  visible: Record<SeriesKey, boolean>;
}) {
  return (
    <div className="strategy-plot min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ResearchLineChart
          data={points}
          margin={{ right: 12, top: 8 }}
          accessibilityLayer
        >
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="entry"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            minTickGap={40}
            tickFormatter={(entry) => Number(entry).toLocaleString()}
          />
          <YAxis
            width={48}
            tickCount={5}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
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
              return index > 0 && dates[index - 1]
                ? `Entry ${index} of ${dates.length} · ${dateLabel.format(new Date(dates[index - 1] + 'T00:00:00Z'))}`
                : 'Start';
            }}
            formatter={(value) => {
              const amount = Number(value);
              return `${amount > 0 ? '+' : ''}${amount.toFixed(1)}R`;
            }}
            contentStyle={{
              background: 'var(--popover)',
              borderColor: 'var(--border)',
              borderRadius: 8,
              color: 'var(--foreground)',
            }}
          />
          {lines.map(
            ({ key, name, color }) =>
              visible[key] && (
                <Line
                  key={key}
                  type="linear"
                  dataKey={key}
                  name={name}
                  stroke={color}
                  strokeWidth={key === 'combined' ? 2.5 : 1.6}
                  dot={false}
                  isAnimationActive={false}
                />
              ),
          )}
        </ResearchLineChart>
      </ResponsiveContainer>
    </div>
  );
}
