'use client';

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import { CoastVehicle } from './coast/art';
import { CoastIcon } from './coast/icons';
import { keepRound } from './coast/sky';
import { CoastWaterArt } from './coast/water';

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
  const waterFill = useId();
  const plot = useRef<SVGSVGElement>(null);
  useEffect(
    () => (plot.current ? keepRound(plot.current, width, height) : undefined),
    [],
  );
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
        <div
          className="overview-plot-interaction"
          style={{
            ['--coast-water-fill' as string]: 'url(#' + waterFill + ')',
          }}
        >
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
            ref={plot}
            viewBox={'0 0 ' + width + ' ' + height}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={waterFill} x2="0" y2="1">
                <stop stopColor="#18b9bf" stopOpacity=".86" />
                <stop offset=".58" stopColor="#3a49a8" stopOpacity=".9" />
                <stop offset="1" stopColor="#1f1040" />
              </linearGradient>
            </defs>
            <circle
              className="coast-water-art coast-plot-sun coast-only"
              cx="225"
              cy="42"
              r="17"
              fill="#ffe480"
            />
            <rect
              className="coast-water-art coast-only"
              y={chart.y(0)}
              width={width}
              height={Math.max(0, height - chart.y(0))}
              fill="#22397f"
            />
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
            <CoastWaterArt />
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
          <span
            className="coast-chart-vehicle coast-only"
            aria-hidden="true"
            style={{
              left: (point.x / width) * 100 + '%',
              top: (chart.y(point.equity) / height) * 100 + '%',
            }}
          >
            <svg className="coast-car" viewBox="-58 -32 116 48">
              <CoastVehicle name="car" />
            </svg>
            <svg className="coast-speedboat" viewBox="-65 -34 132 49">
              <CoastVehicle name="boat" />
            </svg>
            <svg className="coast-sailboat" viewBox="-49 -67 98 81">
              <CoastVehicle name="sail" />
            </svg>
            <svg className="coast-ferry" viewBox="-60 -45 120 61">
              <CoastVehicle name="ferry" />
            </svg>
          </span>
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
            <summary>
              <CoastIcon name="Drawdown" /> Drawdown chart
            </summary>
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
  const deepest = points.reduce((max, point) =>
    point.drawdown > max.drawdown ? point : max,
  );
  const max = deepest.drawdown;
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
    <figure
      className="coast-depth-chart"
      aria-label="Distance below the previous equity peak over time"
    >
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
          className="coast-depth-fill"
          fill="var(--destructive)"
          fillOpacity={0.12}
        />
        <polyline
          className="coast-depth-outline"
          points={path}
          fill="none"
          stroke="var(--destructive)"
          strokeWidth={1.4}
          vectorEffect="non-scaling-stroke"
        />
        <CoastWaterArt depth />
      </svg>
      {max > 0 && (
        <span
          aria-hidden="true"
          className="coast-anchor coast-only"
          style={{
            left: `clamp(24px, ${(deepest.x / width) * 100}%, calc(100% - 20px))`,
          }}
        >
          <CoastIcon name="Drawdown" />
        </span>
      )}
    </figure>
  );
}
