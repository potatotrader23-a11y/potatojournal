// How a car (or boat) moves along a drawn line: it speeds up, slows down and
// leans with the road instead of hopping from one day to the next.

export type RoadPoint = { x: number; y: number };

export type Drive = {
  /** Where it is, in the chart's own units. */
  x: number;
  /** Chart units per second. */
  speed: number;
  /** Where its wheels touch, in pixels. */
  left: number;
  top: number;
  /** Radians. */
  tilt: number;
  /** Nose up when speeding up, down when braking. Radians. */
  pitch: number;
  /** Pixels covered, for turning the wheels. */
  rolled: number;
  ready: boolean;
};

export function createDrive(): Drive {
  return {
    x: 0,
    speed: 0,
    left: 0,
    top: 0,
    tilt: 0,
    pitch: 0,
    rolled: 0,
    ready: false,
  };
}

/** Height of the line at x. Points run left to right. */
export function roadHeight(points: RoadPoint[], x: number, curved: boolean) {
  const end = points.length - 1;
  if (x <= points[0].x) return points[0].y;
  if (x >= points[end].x) return points[end].y;
  let low = 0;
  let high = end;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (points[middle].x <= x) low = middle;
    else high = middle;
  }
  const from = points[low];
  const to = points[high];
  const along = (x - from.x) / (to.x - from.x || 1);
  if (!curved) return from.y + (to.y - from.y) * along;
  // The bridge is drawn with curves whose handles sit halfway between days.
  let t = along;
  for (let i = 0; i < 4; i++) {
    t -=
      (1.5 * t - 1.5 * t * t + t * t * t - along) / (1.5 - 3 * t + 3 * t * t);
  }
  return from.y + (to.y - from.y) * t * t * (3 - 2 * t);
}

/** Ease towards a place without overshooting, the same at any frame rate. */
export function steer(
  drive: Drive,
  target: number,
  settle: number,
  seconds: number,
) {
  const pull = 2 / settle;
  const gap = drive.x - target;
  const carry = drive.speed + pull * gap;
  const fade = Math.exp(-pull * seconds);
  drive.x = target + (gap + carry * seconds) * fade;
  drive.speed = (drive.speed - pull * carry * seconds) * fade;
}

/** Share of a replay covered by then: pulls away, cruises, rolls to a stop. */
export function replayShare(time: number, away = 0.16, stopping = 0.24) {
  const cruise = 1 / (1 - away / 2 - stopping / 2);
  const ramp = (u: number) => u * u * u - (u * u * u * u) / 2;
  if (time <= 0) return 0;
  if (time >= 1) return 1;
  if (time < away) return cruise * away * ramp(time / away);
  if (time > 1 - stopping)
    return 1 - cruise * stopping * ramp((1 - time) / stopping);
  return cruise * (time - away / 2);
}

function clamp(value: number, limit: number) {
  return Math.min(limit, Math.max(-limit, value));
}

/**
 * Put the wheels on the road. The faster it goes, the more road it averages,
 * so a jagged year is a smooth ride and a parked car still sits on its day.
 */
export function ride(
  drive: Drive,
  points: RoadPoint[],
  options: {
    curved: boolean;
    /** Pixels per chart unit. */
    across: number;
    down: number;
    /** Half the distance between the wheels, in pixels. */
    half: number;
    /** Zero places it at once. */
    seconds: number;
    speedBefore?: number;
  },
) {
  const { curved, across, down, half, seconds } = options;
  const left = drive.x * across;
  const pace = Math.abs(drive.speed * across);
  const reach = half + Math.min(150, pace * 0.15);
  let sum = 0;
  let weight = 0;
  let back = 0;
  let front = 0;
  let side = 0;
  let arm = 0;
  // Close enough together not to skip whole days.
  const looks = Math.min(40, Math.max(6, Math.ceil(reach / 2)));
  for (let i = -looks; i <= looks; i++) {
    const u = i / (looks + 0.5);
    const share = Math.cos((u * Math.PI) / 2);
    const y = roadHeight(points, (left + u * reach) / across, curved) * down;
    sum += y * share;
    weight += share;
    if (i < 0) back += y * share;
    if (i > 0) {
      front += y * share;
      side += share;
      arm += u * reach * share;
    }
  }
  const level = sum / weight;
  const here = roadHeight(points, drive.x, curved) * down;
  const moving = Math.min(1, pace / 140);
  const top = Math.min(level, here);
  // Eases into its steepest lean, so a cliff edge does not jerk it.
  const steepest = 0.44;
  const tilt =
    steepest * Math.tanh(Math.atan2(front - back, 2 * arm) / steepest);
  if (drive.ready) drive.rolled += left - drive.left;
  drive.left = left;
  drive.top = top + (level - top) * moving;
  if (!seconds || !drive.ready) {
    drive.tilt = tilt;
    drive.pitch = 0;
  } else {
    const push =
      ((drive.speed - (options.speedBefore ?? drive.speed)) * across) / seconds;
    drive.tilt += (tilt - drive.tilt) * (1 - Math.exp(-seconds * 8));
    drive.pitch +=
      (clamp(-push * 0.00012, 0.07) - drive.pitch) *
      (1 - Math.exp(-seconds * 11));
  }
  drive.ready = true;
}

/** Nothing left to animate. */
export function parked(drive: Drive, target: number, across: number) {
  return (
    drive.ready &&
    Math.abs(drive.x - target) * across < 0.04 &&
    Math.abs(drive.speed) * across < 0.4 &&
    Math.abs(drive.pitch) < 0.002
  );
}
