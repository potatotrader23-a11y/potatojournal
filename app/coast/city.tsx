'use client';

import {
  memo,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cityBleed, cityMood, cityTop, planCity } from '@/lib/city';
import {
  freshFor,
  paintHelicopter,
  paintLights,
  paintStill,
  paintTrain,
  paintWheel,
} from './city-paint';
import { observeCoastFrames } from './clock';
import { useLondon } from './session';
import { coastSky } from './sky';

/** What the water and the street take from the city; see makeLife. */
export type CityGlow = {
  busy: number;
  lights: { x: number; w: number; a: number }[];
};

const seenKey = 'potato-city-lights';
/** The waterline's share of the road's box. */
const horizon = 364 / 460;

function readSeen() {
  try {
    return Number(localStorage.getItem(seenKey)) || 0;
  } catch {
    return 0;
  }
}

/**
 * The city behind the bridge. Each saved trade and backtest keeps one gold
 * window lit, each 50R adds a landmark, and London's hours fill the rest.
 */
export const City = memo(function City({
  lights,
  landmarks,
  share,
}: {
  /** Saved trades and backtests, or null while they load. */
  lights: number | null;
  landmarks: number;
  /** Tells the street and the water. */
  share: (next: Partial<CityGlow>) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const backCanvas = useRef<HTMLCanvasElement>(null);
  const liveCanvas = useRef<HTMLCanvasElement>(null);
  const frontCanvas = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0, start: 0 });
  const plan = useMemo(
    () =>
      box.width > 0 && box.height > 0
        ? planCity(box.width, box.height, landmarks, box.start)
        : null,
    [box, landmarks],
  );
  const london = useLondon();

  /** The still parts, kept as pictures so a light costs only a light. */
  const stills = useRef<HTMLCanvasElement[]>([]);
  const state = useRef({
    /** Yours that are lit, and when the new ones were. */
    own: null as number | null,
    born: new Map<number, number>(),
    rate: 0,
    others: null as number | null,
    busy: 0,
    turn: 0,
    turnIn: 4,
    seconds: 0,
    night: -1,
    /** The moving layer is drawn less often than the page. */
    wait: 0,
    drawn: false,
    event: null as { train: boolean; way: 1 | -1; along: number } | null,
    eventIn: 7,
    trainNext: true,
  });

  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      const start = -element.offsetLeft;
      setBox((old) =>
        old.width === width && old.height === height && old.start === start
          ? old
          : { width, height, start },
      );
    });
    observer.observe(element);
    // The sidebar can fold without changing the city's own width.
    if (element.parentElement) observer.observe(element.parentElement);
    return () => observer.disconnect();
  }, []);

  /** Only as tall as the skyline: the sky above it has nothing to draw. */
  const tall = (size: number) =>
    Math.ceil(Math.min(box.height * horizon, cityTop * size));

  /** Origin at the waterline, in CSS pixels. */
  function aim(canvas: HTMLCanvasElement, most: number) {
    const c = canvas.getContext('2d');
    if (!c) return null;
    const ratio = Math.min(most, window.devicePixelRatio || 1);
    const width = Math.round((box.width + cityBleed * 2) * ratio);
    const top = tall(plan?.size ?? 1);
    const height = Math.round(top * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const home = () =>
      c.setTransform(ratio, 0, 0, ratio, cityBleed * ratio, height);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return { c, home };
  }

  const paintCity = useEffectEvent(() => {
    const now = state.current;
    if (!plan || now.others === null) return;
    const night = coastSky().dark;
    const fresh = new Map<number, number>();
    for (const [index, moment] of now.born)
      fresh.set(index, now.seconds - moment);
    const shown = {
      own: Math.floor(now.own ?? 0),
      others: now.others,
      turn: now.turn,
      night,
      fresh,
    };
    [backCanvas.current, frontCanvas.current].forEach((canvas, index) => {
      const still = stills.current[index];
      const on = canvas && aim(canvas, 2);
      if (!canvas || !still || !on) return;
      on.c.clearRect(0, 0, canvas.width, canvas.height);
      on.c.drawImage(still, 0, 0);
      on.home();
      paintLights(on.c, plan, index === 0, shown);
    });
    now.night = night;
  });

  /** A soft streak in the water under each group of your windows. */
  const reflect = useEffectEvent(() => {
    if (!plan) return;
    const own = Math.min(plan.windows.length, lights ?? 0);
    const slot = 34 * plan.size;
    const heat = new Map<number, number>();
    for (let index = 0; index < own; index++) {
      const at = Math.floor(plan.windows[index].x / slot);
      heat.set(at, (heat.get(at) ?? 0) + 1);
    }
    share({
      lights: [...heat].map(([at, count]) => ({
        x: (at + 0.5) * slot,
        w: slot * (0.3 + Math.min(0.5, count * 0.05)),
        a: Math.min(0.85, 0.2 + count * 0.07),
      })),
    });
  });

  const prepare = useEffectEvent(() => {
    if (!plan) return;
    stills.current = [true, false].map((isBack, index) => {
      const canvas = stills.current[index] ?? document.createElement('canvas');
      const on = aim(canvas, 2);
      if (on) {
        on.c.clearRect(0, 0, canvas.width, canvas.height);
        on.home();
        paintStill(on.c, plan, isBack);
      }
      return canvas;
    });
    reflect();
    paintCity();
  });
  useLayoutEffect(() => prepare(), [plan]);
  useEffect(() => reflect(), [lights]);

  const moving = useEffectEvent((elapsed: number) => {
    const now = state.current;
    const canvas = liveCanvas.current;
    if (!plan || !canvas) return;
    const wheel = plan.landmarks.some(({ name }) => name === 'wheel');
    const night = coastSky().dark;
    if (now.event) {
      // The train keeps its pace; the helicopter takes its time.
      const length = plan.width + (now.event.train ? 320 * plan.size : 120);
      now.event.along +=
        (elapsed * (now.event.train ? 96 : 54) * plan.size) / length;
      if (now.event.along >= 1) {
        now.event = null;
        now.eventIn = 16 + Math.random() * 16;
      }
    } else if ((now.eventIn -= elapsed) <= 0) {
      now.event = {
        train: now.trainNext,
        way: Math.random() < 0.5 ? 1 : -1,
        along: 0,
      };
      now.trainNext = !now.trainNext;
    }
    // A slow wheel needs ten pictures a second, a passing train thirty.
    now.wait -= elapsed;
    if (elapsed && now.wait > 0) return;
    now.wait = now.event ? 0.03 : wheel || now.drawn ? 0.1 : 0.5;
    if (!wheel && !now.event && !now.drawn) return;
    now.drawn = wheel || now.event !== null;
    const on = aim(canvas, 1.5);
    if (!on) return;
    on.c.clearRect(0, 0, canvas.width, canvas.height);
    on.home();
    if (wheel) paintWheel(on.c, plan, now.seconds, night);
    if (now.event?.train)
      paintTrain(on.c, plan, now.event.along, now.event.way, night);
    else if (now.event)
      paintHelicopter(
        on.c,
        plan,
        now.event.along,
        now.event.way,
        now.seconds,
        night,
      );
  });

  const step = useEffectEvent((elapsed: number, still: boolean) => {
    if (!plan || !london) return;
    const now = state.current;
    const mood = cityMood(london.session, london.now);
    now.seconds += elapsed;
    let repaint = now.night !== coastSky().dark;

    if (still || now.others === null) {
      repaint ||= now.others !== mood.lights;
      now.others = mood.lights;
      now.busy = mood.traffic;
    } else {
      const gap = mood.lights - now.others;
      if (Math.abs(gap) > 0.002) {
        now.others += gap * Math.min(1, elapsed * 0.5);
        repaint = true;
      }
      now.busy += (mood.traffic - now.busy) * Math.min(1, elapsed * 0.5);
      // Someone goes home, someone else stays late.
      if ((now.turnIn -= elapsed) <= 0) {
        now.turn += 1;
        now.turnIn = 3.4;
        repaint = true;
      }
    }

    share({ busy: now.busy });

    if (lights !== null && now.own !== lights) {
      if (now.own === null) now.own = Math.min(readSeen(), lights);
      if (still || lights < now.own) {
        now.own = lights;
        now.born.clear();
      } else {
        now.rate ||=
          (lights - now.own) / Math.min(3.4, 0.5 + (lights - now.own) * 0.05);
        const before = Math.floor(now.own);
        now.own = Math.min(lights, now.own + now.rate * elapsed);
        for (let index = before; index < Math.floor(now.own); index++)
          now.born.set(index, now.seconds);
      }
      if (now.own === lights) {
        now.rate = 0;
        try {
          localStorage.setItem(seenKey, String(lights));
        } catch {
          // They will light up again next time.
        }
      }
      repaint = true;
    }
    if (now.born.size) {
      for (const [index, moment] of now.born)
        if (now.seconds - moment > freshFor) now.born.delete(index);
      repaint = true;
    }

    if (repaint) paintCity();
    if (still) {
      now.event = null;
      now.eventIn = 7;
    }
    moving(still ? 0 : elapsed);
  });

  useEffect(() => {
    if (!frame.current) return;
    return observeCoastFrames(frame.current, (_, elapsed, still) =>
      step(elapsed, still),
    );
  }, []);
  // Calm draws only when asked, so ask when something changed.
  const settle = useEffectEvent(() => {
    if (document.documentElement.dataset.effects !== 'full') step(0, true);
  });
  useEffect(() => settle(), [plan, lights, london]);

  const place = (x: number, y: number) => ({
    left: x + cityBleed,
    top: box.height * horizon + y,
  });
  const high = plan ? { height: tall(plan.size) } : undefined;
  return (
    <div ref={frame} className="coast-skyline" aria-hidden="true">
      <canvas ref={backCanvas} className="coast-far" style={high} />
      <canvas ref={liveCanvas} className="coast-far" style={high} />
      <canvas ref={frontCanvas} className="coast-city" style={high} />
      {plan &&
        [true, false].map((isBack) => (
          <div
            key={String(isBack)}
            className={isBack ? 'coast-far' : 'coast-city'}
          >
            {plan.beacons
              .filter(({ back }) => back === isBack)
              .map(({ x, y }, index) => (
                <i
                  key={x}
                  className="city-beacon"
                  style={{ ...place(x, y), animationDelay: index * -0.9 + 's' }}
                />
              ))}
            {!isBack &&
              plan.signs.map(({ x, y }, index) => (
                <svg
                  key={x}
                  className="city-sign"
                  data-sign={index}
                  viewBox={index ? '0 0 62 34' : '0 0 74 30'}
                  style={{
                    ...place(x, y),
                    width: (index ? 62 : 74) * plan.size * 0.86,
                  }}
                >
                  <path
                    d={index ? 'M20 24V34M42 24V34' : 'M17 20V30M57 20V30'}
                    stroke="#241343"
                    strokeWidth="1.8"
                  />
                  {index ? (
                    <g>
                      <path d="M14 24Q20 19 26 24T38 24T50 24" />
                      <path d="M33 21Q34 13 31 6" />
                      <path
                        data-second=""
                        d="M31 6Q26 1 20 5M31 6Q24 6 21 12M31 6Q36 0 42 4M31 6Q39 6 41 12"
                      />
                    </g>
                  ) : (
                    <g>
                      <rect x="2" y="2" width="70" height="18" rx="5" />
                      <text data-second="" x="37" y="15">
                        POTATO
                      </text>
                    </g>
                  )}
                </svg>
              ))}
          </div>
        ))}
    </div>
  );
});
