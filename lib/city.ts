// The plan of the dashboard's city. Every trade and backtest you saved keeps
// one window lit, each 50R you reach adds a landmark, and London's hours decide
// how busy the rest of it is. Nothing here draws; see app/coast/city-paint.ts.
import { milestoneReached, milestoneStep } from './milestones.ts';
import { cityTime, momentOf, type Session } from './session.ts';

export type Roof =
  | 'flat'
  | 'step'
  | 'mast'
  | 'tank'
  | 'slant'
  | 'dome'
  | 'spire'
  | 'boxes';

/** Measured in pixels from the waterline, up is negative. */
export type Building = {
  x: number;
  w: number;
  h: number;
  roof: Roof;
  /** Left or right leaning details, so two alike don't look copied. */
  turn: 1 | -1;
};
export type Window = { back: boolean; x: number; y: number };
export type LandmarkName =
  | 'wheel'
  | 'tower'
  | 'twins'
  | 'dome'
  | 'twist'
  | 'pyramid'
  | 'arch'
  | 'deco';
export type Landmark = { name: LandmarkName; x: number };

export type CityPlan = {
  width: number;
  /** Pixels per unit, so a phone gets a smaller city, not a squashed one. */
  size: number;
  far: Building[];
  back: Building[];
  front: Building[];
  /** In the order they light up. */
  windows: Window[];
  landmarks: Landmark[];
  /** After the last landmark, each 50R crowns another tall building in gold. */
  crowns: Building[];
  /** Slow red lights on the tallest masts. */
  beacons: { back: boolean; x: number; y: number }[];
  /** Rooftops with a neon sign. */
  signs: { x: number; y: number }[];
};

/** Room past both edges, for the city to shift with the mouse. */
export const cityBleed = 24;
export const trackHeight = 30;
/** The highest anything in the city gets, the helicopter included. */
export const cityTop = 186;

const landmarkOrder: [LandmarkName, number][] = [
  ['wheel', 0.6],
  ['tower', 0.36],
  ['twins', 0.82],
  ['dome', 0.49],
  ['twist', 0.185],
  ['pyramid', 0.675],
  ['arch', 0.425],
  ['deco', 0.3],
];
export const landmarkLimit = landmarkOrder.length;

function dice(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/**
 * The same screen and landmarks always give the same city, so your windows
 * are where you left them.
 */
export function planCity(
  width: number,
  height: number,
  reached: number,
  /** Where the open part starts; the rest is behind the sidebar. */
  start = 0,
): CityPlan {
  const open = width - start;
  const at = (share: number) => start + open * share;
  const size = Math.min(1.3, Math.max(0.6, height / 460));
  const from = -cityBleed;
  const to = width + cityBleed;
  // Landmarks need elbow room. A phone shows the newest ones it has space for.
  const room = Math.max(2, Math.floor(open / size / (width < 600 ? 220 : 165)));
  const earned = landmarkOrder.slice(0, Math.min(landmarkLimit, reached));
  const landmarks = (
    earned.length > room
      ? earned
          .slice(-room)
          .map(([name], index): [LandmarkName, number] => [
            name,
            0.2 + (0.62 * index) / Math.max(1, room - 1),
          ])
      : earned
  ).map(([name, share]) => ({ name, x: at(share) }));
  // The clock tower stands here; see LondonTower.
  const clock = at(0.084) + 18 * (height / 460);

  const row = (
    seed: number,
    shape: {
      wide: [number, number];
      tall: [number, number];
      gap: () => number;
      lower?: (middle: number) => number;
    },
  ) => {
    const roll = dice(seed);
    const list: Building[] = [];
    const roofs: Roof[] = [
      'flat',
      'step',
      'boxes',
      'mast',
      'flat',
      'tank',
      'slant',
      'dome',
      'boxes',
      'spire',
    ];
    let x = from - roll() * 20 * size;
    while (x < to) {
      const w = (shape.wide[0] + roll() * shape.wide[1]) * size;
      let h = shape.tall[0] + roll() ** 1.25 * shape.tall[1];
      const limit = shape.lower?.(x + w / 2) ?? Infinity;
      const roof = roofs[Math.floor(roll() * roofs.length)];
      const turn = roll() < 0.5 ? 1 : -1;
      if (h > limit) h = limit - roll() * 9;
      list.push({
        x: Math.round(x),
        w: Math.round(w),
        h: Math.round(h * size),
        // A low building under a landmark keeps a low roof.
        roof: h < 30 ? (roof === 'tank' ? 'tank' : 'flat') : roof,
        turn,
      });
      x += w + shape.gap() * size;
    }
    return list;
  };
  const near = (middle: number, spots: number[], reach: number) =>
    spots.some((spot) => Math.abs(spot - middle) < reach * size);

  const gaps = dice(71);
  const far = row(5, { wide: [26, 46], tall: [34, 66], gap: () => 0 });
  const spots = landmarks.map(({ x }) => x);
  const back = row(23, {
    wide: [24, 30],
    tall: [30, 92],
    gap: () => (gaps() < 0.4 ? 4 + gaps() * 20 : 0),
    lower: (middle) =>
      near(middle, spots, 42) ? 28 : near(middle, [clock], 34) ? 44 : Infinity,
  });
  const front = row(41, {
    wide: [26, 30],
    tall: [13, 76],
    gap: () => (gaps() < 0.5 ? 9 + gaps() * 26 : 2),
    lower: (middle) =>
      near(middle, spots, 42) ? 32 : near(middle, [clock], 40) ? 20 : Infinity,
  });

  // Two signs, on roofs that are wide and high enough to carry one.
  const signs = [0.25, 0.735].flatMap((share) => {
    const fit = front
      .filter(
        ({ x, w, h }) =>
          x > start &&
          x + w < at(0.9) &&
          h > 34 * size &&
          !near(x + w / 2, [...spots, clock], 52),
      )
      .sort(
        (a, b) =>
          Math.abs(a.x + a.w / 2 - at(share)) -
          Math.abs(b.x + b.w / 2 - at(share)),
      )[0];
    if (!fit || Math.abs(fit.x + fit.w / 2 - at(share)) > open * 0.2) return [];
    fit.roof = 'flat';
    return [{ x: fit.x + fit.w / 2, y: -fit.h }];
  });
  if (signs.length === 2 && signs[0].x === signs[1].x) signs.pop();

  // A phone has less city, so its windows sit closer together.
  const close = width < 600 ? 0.76 : 1;
  const across = 5.6 * size * close;
  const down = 7.8 * size * close;
  const windows: Window[] = [];
  for (const [list, isBack] of [
    [back, true],
    [front, false],
  ] as const) {
    for (const { x, w, h } of list) {
      const columns = Math.floor((w - 5 * size) / across);
      const rows = Math.floor((h - 9 * size) / down);
      const left = x + (w - (columns - 1) * across) / 2;
      for (let line = 0; line < rows; line++) {
        for (let column = 0; column < columns; column++) {
          const spot = {
            back: isBack,
            x: left + column * across,
            y: -h + 7 * size + line * down,
          };
          // A light nobody can see is no light: skip what the front row hides.
          const hidden =
            spot.x < 3 ||
            spot.x > width - 3 ||
            (isBack &&
              front.some(
                (one) =>
                  spot.x > one.x - 2 &&
                  spot.x < one.x + one.w + 2 &&
                  spot.y > -one.h - 4 * size,
              ));
          if (!hidden) windows.push(spot);
        }
      }
    }
  }
  const shuffle = dice(97);
  for (let index = windows.length - 1; index > 0; index--) {
    const other = Math.floor(shuffle() * (index + 1));
    [windows[index], windows[other]] = [windows[other], windows[index]];
  }

  const masts = [
    ...back.map((one) => ({ ...one, back: true })),
    ...front.map((one) => ({ ...one, back: false })),
  ]
    .filter(({ roof, x }) => roof === 'mast' && x > 0 && x < width * 0.96)
    .sort((a, b) => b.h - a.h);
  const beacons: CityPlan['beacons'] = landmarks
    .filter(({ name }) => name === 'tower')
    .map(({ x }) => ({ back: true, x, y: -134 * size }));
  for (const { back: isBack, x, w, h } of masts) {
    const at = x + w / 2;
    if (beacons.length === 4) break;
    if (beacons.some((one) => Math.abs(one.x - at) < width * 0.12)) continue;
    beacons.push({ back: isBack, x: at, y: -h - 19 * size });
  }
  const crowns = back
    .filter(({ x, w }) => x > 0 && x + w < width)
    .toSorted((a, b) => b.h - a.h)
    .slice(0, Math.max(0, reached - landmarkLimit));
  return {
    width,
    size,
    far,
    back,
    front,
    windows,
    landmarks,
    crowns,
    beacons,
    signs,
  };
}

/** One landmark for each 50R a running total has ever reached. */
export function landmarksReached(
  ...journals: { date: string; time: string; r: number; outcome: unknown }[][]
) {
  return journals.reduce((count, records) => {
    let total = 0;
    let best = 0;
    for (const { r, outcome } of records.toSorted(
      (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time),
    )) {
      if (outcome === null) continue;
      total += r;
      best = Math.max(best, total);
    }
    return count + milestoneReached(best) / milestoneStep;
  }, 0);
}

/** How many of the other windows are lit and how full the street is, 0 to 1. */
export function cityMood({ state, until }: Session, now: number) {
  const between = (from: number, to: number, share: number) =>
    from + (to - from) * Math.min(1, Math.max(0, share));
  const minutes = (moment: number) => (now - moment) / 60_000;
  const today = cityTime(now).date;
  if (state === 'open') {
    const open = minutes(momentOf(today, 8));
    return {
      lights: between(0.24, 0.46, open / 45),
      traffic: between(0.55, 1, open / 45),
    };
  }
  if (state === 'before') {
    const near = 1 + minutes(until) / 90;
    return {
      lights: between(0.05, 0.13, near),
      traffic: between(0.16, 0.4, near),
    };
  }
  if (state === 'after') {
    const closed = minutes(momentOf(today, 17)) / 180;
    return {
      lights: between(0.4, 0.06, closed),
      traffic: between(0.85, 0.2, closed),
    };
  }
  return { lights: 0.12, traffic: 0.3 };
}
