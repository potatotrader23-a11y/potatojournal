'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { milestonePoints } from '@/lib/milestones';

import { CoastLife } from './coast/life';

import { coastStill, observeCoastFrames } from './coast/clock';
import { keepRound } from './coast/sky';

const width = 1440;

const height = 460;

const horizon = 364;

type RoadDay = {
  date: string;
  result: number;
  total: number;
  weatherR?: number;
};

function buildings() {
  return Array.from({ length: 48 }, (_, index) => ({
    x: index * 34 - 38,

    width: 23 + ((index * 31) % 27),

    height: 15 + ((index * 47) % 109),

    rear: (index * 13) % 5 < 2,
  }));
}

const skyline = buildings();

function Skyline({ line = horizon }: { line?: number }) {
  return (
    <>
      {skyline.map((building, index) => (
        <g
          key={building.x}

          transform={
            'translate(' + building.x + ' ' + (line - building.height) + ')'
          }
        >
          <path
            d={
              'M0 ' +
              building.height +
              'V0H' +
              building.width +
              'V' +
              building.height +
              'Z'
            }

            fill={building.rear ? '#71326f' : '#392064'}
          />
          {!building.rear &&
            Array.from(
              { length: Math.floor(building.height / 11) },

              (_, floor) =>
                Array.from({ length: 3 }, (_, column) =>
                  (column * 11 + floor * 3 + index) % 7 < 3 ? (
                    <rect
                      key={floor * 3 + column}

                      x={5 + column * 6}

                      y={8 + floor * 10}

                      width="1.7"

                      height="2.4"

                      rx=".3"

                      fill={column === 1 ? '#f6ae79' : '#cba599'}

                      opacity=".82"
                    />
                  ) : null,
                ),
            )}
        </g>
      ))}
    </>
  );
}

function Palm({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g
      transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'}

      fill="#21113e"
    >
      <path d="M-12 126C-9 81 0 28 14-5L19-4C9 34 1 88 1 126Z" />
      <path d="M16 0C-5-27-30-33-58-26C-41-22-23-18-6-10C-24-12-38-7-48 1C-24-5-4-3 16 3C-10 0-31 6-43 22C-21 13-1 8 16 5C1 12-8 26-10 42C0 30 10 17 19 5C17 19 19 29 26 39C25 28 25 16 23 6C36 12 48 24 51 38C56 24 49 9 24 3C46 2 60 7 75 18C68 2 52-6 24 0C42-11 58-11 77-7C62-24 42-18 21-4C25-23 22-35 12-48C10-25 12-9 16 0Z" />
    </g>
  );
}

function Car({ x, y }: { x: number; y: number }) {
  return (
    <g transform={'translate(' + x + ' ' + (y - 7) + ')'} aria-hidden="true">
      <path d="M16 2 69-8 67 9 16 7Z" fill="#ffefb7" opacity=".19" />
      <path
        d="M-16 4V0L-10-2-4-8H7L13-3 18 0V5H-16Z"

        fill="#ff6199"

        stroke="#2b183f"

        strokeWidth="1.5"
      />
      <path d="M-7-3-3-6H3V-3ZM5-6H7L11-3H5Z" fill="#402268" />
      <circle cx="-9" cy="4" r="3.65" fill="#21123a" stroke="#f9bab3" />
      <circle cx="10" cy="4" r="3.65" fill="#21123a" stroke="#f9bab3" />
      <path d="M15 1h3" stroke="#ffecb6" strokeWidth="2" />
    </g>
  );
}

export function SignInRoad() {
  return (
    <div className="causeway-sign-landscape" aria-hidden="true">
      <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMid slice">
        <path d="M593 206a127 127 0 0 1 254 0Z" fill="#ffe28f" />
        <path d="M0 206H1440V420H0Z" fill="#267bba" opacity=".52" />
        <Skyline line={206} />
        <path
          d="M715 206H725L1325 420H115Z"

          fill="#2b1855"

          stroke="#ffe58d"

          strokeWidth="2"
        />
        {Array.from({ length: 10 }, (_, index) => {
          const depth = ((index + 1) / 10) ** 2;

          const y = 205 + 184 * depth;

          const spread = 10 + 505 * depth;

          const pole = 5 + 104 * depth;

          return (
            <g key={index}>
              <path
                d={
                  'M' +
                  (720 - spread) +
                  ' ' +
                  y +
                  'v-' +
                  pole +
                  'h' +
                  pole / 3 +
                  'M' +
                  (720 + spread) +
                  ' ' +
                  y +
                  'v-' +
                  pole +
                  'h-' +
                  pole / 3
                }

                fill="none"

                stroke="#271142"

                strokeWidth={1 + depth * 4}
              />
              <circle
                cx={720 - spread + pole / 3}

                cy={y - pole}

                r={1 + depth * 4}

                fill="#fff2b4"
              />
              <circle
                cx={720 + spread - pole / 3}

                cy={y - pole}

                r={1 + depth * 4}

                fill="#fff2b4"
              />
              <path
                d={'M720 ' + y + 'v' + (1 + depth * 9)}

                stroke="#ffdf83"

                strokeWidth={1 + depth * 3}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function CausewayRoad({
  days,

  starting,

  format,

  formatChange,

  replay,
  onReplayEnd,

  coast = false,
  inR = false,
}: {
  days: RoadDay[];

  starting: number;

  format: (value: number) => string;

  formatChange: (value: number) => string;

  replay: number;
  onReplayEnd: () => void;

  coast?: boolean;

  /** The totals are in R, so 50R milestones make sense. */
  inR?: boolean;
}) {
  const reactId = useId();

  const reflectionId = 'water-' + reactId.replace(/[^a-z0-9_-]/gi, '');

  const [cursor, setCursor] = useState<number | null>(null);

  const replayFrame = useRef(0);

  const replayStop = useRef<(() => void) | null>(null);

  const roadRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<SVGSVGElement>(null);
  useEffect(
    () =>
      coast && sceneRef.current
        ? keepRound(sceneRef.current, width, height)
        : undefined,
    [coast],
  );

  const stop = days.length;

  const values = [starting, ...days.map(({ total }) => total)];

  const low = Math.min(...values);

  const high = Math.max(...values);

  const range = high - low;

  const points = values.map((value, index) => ({
    x: 44 + (index / Math.max(stop, 1)) * (width - 122),

    y: range ? 105 + ((high - value) / range) * 174 : 262,
  }));

  if (points.length === 1) points.push({ x: width - 78, y: 262 });

  const current = Math.min(cursor ?? stop, stop);

  const point = points[stop ? current : 1];

  const day = days[current - 1];

  const road = points.reduce((path, next, index) => {
    if (index === 0) return 'M0 ' + next.y + 'H' + next.x;

    const last = points[index - 1];

    const control = (last.x + next.x) / 2;

    return (
      path +
      'C' +
      control +
      ' ' +
      last.y +
      ' ' +
      control +
      ' ' +
      next.y +
      ' ' +
      next.x +
      ' ' +
      next.y
    );
  }, '');

  const milestones = coast && inR ? milestonePoints(values) : [];
  const passed = milestones.some(({ index }) => index === current);
  const peak =
    current > 0 &&
    values[current] === Math.max(...values.slice(0, current + 1)) &&
    values[current] > values[current - 1];
  const spot = {
    id: current,
    x: point.x / width,
    y: point.y / height,
    win: (day?.result ?? 0) > 0,
    cheer: (passed ? 2 : peak ? 1 : 0) as 0 | 1 | 2,
  };

  const spansYears =
    days[0]?.date.slice(0, 4) !== days.at(-1)?.date.slice(0, 4);

  const selectedDate = day
    ? new Intl.DateTimeFormat('en', {
        month: 'short',

        day: 'numeric',

        year: spansYears ? '2-digit' : undefined,

        timeZone: 'UTC',
      }).format(new Date(day.date))
    : 'Start';

  const label = day
    ? selectedDate + ' · ' + formatChange(day.result)
    : 'Start of period';

  useEffect(() => {
    if (coast && replay && stop && roadRef.current) {
      let elapsed = 0;

      const cancel = observeCoastFrames(roadRef.current, (_, dt, still) => {
        elapsed += dt;

        // Long enough to watch the drive, capped so All time stays brisk.
        const progress = still
          ? 1
          : Math.min(1, elapsed / Math.min(6, 2.2 + stop * 0.07));

        setCursor(Math.round(progress * stop));

        if (progress >= 1) {
          cancel();
          onReplayEnd();
        }
      });

      replayStop.current = cancel;

      return cancel;
    }

    if (!replay || !stop || coastStill()) return;

    let startTime = 0;

    function drive(time: number) {
      if (!startTime) startTime = time;

      const progress = Math.min(1, (time - startTime) / 1250);

      setCursor(Math.round(progress * stop));

      if (progress < 1)
        replayFrame.current = window.requestAnimationFrame(drive);
    }

    replayFrame.current = window.requestAnimationFrame(drive);

    return () => window.cancelAnimationFrame(replayFrame.current);
  }, [coast, onReplayEnd, replay, stop]);

  function stopDriving() {
    window.cancelAnimationFrame(replayFrame.current);

    replayStop.current?.();

    replayStop.current = null;
    if (coast && replay) onReplayEnd();
  }

  return (
    <section ref={roadRef} className="causeway-road" aria-label="Equity bridge">
      <svg
        ref={sceneRef}
        viewBox={'0 0 ' + width + ' ' + height}

        preserveAspectRatio="none"

        aria-hidden="true"
      >
        <defs>
          <linearGradient id={reflectionId} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#3acac5" stopOpacity=".89" />
            <stop offset="1" stopColor="#20113b" stopOpacity="0" />
          </linearGradient>
          {coast && (
            <clipPath id={reflectionId + '-driven'}>
              <rect x="0" y="-200" width={point.x} height={height + 200} />
            </clipPath>
          )}
          {coast && (
            <linearGradient id={reflectionId + '-dusk'} x2="0" y2="1">
              <stop stopColor="#170a31" stopOpacity="0" />
              <stop offset=".46" stopColor="#170a31" stopOpacity=".8" />
              <stop offset="1" stopColor="#170a31" stopOpacity="0" />
            </linearGradient>
          )}
        </defs>
        {coast ? (
          <>
            <path
              className="coast-sunset-dim"
              d="M0 0H1440V220H0Z"
              fill={'url(#' + reflectionId + '-dusk)'}
            />
            <svg
              x="0"
              y="0"
              width={width}
              height={horizon}
              viewBox="0 0 1440 364"
              overflow="hidden"
            >
              <circle
                className="coast-sunset-sun"
                cx="828"
                cy="366"
                r="89"
                fill="#ffdd81"
              />
              <circle className="coast-sky-moon" cx="1006" cy="92" r="31" />
            </svg>
            <g className="coast-city">
              <Skyline />
            </g>
          </>
        ) : (
          <>
            <path
              d={'M739 ' + horizon + 'a89 89 0 0 1 178 0Z'}
              fill="#ffdd81"
            />
            <Skyline />
          </>
        )}
        <rect
          x="0"

          y={horizon}

          width={width}

          height={height - horizon}

          fill={'url(#' + reflectionId + ')'}
        />
        {[142, 99, 75, 43, 64].map((length, i) => (
          <path
            key={i}

            d={
              'M' +
              (828 - length / 2 + i * 5) +
              ' ' +
              (horizon + 9 + i * 13) +
              'h' +
              length
            }

            stroke="#ffd77e"

            strokeWidth="1.2"

            opacity={(5 - i) / 8}
          />
        ))}
        {points

          .filter(
            (_, index) =>
              index % Math.max(1, Math.ceil(points.length / 39)) === 0,
          )

          .map(({ x, y }) => (
            <g key={x}>
              <path
                d={'M' + x + ' ' + y + 'V' + (horizon + 4)}

                stroke="#1e1038"

                strokeWidth="2.8"
              />
              <path
                d={'M' + x + ' ' + (horizon + 6) + 'v' + (12 + (x % 30))}

                stroke="#dabb9a"

                strokeWidth="1.1"

                opacity=".33"

                strokeDasharray="3 5"
              />
            </g>
          ))}
        <path
          d={road}

          fill="none"

          stroke="#1c1038"

          strokeWidth="10"

          strokeLinecap="round"
        />
        <path
          d={road}

          fill="none"

          stroke="#ffe18b"

          strokeWidth="2.1"

          strokeLinecap="round"
        />
        {coast && stop > 0 && (
          <g
            className="coast-trail"
            data-tone={point.y <= points[0].y ? 'up' : 'down'}
            clipPath={'url(#' + reflectionId + '-driven)'}
            fill="none"
            strokeLinecap="round"
          >
            <path d={road} strokeWidth={stop > 80 ? 11 : 16} opacity=".16" />
            <path d={road} strokeWidth={stop > 80 ? 5 : 8} opacity=".34" />
            <path d={road} strokeWidth={stop > 80 ? 2.2 : 3} />
          </g>
        )}
        {stop > 0 &&
          points

            .slice(1)

            .map(
              ({ x, y }, index) =>
                (stop < 55 || index === current - 1) && (
                  <circle
                    key={x}

                    cx={x}

                    cy={y}

                    r={index === current - 1 ? 4.8 : 3.7}

                    stroke="#23123b"

                    strokeWidth="2"

                    fill={days[index].result < 0 ? '#ff936d' : '#63e4d4'}
                  />
                ),
            )}
        <g className={coast ? 'coast-front' : undefined}>
          {!coast && (
            <>
              <Palm x={1374} y={286} scale={1.15} />
              <Palm x={44} y={355} scale={0.55} />
            </>
          )}
        </g>
        {stop > 0 && <Car x={point.x} y={point.y} />}
      </svg>
      {coast && (
        <div className="coast-palms" aria-hidden="true">
          {[1, 2].map((id) => (
            <svg key={id} viewBox="-62 -62 144 192" data-palm={id}>
              <Palm x={0} y={0} scale={1} />
            </svg>
          ))}
        </div>
      )}
      {coast && (
        <CoastLife
          horizon={horizon / height}
          progress={stop ? current / stop : 0.25}
          loss={day?.weatherR ?? 0}
          bleed
          sign={stop ? format(day?.total ?? starting) : ''}
          spot={spot}
        />
      )}
      {milestones.map(({ index, value }) => (
        <span
          key={value}
          className="coast-milestone"
          data-passed={index <= current}
          aria-hidden="true"
          style={{
            left: (points[index].x / width) * 100 + '%',
            top: (points[index].y / height) * 100 + '%',
          }}
        >
          <b>{value}R</b>
        </span>
      ))}
      {coast && stop > 0 && (
        <input
          className="coast-bridge-range"

          type="range"

          aria-label="Explore equity by day"

          aria-valuetext={label + ' · ' + format(day?.total ?? starting)}

          min={0}

          max={stop}

          value={current}

          onChange={(event) => {
            stopDriving();

            setCursor(event.currentTarget.valueAsNumber);
          }}
        />
      )}
      {stop > 0 && (
        <>
          <input
            aria-label="Explore equity by day"

            aria-hidden={coast || undefined}

            tabIndex={coast ? -1 : undefined}

            aria-valuetext={label + ' · ' + format(day?.total ?? starting)}

            className="causeway-road-input"

            type="range"

            min={0}

            max={stop}

            value={current}

            onChange={(event) => {
              stopDriving();

              setCursor(event.currentTarget.valueAsNumber);
            }}

            onPointerDown={stopDriving}

            onPointerMove={(event) => {
              if (event.pointerType === 'touch') return;

              const rect = event.currentTarget.getBoundingClientRect();

              const fraction =
                (((event.clientX - rect.left) / rect.width) * width -
                  points[0].x) /
                (points[stop].x - points[0].x);

              setCursor(
                Math.min(stop, Math.max(0, Math.round(fraction * stop))),
              );
            }}
          />
          <div
            className="causeway-road-tooltip"

            data-near-top={point.y / height < 0.27}

            style={{
              left:
                'clamp(78px, ' + (point.x / width) * 100 + '%, 100% - 78px)',

              top: (point.y / height) * 100 + '%',
            }}
          >
            <strong>{format(day?.total ?? starting)}</strong>
            <span>{label}</span>
          </div>
        </>
      )}
    </section>
  );
}
