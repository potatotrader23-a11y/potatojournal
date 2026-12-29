'use client';

import { useMemo, useState, type PointerEvent } from 'react';

const width = 1000;
const height = 300;
const dayMs = 86400000;

function chartPoints(entries: { date: string; resultR: number }[]) {
  const start = Date.parse(entries[0].date) - dayMs;
  const end = Date.parse(entries[entries.length - 1].date);
  const x = (time: number) => ((time - start) / (end - start)) * width;
  let equity = 0;
  let peak = 0;
  let low = 0;
  const points = [{ x: 0, equity: 0, drawdown: 0 }];
  for (const entry of entries) {
    equity += entry.resultR;
    peak = Math.max(peak, equity);
    low = Math.min(low, equity);
    points.push({
      x: x(Date.parse(entry.date)),
      equity,
      drawdown: peak - equity,
    });
  }
  const interval = Math.max(1, (peak - low) / 4);
  const magnitude = 10 ** Math.floor(Math.log10(interval));
  const step =
    ([1, 2, 2.5, 5, 10].find((value) => value * magnitude >= interval) ?? 10) *
    magnitude;
  const minimum = Math.floor(low / step) * step;
  const maximum = Math.max(step, Math.ceil(peak / step) * step);
  const bottom = low < 0 && low > -step / 4 ? low - step / 25 : minimum;
  const y = (value: number) =>
    8 + ((maximum - value) / (maximum - bottom)) * (height - 16);
  const ticks = Array.from(
    { length: Math.round((maximum - minimum) / step) + 1 },
    (_, index) => minimum + index * step,
  ).filter((tick) => tick >= bottom);
  const firstYear = new Date(start + dayMs).getUTCFullYear();
  const yearCount = new Date(end).getUTCFullYear() - firstYear + 1;
  const yearStep = Math.ceil(yearCount / 5);
  const years = Array.from(
    { length: yearCount },
    (_, index) => firstYear + index,
  )
    .filter((_, index) => index % yearStep === 0)
    .map((year) => {
      const from = Math.max(start, Date.UTC(year, 0, 1));
      const through = Math.min(end, Date.UTC(year + yearStep, 0, 1));
      return {
        year,
        left: Math.min(
          96,
          Math.max(4, (x((from + through) / 2) / width) * 100),
        ),
      };
    });
  const line = points
    .map((point) => [point.x.toFixed(2), y(point.equity).toFixed(2)].join(','))
    .join(' ');
  return { points, ticks, years, line, y, peak };
}

export default function EquityCurve({
  entries,
  formatDate,
  formatR,
  title = 'Equity curve',
  showDrawdown = false,
}: {
  entries: { date: string; resultR: number }[];
  formatDate: (date: string) => string;
  formatR: (result: number) => string;
  title?: string;
  showDrawdown?: boolean;
}) {
  const chart = useMemo(() => chartPoints(entries), [entries]);
  const [cursor, setCursor] = useState<number | null>(null);
  const index = Math.min(cursor ?? entries.length, entries.length);
  const point = chart.points[index];
  const dateLabel = index ? formatDate(entries[index - 1].date) : 'Start';
  const detail =
    (index ? 'Trade ' + index + ' of ' + entries.length + ' · ' : '') +
    dateLabel +
    ' · Equity ' +
    formatR(point.equity) +
    ' · Drawdown ' +
    point.drawdown.toFixed(1) +
    'R';
  function inspectPointer(event: PointerEvent<HTMLInputElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - bounds.left) / bounds.width) * width;
    setCursor(
      chart.points.reduce(
        (closest, candidate, candidateIndex) =>
          Math.abs(candidate.x - position) <=
          Math.abs(chart.points[closest].x - position)
            ? candidateIndex
            : closest,
        0,
      ),
    );
  }
  return (
    <section className="overview-equity" aria-label={title}>
      <div className="overview-equity-plot">
        <div className="overview-y-axis" aria-hidden="true">
          {chart.ticks.map((tick) => (
            <span
              key={tick}
              style={{ top: (chart.y(tick) / height) * 100 + '%' }}
            >
              {tick}R
            </span>
          ))}
        </div>
        <div className="overview-plot-interaction">
          <input
            type="range"
            className="overview-equity-slider"
            aria-label="Inspect equity by trade"
            tabIndex={showDrawdown ? -1 : undefined}
            min={0}
            max={entries.length}
            value={index}
            aria-valuetext={detail}
            onChange={(event) => setCursor(event.currentTarget.valueAsNumber)}
            onPointerMove={(event) => {
              if (event.pointerType !== 'touch') inspectPointer(event);
            }}
            onPointerDown={(event) => {
              event.preventDefault();
              inspectPointer(event);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType !== 'touch') setCursor(null);
            }}
            onBlur={() => setCursor(null)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setCursor(null);
            }}
          />
          <svg
            viewBox={'0 0 ' + width + ' ' + height}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {chart.ticks.map((tick) => (
              <line
                className={
                  tick === 0 ? 'overview-zero-line' : 'overview-grid-line'
                }
                key={tick}
                x1={0}
                x2={width}
                y1={chart.y(tick)}
                y2={chart.y(tick)}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <polygon
              className="overview-equity-fill"
              points={
                '0,' +
                chart.y(0) +
                ' ' +
                chart.line +
                ' ' +
                width +
                ',' +
                chart.y(0)
              }
            />
            <polyline
              className="overview-equity-line"
              points={chart.line}
              strokeWidth={1.8}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              fill="none"
            />
            {cursor !== null && (
              <line
                className="overview-crosshair"
                x1={point.x}
                x2={point.x}
                y1={0}
                y2={height}
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
          <span
            className="overview-equity-dot"
            data-active={cursor !== null}
            style={{
              left: (point.x / width) * 100 + '%',
              top: (chart.y(point.equity) / height) * 100 + '%',
            }}
          />
        </div>
      </div>
      <div className="overview-x-axis" aria-hidden="true">
        {chart.years.map(({ year, left }) => (
          <span key={year} style={{ left: left + '%' }}>
            {year}
          </span>
        ))}
      </div>
      {cursor !== null && (
        <div className="overview-equity-detail">
          {detail} · Peak {formatR(chart.peak)}
        </div>
      )}
      {showDrawdown && (
        <>
          <div className="workspace-chart-position">
            <label>
              Trade position
              <input
                type="range"
                min={0}
                max={entries.length}
                value={index}
                aria-valuetext={detail}
                onChange={(event) =>
                  setCursor(event.currentTarget.valueAsNumber)
                }
                onBlur={() => setCursor(null)}
              />
            </label>
            <span>Peak {formatR(chart.peak)}</span>
          </div>
          <details className="workspace-drawdown">
            <summary>Drawdown chart</summary>
            <DrawdownPlot points={chart.points} />
          </details>
        </>
      )}
    </section>
  );
}

function DrawdownPlot({
  points,
}: {
  points: { x: number; drawdown: number }[];
}) {
  const max = Math.max(...points.map(({ drawdown }) => drawdown));
  const baseline = 2;
  const plotHeight = 50;
  const path = points
    .map(
      ({ x, drawdown }) =>
        x.toFixed(2) +
        ',' +
        (baseline + (drawdown / (max || 1)) * (plotHeight - baseline)).toFixed(
          2,
        ),
    )
    .join(' ');
  return (
    <figure aria-label="Distance below the previous equity peak over time">
      <svg
        viewBox={'0 0 ' + width + ' ' + plotHeight}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line
          x1={0}
          x2={width}
          y1={baseline}
          y2={baseline}
          stroke="var(--border)"
          vectorEffect="non-scaling-stroke"
        />
        <polygon
          points={'0,' + baseline + ' ' + path + ' ' + width + ',' + baseline}
          fill="var(--destructive)"
          fillOpacity={0.12}
        />
        <polyline
          points={path}
          fill="none"
          stroke="var(--destructive)"
          strokeWidth={1.4}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </figure>
  );
}
