'use client';

import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

import { milestonePoints } from '@/lib/milestones';

import { CoastLife } from './coast/life';

import { coastStill, observeCoastFrames } from './coast/clock';
import {
  createDrive,
  parked,
  replayShare,
  ride,
  steer,
  type RoadPoint,
} from './coast/drive';
import { City, type CityGlow } from './coast/city';
import { LondonTower } from './coast/session';
import { keepRound } from './coast/sky';

const width = 1440;

const height = 460;

const horizon = 364;

/** How far the scene carries on to the left, behind the sidebar. */
const past = 410;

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

export function Palm({ x, y, scale }: { x: number; y: number; scale: number }) {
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

/** The sun, the moon and the dusk, behind the city. */
export const Sky = memo(function Sky({ id }: { id: string }) {
  const skyRef = useRef<SVGSVGElement>(null);
  useEffect(
    () =>
      skyRef.current ? keepRound(skyRef.current, width, height) : undefined,
    [],
  );
  return (
    <svg
      ref={skyRef}
      viewBox={'0 0 ' + width + ' ' + height}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id + '-dusk'} x2="0" y2="1">
          <stop stopColor="#170a31" stopOpacity="0" />
          <stop offset=".46" stopColor="#170a31" stopOpacity=".8" />
          <stop offset="1" stopColor="#170a31" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        className="coast-sunset-dim"
        d={'M' + -past + ' 0H1440V220H' + -past + 'Z'}
        fill={'url(#' + id + '-dusk)'}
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
    </svg>
  );
});

/** The water and the bridge. Only redrawn when the days change. */
const Scene = memo(
  function Scene({
    id,
    road,
    points,
    coast,
  }: {
    id: string;
    road: string;
    points: RoadPoint[];
    coast: boolean;
  }) {
    return (
      <svg
        className="causeway-scene"
        viewBox={'0 0 ' + width + ' ' + height}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#3acac5" stopOpacity=".89" />
            <stop offset="1" stopColor="#20113b" stopOpacity="0" />
          </linearGradient>
        </defs>
        {!coast && (
          <>
            <path
              d={'M739 ' + horizon + 'a89 89 0 0 1 178 0Z'}
              fill="#ffdd81"
            />
            <Skyline />
          </>
        )}
        <rect
          x={coast ? -past : 0}
          y={horizon}
          width={coast ? width + past : width}
          height={height - horizon}
          fill={'url(#' + id + ')'}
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
        {!coast && (
          <>
            <Palm x={1374} y={286} scale={1.15} />
            <Palm x={44} y={355} scale={0.55} />
          </>
        )}
      </svg>
    );
  },
  // The road is drawn from the points, so the same road means the same points.
  (before, after) =>
    before.road === after.road &&
    before.id === after.id &&
    before.coast === after.coast,
);

/** The lit road behind the car. Its frame slides along; it is never redrawn. */
const Trail = memo(function Trail({
  road,
  busy,
  up,
  frameRef,
  sheetRef,
}: {
  road: string;
  busy: boolean;
  up: boolean;
  frameRef: RefObject<HTMLDivElement | null>;
  sheetRef: RefObject<SVGSVGElement | null>;
}) {
  return (
    <div ref={frameRef} className="causeway-trail" aria-hidden="true">
      <svg
        ref={sheetRef}
        viewBox={'0 0 ' + width + ' ' + height}
        preserveAspectRatio="none"
      >
        <g
          className="coast-trail"
          data-tone={up ? 'up' : 'down'}
          fill="none"
          strokeLinecap="round"
        >
          <path d={road} strokeWidth={busy ? 11 : 16} opacity=".16" />
          <path d={road} strokeWidth={busy ? 5 : 8} opacity=".34" />
          <path d={road} strokeWidth={busy ? 2.2 : 3} />
        </g>
      </svg>
    </div>
  );
});

/** Drawn with its wheels on 0,0 so it can lean with the road. */
const Car = memo(function Car({
  carRef,
  waiting,
}: {
  carRef: RefObject<HTMLDivElement | null>;
  waiting: boolean;
}) {
  return (
    <div
      ref={carRef}
      className="causeway-car"
      data-waiting={waiting || undefined}
      aria-hidden="true"
    >
      <svg viewBox="-20 -20 92 24">
        <g transform="translate(0 -7.6)">
          <g data-body="">
            <path
              data-beam=""
              d="M16 2 69-8 67 9 16 7Z"
              fill="#ffefb7"
              opacity=".19"
            />
            <path
              d="M-16 4V0L-10-2-4-8H7L13-3 18 0V5H-16Z"
              fill="#ff6199"
              stroke="#2b183f"
              strokeWidth="1.5"
            />
            <path d="M-7-3-3-6H3V-3ZM5-6H7L11-3H5Z" fill="#402268" />
            <path d="M15 1h3" stroke="#ffecb6" strokeWidth="2" />
          </g>
          {[-9, 10].map((x) => (
            <g key={x} transform={'translate(' + x + ' 4)'}>
              <g data-wheel="">
                <circle r="3.65" fill="#21123a" stroke="#f9bab3" />
                <path d="M-1.9 0H1.9" stroke="#f9bab3" strokeWidth="1.1" />
              </g>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
});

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
  waiting = false,
  cityLights = null,
  landmarks = 0,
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
  /** Loaded, with nothing in this period yet: the car waits at the start. */
  waiting?: boolean;
  /** Saved trades and backtests, or null while they load. */
  cityLights?: number | null;
  landmarks?: number;
}) {
  const reactId = useId();
  const reflectionId = 'water-' + reactId.replace(/[^a-z0-9_-]/gi, '');

  /** The day on the label. The car itself moves freely between days. */
  const [cursor, setCursor] = useState<number | null>(null);

  const cityGlow = useRef<CityGlow>({ busy: 0.3, lights: [] });
  const shareGlow = useCallback((next: Partial<CityGlow>) => {
    Object.assign(cityGlow.current, next);
  }, []);
  const roadRef = useRef<HTMLElement>(null);
  const carRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLDivElement>(null);
  const trailSheetRef = useRef<SVGSVGElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const drive = useRef(createDrive());
  const size = useRef({ width: 0, height: 0 });
  /** The label's own height, kept calmer than the car's. */
  const labelTop = useRef(0);
  /** A replay under way, in seconds. */
  const trip = useRef<{ time: number; from: number; back: number } | null>(
    null,
  );
  /** Where the mouse is along the road, and for how long it has rested. */
  const hover = useRef<{ x: number; rested: number } | null>(null);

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
  /** Where the car belongs when nobody is driving it. */
  const rest = stop ? point.x : 96;

  const road = points.reduce((path, next, index) => {
    if (index === 0)
      return 'M' + (coast ? -past : 0) + ' ' + next.y + 'H' + next.x;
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

  /** Put the car, its lit road and the label where the drive says. */
  function place(seconds: number, speedBefore?: number) {
    const box = size.current;
    const car = carRef.current;
    if (!box.width || !box.height || !car) return;
    const across = box.width / width;
    const scale = Math.min(1.15, Math.max(0.86, across));
    const now = drive.current;
    ride(now, points, {
      curved: true,
      across,
      down: box.height / height,
      half: 9.5 * scale,
      seconds,
      speedBefore,
    });
    car.style.transform =
      'translate3d(' +
      now.left.toFixed(2) +
      'px,' +
      now.top.toFixed(2) +
      'px,0) rotate(' +
      now.tilt.toFixed(4) +
      'rad) scale(' +
      scale.toFixed(3) +
      ')';
    car
      .querySelector('[data-body]')
      ?.setAttribute(
        'transform',
        'rotate(' + ((now.pitch * 180) / Math.PI).toFixed(2) + ' 0 6)',
      );
    const turned = ((now.rolled / (3.65 * scale)) * 180) / Math.PI;
    for (const wheel of car.querySelectorAll('[data-wheel]'))
      wheel.setAttribute(
        'transform',
        'rotate(' + (turned % 360).toFixed(1) + ')',
      );

    const hidden = box.width - now.left;
    if (trailRef.current && trailSheetRef.current) {
      trailRef.current.style.transform =
        'translate3d(' + (-hidden).toFixed(2) + 'px,0,0)';
      trailSheetRef.current.style.transform =
        'translate3d(' + hidden.toFixed(2) + 'px,0,0)';
    }

    const tag = labelRef.current;
    if (!tag) return;
    const below = tag.dataset.nearTop === 'true';
    const eased =
      labelTop.current +
      (now.top - labelTop.current) * (1 - Math.exp(-seconds * 6));
    // It may trail the car into a dip, but never slides over it.
    labelTop.current = !seconds
      ? now.top
      : below
        ? Math.max(eased, now.top)
        : Math.min(eased, now.top);
    tag.style.translate =
      Math.min(box.width - 78, Math.max(78, now.left)).toFixed(1) +
      'px ' +
      labelTop.current.toFixed(1) +
      'px';
    // A little slack, so a bumpy road near the top cannot make it flap.
    const high = labelTop.current / box.height;
    const near = below ? high < 0.31 : high < 0.27;
    if (tag.dataset.nearTop !== String(near))
      tag.dataset.nearTop = String(near);
  }

  /** Park at once: first look, a new size, Calm or reduced motion. */
  function park() {
    drive.current.x = rest;
    drive.current.speed = 0;
    trip.current = null;
    place(0);
  }

  const settle = useEffectEvent(() => {
    if (!drive.current.ready || !coast || coastStill()) park();
  });
  useLayoutEffect(() => settle(), [road, current, coast, waiting]);

  const resized = useEffectEvent((box: DOMRectReadOnly) => {
    size.current = { width: box.width, height: box.height };
    if (trip.current) place(0);
    else park();
  });
  useLayoutEffect(() => {
    const element = roadRef.current;
    if (!element) return;
    resized(element.getBoundingClientRect());
    const observer = new ResizeObserver(([entry]) =>
      resized(entry.contentRect),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const step = useEffectEvent((seconds: number, still: boolean) => {
    const now = drive.current;
    if (!stop) return;
    if (still) {
      if (replay) {
        setCursor(stop);
        onReplayEnd();
      }
      hover.current = null;
      park();
      return;
    }
    if (!seconds) return;
    const before = now.speed;
    const first = points[0].x;
    const last = points[stop].x;
    const run = trip.current;
    if (run) {
      run.time += seconds;
      const was = now.x;
      if (run.time < run.back) {
        // Back to the start first, rather than vanishing from the end.
        if (current !== 0) setCursor(0);
        const t = run.time / run.back;
        now.x =
          run.from + (first - run.from) * t * t * t * (t * (6 * t - 15) + 10);
      } else {
        // Long enough to watch the drive, capped so All time stays brisk.
        const t = (run.time - run.back) / Math.min(6.8, 3.2 + stop * 0.05);
        now.x = first + (last - first) * replayShare(t);
        const reached = Math.floor(
          ((now.x - first) / (last - first)) * stop + 0.04,
        );
        if (reached !== current) setCursor(reached);
        if (t >= 1) {
          trip.current = null;
          onReplayEnd();
        }
      }
      now.speed = (now.x - was) / seconds;
      place(seconds, before);
      return;
    }
    let target = rest;
    if (hover.current) {
      hover.current.rested += seconds;
      // Follow the mouse anywhere on the road, then pull in at the day.
      if (hover.current.rested < 0.3) target = hover.current.x;
      else hover.current = null;
    }
    if (parked(now, target, size.current.width / width)) {
      if (labelTop.current.toFixed(1) !== now.top.toFixed(1)) place(seconds);
      return;
    }
    steer(now, target, 0.24, seconds);
    place(seconds, before);
  });

  useEffect(() => {
    if (!coast || !roadRef.current) return;
    return observeCoastFrames(roadRef.current, (_, seconds, still) =>
      step(seconds, still),
    );
  }, [coast]);

  const pullAway = useEffectEvent(() => {
    const from = drive.current.x;
    const share = (from - points[0].x) / (width - 122);
    hover.current = null;
    trip.current = {
      time: 0,
      from,
      back: share > 0.002 ? 0.45 + share * 0.85 : 0,
    };
  });
  /** With nothing allowed to move, a replay is simply over. */
  const finish = useEffectEvent(() => {
    setCursor(stop);
    onReplayEnd();
  });
  /** Paused: roll on to the next day within braking distance. */
  const brake = useEffectEvent(() => {
    if (!trip.current) return;
    trip.current = null;
    const reach = drive.current.x + Math.max(0, drive.current.speed) * 0.13;
    const next = points.findIndex(({ x }) => x >= reach);
    setCursor(next < 0 ? stop : Math.min(stop, next));
  });
  useEffect(() => {
    if (!replay) return;
    if (!coast || coastStill()) {
      const soon = requestAnimationFrame(() => finish());
      return () => cancelAnimationFrame(soon);
    }
    pullAway();
    return () => brake();
  }, [coast, replay]);

  function takeOver() {
    if (!trip.current) return;
    trip.current = null;
    onReplayEnd();
  }

  return (
    <section ref={roadRef} className="causeway-road" aria-label="Equity bridge">
      {coast && (
        <>
          <Sky id={reflectionId} />
          <City lights={cityLights} landmarks={landmarks} share={shareGlow} />
        </>
      )}
      <Scene id={reflectionId} road={road} points={points} coast={coast} />
      {coast && <LondonTower />}
      {coast && stop > 0 && (
        <Trail
          road={road}
          busy={stop > 80}
          up={point.y <= points[0].y}
          frameRef={trailRef}
          sheetRef={trailSheetRef}
        />
      )}
      {stop > 0 && stop < 55 && (
        <svg
          className="causeway-stops"
          viewBox={'0 0 ' + width + ' ' + height}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {points.slice(1).map(({ x, y }, index) => (
            <circle
              key={x}
              cx={x}
              cy={y}
              r={index === current - 1 ? 4.8 : 3.7}
              stroke="#23123b"
              strokeWidth="2"
              fill={days[index].result < 0 ? '#ff936d' : '#63e4d4'}
            />
          ))}
        </svg>
      )}
      {(stop > 0 || waiting) && <Car carRef={carRef} waiting={!stop} />}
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
          city={cityGlow}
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
            takeOver();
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
              takeOver();
              setCursor(event.currentTarget.valueAsNumber);
            }}
            onPointerDown={takeOver}
            onPointerMove={(event) => {
              // A passing mouse must not tug at a car that is on a replay.
              if (event.pointerType === 'touch' || trip.current) return;
              const rect = event.currentTarget.getBoundingClientRect();
              const x = Math.min(
                points[stop].x,
                Math.max(
                  points[0].x,
                  ((event.clientX - rect.left) / rect.width) * width,
                ),
              );
              hover.current = { x, rested: 0 };
              setCursor(
                Math.round(
                  ((x - points[0].x) / (points[stop].x - points[0].x)) * stop,
                ),
              );
            }}
          />
          <div ref={labelRef} className="causeway-road-tooltip">
            <strong>{format(day?.total ?? starting)}</strong>
            <span>{label}</span>
          </div>
        </>
      )}
    </section>
  );
}
