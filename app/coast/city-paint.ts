// Draws the city planned in lib/city.ts. The origin is the waterline at the
// left edge; up is negative. Still parts are painted once and kept.
import {
  trackHeight,
  type Building,
  type CityPlan,
  type Landmark,
} from '@/lib/city';

type Context = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const front = {
  wall: '#36215f',
  shade: '#2b194f',
  edge: '#553a8c',
  dark: '#241343',
};
const back = {
  wall: '#6a2f6f',
  shade: '#5b2763',
  edge: '#8b4a8d',
  dark: '#4f2158',
};

/** The outline of a building and whatever stands on its roof. */
function house(
  c: Context,
  { x, w, h, roof, turn }: Building,
  k: number,
  color: typeof front,
) {
  c.fillStyle = color.wall;
  c.beginPath();
  c.moveTo(x, 2);
  if (roof === 'slant') {
    const rise = Math.min(14 * k, w * 0.3);
    c.lineTo(x, -h - (turn > 0 ? 0 : rise));
    c.lineTo(x + w, -h - (turn > 0 ? rise : 0));
  } else {
    c.lineTo(x, -h);
    if (roof === 'dome')
      c.ellipse(x + w / 2, -h, w * 0.36, w * 0.24, 0, Math.PI, 0);
    if (roof === 'spire') {
      c.lineTo(x + w * 0.24, -h);
      c.lineTo(x + w / 2, -h - 22 * k);
      c.lineTo(x + w * 0.76, -h);
    }
    c.lineTo(x + w, -h);
  }
  c.lineTo(x + w, 2);
  c.fill();
  const side = turn > 0 ? x + w * 0.1 : x + w * 0.56;
  switch (roof) {
    case 'step':
      c.fillRect(x + w * 0.18, -h - 9 * k, w * 0.64, 10 * k);
      c.fillRect(x + w * 0.34, -h - 16 * k, w * 0.32, 8 * k);
      break;
    case 'boxes':
      c.fillRect(side, -h - 4.5 * k, w * 0.3, 5 * k);
      c.fillRect(x + w * 0.44, -h - 2.6 * k, w * 0.14, 3 * k);
      break;
    case 'tank':
      c.fillRect(side + 1.5 * k, -h - 6 * k, 1.2 * k, 6 * k);
      c.fillRect(side + 7.3 * k, -h - 6 * k, 1.2 * k, 6 * k);
      c.fillRect(side, -h - 14 * k, 10 * k, 8.5 * k);
      c.beginPath();
      c.moveTo(side - 1 * k, -h - 14 * k);
      c.lineTo(side + 5 * k, -h - 18 * k);
      c.lineTo(side + 11 * k, -h - 14 * k);
      c.fill();
      break;
    case 'mast':
      c.fillRect(x + w * 0.34, -h - 4 * k, w * 0.32, 5 * k);
      c.fillRect(x + w / 2 - 0.8 * k, -h - 18 * k, 1.6 * k, 18 * k);
      c.fillRect(x + w / 2 - 3 * k, -h - 11 * k, 6 * k, 1 * k);
      break;
  }
  // One lit side and one in shade.
  c.fillStyle = color.shade;
  c.fillRect(turn > 0 ? x + w * 0.8 : x, -h, w * 0.2, h + 2);
  c.fillStyle = color.edge;
  if (roof !== 'slant') c.fillRect(x, -h, w, Math.max(1, 0.9 * k));
  c.fillRect(turn > 0 ? x : x + w - k, -h, Math.max(1, 0.8 * k), h + 2);
}

const stone = '#8450ab';
const trim = '#ffcf6e';

function landmark(c: Context, { name, x }: Landmark, k: number) {
  c.save();
  c.translate(x, 0);
  c.scale(k, k);
  c.fillStyle = stone;
  c.strokeStyle = trim;
  c.lineWidth = 1.3;
  c.lineJoin = 'round';
  c.beginPath();
  switch (name) {
    case 'wheel':
      // The legs. The wheel itself turns, so it is drawn with what moves.
      c.strokeStyle = stone;
      c.lineWidth = 3;
      c.moveTo(-19, 0);
      c.lineTo(0, -52);
      c.lineTo(19, 0);
      c.stroke();
      break;
    case 'tower':
      c.moveTo(-15, 0);
      c.quadraticCurveTo(-4, -44, -3, -96);
      c.lineTo(3, -96);
      c.quadraticCurveTo(4, -44, 15, 0);
      c.lineTo(8, 0);
      c.quadraticCurveTo(1, -24, 0, -46);
      c.quadraticCurveTo(-1, -24, -8, 0);
      c.fill();
      c.beginPath();
      c.ellipse(0, -97, 10, 5.5, 0, 0, TAU);
      c.fill();
      c.fillRect(-1.2, -134, 2.4, 36);
      c.beginPath();
      c.moveTo(-9, -98);
      c.lineTo(9, -98);
      c.moveTo(-7, -24);
      c.lineTo(7, -24);
      c.stroke();
      break;
    case 'twins':
      for (const at of [-26, 8]) {
        c.beginPath();
        c.moveTo(at, 0);
        c.lineTo(at, -102);
        c.quadraticCurveTo(at + 9, -122, at + 18, -102);
        c.lineTo(at + 18, 0);
        c.fill();
        c.fillRect(at + 8.4, -128, 1.2, 14);
      }
      c.fillRect(-10, -70, 20, 7);
      c.beginPath();
      c.moveTo(-9, -66.5);
      c.lineTo(9, -66.5);
      for (const at of [-26, 8])
        for (const high of [-92, -50, -36]) {
          c.moveTo(at + 3, high);
          c.lineTo(at + 15, high);
        }
      c.stroke();
      break;
    case 'dome':
      c.arc(0, -24, 30, Math.PI, 0);
      c.fill();
      c.fillRect(-36, -24, 72, 24);
      c.fillRect(-1.2, -66, 2.4, 14);
      c.beginPath();
      c.moveTo(-36, -24);
      c.lineTo(36, -24);
      for (const bend of [10, 21]) {
        c.moveTo(-bend, -24);
        c.ellipse(0, -24, bend, 30, 0, Math.PI, 0);
      }
      c.globalAlpha = 0.85;
      c.stroke();
      break;
    case 'twist':
      for (let floor = 0; floor < 15; floor++) {
        const lean = Math.sin(floor * 0.42) * 5.5;
        c.fillRect(-11 + lean, -floor * 8 - 8, 22 - floor * 0.5, 8.4);
      }
      for (let floor = 1; floor < 15; floor++) {
        const lean = Math.sin(floor * 0.42) * 5.5;
        c.moveTo(-11 + lean, -floor * 8);
        c.lineTo(11 + lean - floor * 0.5, -floor * 8);
      }
      c.globalAlpha = 0.6;
      c.lineWidth = 0.9;
      c.stroke();
      break;
    case 'pyramid':
      c.moveTo(-42, 0);
      c.lineTo(0, -70);
      c.lineTo(42, 0);
      c.fill();
      c.beginPath();
      c.moveTo(-42, 0);
      c.lineTo(0, -70);
      c.lineTo(42, 0);
      for (const share of [0.3, 0.6]) {
        c.moveTo(-42 * (1 - share), -70 * share);
        c.lineTo(42 * (1 - share), -70 * share);
      }
      c.moveTo(0, -70);
      c.lineTo(-12, 0);
      c.stroke();
      break;
    case 'arch':
      c.moveTo(-36, 0);
      c.bezierCurveTo(-31, -116, 31, -116, 36, 0);
      c.lineTo(27, 0);
      c.bezierCurveTo(23, -101, -23, -101, -27, 0);
      c.fill();
      c.beginPath();
      c.moveTo(-36, 0);
      c.bezierCurveTo(-31, -116, 31, -116, 36, 0);
      c.stroke();
      break;
    case 'deco':
      c.fillRect(-20, -56, 40, 56);
      c.fillRect(-14, -88, 28, 34);
      c.fillRect(-8, -106, 16, 20);
      c.moveTo(-6, -106);
      c.lineTo(0, -142);
      c.lineTo(6, -106);
      c.fill();
      c.beginPath();
      for (const [half, high] of [
        [20, -56],
        [14, -88],
        [8, -106],
      ]) {
        c.moveTo(-half, high);
        c.lineTo(half, high);
      }
      for (const at of [-7, 0, 7]) {
        c.moveTo(at, -50);
        c.lineTo(at, -8);
      }
      c.stroke();
      break;
  }
  c.restore();
}

const pane = (k: number) => [2.3 * k, 3.3 * k] as const;

/** Everything that never changes until the window is resized. */
export function paintStill(c: Context, plan: CityPlan, isBack: boolean) {
  const { size: k, width } = plan;
  if (isBack) {
    c.fillStyle = '#8b4d9a';
    c.globalAlpha = 0.34;
    for (const { x, w, h } of plan.far) c.fillRect(x, -h, w + 1, h + 2);
    c.globalAlpha = 1;
  }
  if (isBack) for (const one of plan.landmarks) landmark(c, one, k);
  for (const one of isBack ? plan.back : plan.front)
    house(c, one, k, isBack ? back : front);
  if (isBack)
    for (const { x, w, h } of plan.crowns) {
      c.fillStyle = trim;
      c.fillRect(x - k, -h - 2.4 * k, w + 2 * k, 3 * k);
      c.beginPath();
      c.moveTo(x + w / 2 - 3 * k, -h - 2 * k);
      c.lineTo(x + w / 2, -h - 20 * k);
      c.lineTo(x + w / 2 + 3 * k, -h - 2 * k);
      c.fill();
    }
  if (isBack) {
    // The line the train runs on, in front of this row and behind the next.
    c.fillStyle = '#241343';
    c.fillRect(-60, -trackHeight * k, width + 120, 2.2 * k);
    for (let x = 12; x < width + 60; x += 58 * k)
      c.fillRect(x, -trackHeight * k, 2.4 * k, trackHeight * k + 2);
  }
  const [w, h] = pane(k);
  c.fillStyle = isBack ? back.dark : front.dark;
  for (const one of plan.windows)
    if (one.back === isBack) c.fillRect(one.x - w / 2, one.y, w, h);
}

export type CityLights = {
  /** How many windows are yours. */
  own: number;
  /** Share of the others that are lit. */
  others: number;
  /** Moves on now and then, so a light goes off here and on there. */
  turn: number;
  /** 0 by day, 1 at night. */
  night: number;
  /** Seconds since a window was lit, for the newest ones. */
  fresh: Map<number, number>;
};

export function paintLights(
  c: Context,
  plan: CityPlan,
  isBack: boolean,
  lights: CityLights,
) {
  const { windows, size: k } = plan;
  const [w, h] = pane(k);
  const own = Math.min(windows.length, lights.own);
  // The rest are counted from the far end, so they never take one of yours.
  const spare = windows.length - own;
  const lit = Math.round(spare * lights.others);
  for (const [color, offset] of [
    ['#d59bd0', 0],
    ['#9db7f0', 1],
  ] as const) {
    c.fillStyle = color;
    c.globalAlpha = 0.5 + lights.night * 0.22;
    for (let index = offset; index < lit; index += 2) {
      const one = windows[windows.length - 1 - ((index + lights.turn) % spare)];
      if (one.back === isBack) c.fillRect(one.x - w / 2, one.y, w, h);
    }
  }
  c.globalAlpha = 0.16 + lights.night * 0.14;
  c.fillStyle = '#ffb84a';
  for (let index = 0; index < own; index++) {
    const one = windows[index];
    if (one.back === isBack)
      c.fillRect(one.x - w / 2 - k, one.y - k, w + 2 * k, h + 2 * k);
  }
  c.globalAlpha = 1;
  c.fillStyle = '#ffe08a';
  for (let index = 0; index < own; index++) {
    const one = windows[index];
    if (one.back === isBack) c.fillRect(one.x - w / 2, one.y, w, h);
  }
  for (const [index, age] of lights.fresh) {
    const one = windows[index];
    if (!one || one.back !== isBack) continue;
    const reach = (5 + age * 9) * k;
    const y = one.y + h / 2;
    const glow = c.createRadialGradient(one.x, y, 0, one.x, y, reach);
    glow.addColorStop(0, '#fff3c4');
    glow.addColorStop(1, '#ffcf5a00');
    c.globalAlpha = Math.max(0, 1 - age / freshFor);
    c.fillStyle = glow;
    c.fillRect(one.x - reach, y - reach, reach * 2, reach * 2);
  }
  c.globalAlpha = 1;
}
/** How long a new window glows, in seconds. */
export const freshFor = 1.8;

/** The wheel, when it has been earned. One turn takes a minute and a half. */
export function paintWheel(
  c: Context,
  plan: CityPlan,
  seconds: number,
  night: number,
) {
  const wheel = plan.landmarks.find(({ name }) => name === 'wheel');
  if (!wheel) return;
  const k = plan.size;
  c.save();
  c.translate(wheel.x, -52 * k);
  c.scale(k, k);
  const turn = (seconds / 90) * TAU;
  c.strokeStyle = '#a06bc9';
  c.lineWidth = 1;
  c.beginPath();
  for (let index = 0; index < 12; index++) {
    const angle = turn + (index / 12) * TAU;
    c.moveTo(0, 0);
    c.lineTo(Math.cos(angle) * 40, Math.sin(angle) * 40);
  }
  c.stroke();
  c.lineWidth = 2.2;
  c.strokeStyle = '#ffcf6e';
  c.globalAlpha = 0.75 + night * 0.25;
  c.beginPath();
  c.arc(0, 0, 40, 0, TAU);
  c.stroke();
  c.globalAlpha = 1;
  c.fillStyle = '#ffcf6e';
  c.beginPath();
  c.arc(0, 0, 3.4, 0, TAU);
  c.fill();
  for (let index = 0; index < 12; index++) {
    const angle = turn + (index / 12) * TAU;
    c.fillStyle = index % 2 ? '#ff6aa6' : '#55e6d3';
    c.beginPath();
    c.roundRect(
      Math.cos(angle) * 40 - 3.2,
      Math.sin(angle) * 40 - 0.6,
      6.4,
      6,
      2,
    );
    c.fill();
  }
  c.restore();
}

/** `along` runs from 0 to 1 while the train crosses. */
export function paintTrain(
  c: Context,
  plan: CityPlan,
  along: number,
  way: 1 | -1,
  night: number,
) {
  const k = plan.size;
  const car = 30 * k;
  const gap = 2 * k;
  const cars = 5;
  const length = cars * (car + gap);
  const x = -length + along * (plan.width + length * 2);
  c.save();
  if (way < 0) {
    c.translate(plan.width, 0);
    c.scale(-1, 1);
  }
  c.translate(x, -trackHeight * k - 10.5 * k);
  for (let index = 0; index < cars; index++) {
    const at = index * (car + gap);
    c.fillStyle = '#f3ecff';
    c.beginPath();
    c.roundRect(at, 0, car, 10 * k, [
      index ? 2 * k : 4 * k,
      index === cars - 1 ? 7 * k : 2 * k,
      2 * k,
      2 * k,
    ]);
    c.fill();
    c.fillStyle = '#ff4f98';
    c.fillRect(at, 7.2 * k, car, 1.5 * k);
    c.fillStyle = night > 0.4 ? '#ffd97a' : '#4a2f86';
    for (let pane = 0; pane < 4; pane++)
      c.fillRect(at + (3.4 + pane * 6.4) * k, 2.2 * k, 4.4 * k, 3.4 * k);
  }
  const nose = length - gap;
  const beam = c.createLinearGradient(nose, 0, nose + 46 * k, 0);
  beam.addColorStop(0, '#fff3c4');
  beam.addColorStop(1, '#fff3c400');
  c.globalAlpha = 0.16 + night * 0.34;
  c.fillStyle = beam;
  c.beginPath();
  c.moveTo(nose, 4 * k);
  c.lineTo(nose + 46 * k, -1 * k);
  c.lineTo(nose + 46 * k, 13 * k);
  c.lineTo(nose, 8 * k);
  c.fill();
  c.restore();
}

/** Crosses above the roofs. At night its light wanders over the city. */
export function paintHelicopter(
  c: Context,
  plan: CityPlan,
  along: number,
  way: 1 | -1,
  seconds: number,
  night: number,
) {
  const k = plan.size;
  const x = -60 + along * (plan.width + 120);
  const y = (-158 - Math.sin(along * Math.PI * 3) * 9) * k;
  c.save();
  c.translate(way > 0 ? x : plan.width - x, y);
  c.scale(k * way, k);
  if (night > 0.35) {
    const swing = Math.sin(seconds * 0.55) * 0.34 + 0.12;
    c.save();
    c.translate(5, 6);
    c.rotate(-swing);
    const beam = c.createLinearGradient(0, 0, 0, 150);
    beam.addColorStop(0, '#fff6d8');
    beam.addColorStop(1, '#fff6d800');
    c.globalAlpha = 0.24 * night;
    c.fillStyle = beam;
    c.beginPath();
    c.moveTo(-1.5, 0);
    c.lineTo(-23, 150);
    c.lineTo(23, 150);
    c.lineTo(1.5, 0);
    c.fill();
    c.restore();
  }
  c.rotate(0.07);
  c.fillStyle = '#7a5cc0';
  c.beginPath();
  c.ellipse(0, 0, 12, 6.2, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(-8, -3);
  c.lineTo(-31, -3.4);
  c.lineTo(-34, -9);
  c.lineTo(-36.5, -9);
  c.lineTo(-35.5, -1);
  c.lineTo(-8, 3);
  c.fill();
  c.fillRect(-1, -9.5, 2, 5);
  c.fillRect(-9, 7.5, 19, 1.3);
  c.fillRect(-5, 5, 1.2, 3);
  c.fillRect(5, 5, 1.2, 3);
  c.fillStyle = '#9fd8ee';
  c.beginPath();
  c.ellipse(6.5, -1, 4.6, 3.3, 0.1, 0, TAU);
  c.fill();
  // A blurred disc, not a flickering blade.
  c.fillStyle = '#e9dcff';
  c.globalAlpha = 0.34;
  c.beginPath();
  c.ellipse(0, -10, 24, 1.5, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(-35.5, -6, 1.2, 5, 0, 0, TAU);
  c.fill();
  c.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(seconds * 2.6));
  c.fillStyle = '#ff5470';
  c.beginPath();
  c.arc(-34.5, -1.5, 1.7, 0, TAU);
  c.fill();
  c.restore();
}
