'use client';

import { useEffect, useRef } from 'react';
import { observeCoastFrames, wakeCoast } from './clock';
import { drawFish, drawKelp } from './deep';
import { ships } from './ships';
import { coastSky } from './sky';

// The sidebar is one tall slice of the coast. The open section's own vehicle waits on the water.

const TAU = Math.PI * 2;
type ShipName = keyof typeof ships;
type Berth = { ship: ShipName | 'lighthouse'; on: 'water' | 'bridge' | 'pier' };

const berths: Record<string, Berth> = {
  overview: { ship: 'car', on: 'bridge' },
  journal: { ship: 'car', on: 'pier' },
  backtesting: { ship: 'boat', on: 'water' },
  'backtesting-15m': { ship: 'sail', on: 'water' },
  'backtesting-combined': { ship: 'ferry', on: 'water' },
  'analytics-overview': { ship: 'lighthouse', on: 'water' },
};

/** Mixes two hex colours. `amount` is how much of the second one. */
function blend(first: string, second: string, amount: number) {
  const part = (color: string, at: number) =>
    parseInt(color.slice(at, at + 2), 16);
  return (
    'rgb(' +
    [1, 3, 5]
      .map((at) =>
        Math.round(part(first, at) * (1 - amount) + part(second, at) * amount),
      )
      .join(',') +
    ')'
  );
}

const noise = (seed: number) => {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
};

const paths = new Map<string, Path2D>();
function path(d: string) {
  let found = paths.get(d);
  if (!found) {
    found = new Path2D(d);
    paths.set(d, found);
  }
  return found;
}

function drawShip(c: CanvasRenderingContext2D, name: ShipName) {
  const shape = ships[name];
  c.fillStyle = shape.c1;
  c.fill(path(shape[1]));
  c.fillStyle = shape.c2;
  c.fill(path(shape[2]));
  c.strokeStyle = '#fff4ee';
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke(path(shape[3]));
  c.lineCap = 'butt';
}

function drawLighthouse(c: CanvasRenderingContext2D) {
  c.fillStyle = '#170a31';
  c.fill(path('M-32 8C-26 -6 -12 -4 0 -5S26 -6 34 8Z'));
  c.fillStyle = '#fff4ee';
  c.fill(path('M-13 -4L-8 -56H8L13 -4Z'));
  c.fillStyle = '#ff4f98';
  c.fill(path('M-11 -24L-10 -36H10L11 -24ZM-9 -47H9L8 -56H-8Z'));
  c.fillStyle = '#24105a';
  c.fill(path('M-13 -56H13V-69H-13ZM-15 -69L0 -81 15 -69Z'));
  c.fillStyle = '#ffd23f';
  c.fill(path('M-6 -67H6V-58H-6Z'));
}

function drawCity(
  c: CanvasRenderingContext2D,
  width: number,
  sea: number,
  small: boolean,
  t: number,
) {
  let x = -6;
  let i = 0;
  while (x < width) {
    const wide = 12 + noise(i + 11) * 17;
    const tall = (small ? 10 : 15) + noise(i + 21) * (small ? 22 : 40);
    const lit = i % 3 > 0;
    c.globalAlpha = 1;
    c.fillStyle = lit ? '#3a1b6e' : '#6d2a78';
    c.fillRect(x, sea - tall, wide, tall);
    c.fillStyle = '#ffc98a';
    const rows = lit ? Math.ceil((tall - 10) / 6) : 0;
    const columns = Math.ceil((wide - 6) / 5);
    for (let n = 0; n < rows * columns; n++) {
      const id = i * 31 + n * 7;
      if (noise(id) < 0.5) continue;
      // Each window keeps its own hours.
      const on = noise(id + Math.floor(t / (3 + noise(id) * 6))) > 0.3;
      c.globalAlpha = on ? 0.85 : 0.2;
      c.fillRect(
        x + 3 + (n % columns) * 5,
        sea - tall + 5 + Math.floor(n / columns) * 6,
        1.6,
        2.2,
      );
    }
    x += wide + noise(i + 31) * 4;
    i++;
  }
  c.globalAlpha = 1;
}

export function CoastTide({
  view,
  compact,
}: {
  view: string;
  compact: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef({ view, compact });
  useEffect(() => {
    target.current = { view, compact };
    wakeCoast();
  }, [view, compact]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    const rail = element?.parentElement;
    if (!element || !context || !rail) return;
    const c = context;
    let width = 0;
    let height = 0;
    let navEnd = 0;
    let t = 0;
    let shown = target.current.view;
    let leaving: string | null = null;
    let swap = 1;
    let splash = 0;
    let light: { x: number; y: number } | null = null;
    let star = { in: 5, t: 0, x: 0, y: 0 };
    const bubbles = Array.from({ length: 9 }, (_, i) => ({
      x: noise(i + 1),
      y: noise(i + 40),
      r: 1.2 + noise(i + 80) * 2.6,
      v: 12 + noise(i + 120) * 20,
    }));
    const fish = Array.from({ length: 4 }, (_, i) => ({
      x: noise(i + 9) * 300,
      y: 0.2 + i * 0.17,
      v: (9 + noise(i + 5) * 12) * (i % 2 ? -1 : 1),
      s: 4.5 + noise(i + 3) * 3,
    }));

    const resize = new ResizeObserver(() => {
      const rect = rail.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const nav = rail.querySelector('[data-workspace-nav]');
      navEnd = nav ? nav.getBoundingClientRect().bottom - rect.top : 0;
      wakeCoast();
    });
    resize.observe(rail);

    function berth(
      name: string,
      x: number,
      sea: number,
      scale: number,
      still: boolean,
    ) {
      const { ship, on } = berths[name] ?? berths.overview;
      const bob = still ? 0 : Math.sin(t * 1.6) * 2.2;
      c.save();
      c.translate(x, sea);
      c.scale(scale, scale);
      if (on === 'bridge') {
        c.strokeStyle = '#170a31';
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(-150, -8);
        c.quadraticCurveTo(0, -58, 150, -8);
        c.stroke();
        c.lineWidth = 2.4;
        for (let i = -4; i <= 4; i++) {
          const px = i * 27;
          c.beginPath();
          c.moveTo(px, -33 + (px / 150) ** 2 * 26);
          c.lineTo(px, 6);
          c.stroke();
        }
        c.strokeStyle = '#ffe18b';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(-150, -8);
        c.quadraticCurveTo(0, -58, 150, -8);
        c.stroke();
        const drive = still ? 0 : Math.sin(t * 0.55) * 62;
        const up = -33 + (drive / 150) ** 2 * 25;
        c.translate(drive, up - 10);
        c.rotate((drive / 150) * 0.32);
        // Turns round at each end instead of flipping in one frame.
        const facing = still
          ? 1
          : Math.min(1, Math.max(-1, Math.cos(t * 0.55) * 4.5));
        c.scale(0.62 * Math.sin((facing * Math.PI) / 2), 0.62);
        drawShip(c, 'car');
      } else if (on === 'pier') {
        c.fillStyle = '#170a31';
        c.fillRect(-160, -9, 320, 7);
        for (let i = -5; i <= 5; i++) c.fillRect(i * 30 - 2, -4, 4, 26);
        c.translate(0, -24 + (still ? 0 : Math.sin(t * 9) * 0.4));
        drawShip(c, 'car');
      } else if (ship === 'lighthouse') {
        const sweep = still ? 0.5 : Math.sin(t * 0.7);
        const beam = c.createLinearGradient(0, -62, sweep * 230, -62);
        beam.addColorStop(0, 'rgba(255,230,129,.72)');
        beam.addColorStop(1, 'rgba(255,230,129,0)');
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(0, -64);
        c.lineTo(sweep * 230, -62 - 44 * Math.abs(sweep) - 10);
        c.lineTo(sweep * 230, -62 + 32 * Math.abs(sweep) + 10);
        c.lineTo(0, -60);
        c.fill();
        drawLighthouse(c);
      } else {
        c.translate(0, bob - 7);
        c.rotate(
          still ? 0 : Math.sin(t * 1.15) * (ship === 'sail' ? 0.055 : 0.03),
        );
        if (ship === 'ferry' && !still) {
          c.fillStyle = '#e9dcff';
          for (let i = 0; i < 4; i++) {
            const age = (t * 0.45 + i / 4) % 1;
            c.globalAlpha = (1 - age) * 0.4;
            c.beginPath();
            c.arc(-33 - age * 26, -44 - age * 30, 3 + age * 8, 0, TAU);
            c.fill();
          }
          c.globalAlpha = 1;
        }
        drawShip(c, ship);
      }
      c.restore();
    }

    const stop = observeCoastFrames(element, (_time, elapsed, still) => {
      if (width < 2 || height < 2) return;
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (element.width !== w || element.height !== h) {
        element.width = w;
        element.height = h;
      }
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      t += elapsed;
      const small = width < 120;
      const next = target.current.view;
      if (next !== shown) {
        leaving = shown;
        shown = next;
        swap = still ? 1 : 0;
      }
      if (swap < 1) {
        const before = swap;
        swap = Math.min(1, swap + elapsed / 1.1);
        if (before < 0.62 && swap >= 0.62) splash = 1;
        if (swap >= 1) leaving = null;
      }
      splash = Math.max(0, splash - elapsed * 1.5);

      const sea = Math.round(
        Math.min(height - 116, Math.max(navEnd + 92, height * 0.7)),
      );
      const sky = c.createLinearGradient(0, 0, 0, sea);
      const now = coastSky();
      // Kept dark behind the page names, full colour by the water.
      sky.addColorStop(0, '#170a31');
      sky.addColorStop(0.42, blend(now.sky[0], '#170a31', 0.45));
      sky.addColorStop(0.74, blend(now.sky[1], '#170a31', 0.34));
      sky.addColorStop(0.9, blend(now.sky[2], '#170a31', 0.12));
      sky.addColorStop(1, now.sky[3]);
      c.globalAlpha = 1;
      c.fillStyle = sky;
      c.fillRect(0, 0, width, sea);

      for (let i = 0; i < 34; i++) {
        c.globalAlpha =
          (0.25 +
            0.6 * (0.5 + 0.5 * Math.sin(t * (0.8 + noise(i) * 1.5) + i))) *
          (1 - noise(i + 7) * 0.5) *
          (0.3 + 0.7 * now.dark);
        c.fillStyle = '#fff6d8';
        c.beginPath();
        c.arc(
          noise(i + 1.3) * width,
          noise(i + 2.7) ** 1.5 * sea * 0.72,
          0.5 + noise(i + 4) * 0.9,
          0,
          TAU,
        );
        c.fill();
      }
      star.in -= elapsed;
      if (star.in < 0 && !still) {
        star = {
          in: 7 + Math.random() * 9,
          t: 0.7,
          x: width * (0.3 + Math.random() * 0.6),
          y: 60 + Math.random() * sea * 0.3,
        };
      }
      if (star.t > 0) {
        star.t -= elapsed;
        const run = (0.7 - star.t) * 210;
        const tail = c.createLinearGradient(
          star.x - run,
          star.y + run * 0.55,
          star.x - run + 48,
          star.y + run * 0.55 - 26,
        );
        tail.addColorStop(0, 'rgba(255,246,216,.95)');
        tail.addColorStop(1, 'rgba(255,246,216,0)');
        c.globalAlpha = Math.max(0, Math.min(1, star.t * 3));
        c.strokeStyle = tail;
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(star.x - run, star.y + run * 0.55);
        c.lineTo(star.x - run + 48, star.y + run * 0.55 - 26);
        c.stroke();
      }

      c.globalAlpha = 1;
      const disc = small ? 15 : 30;
      const sunY = sea + 2 + now.lift * (small ? 62 : 104);
      c.save();
      c.beginPath();
      c.rect(0, 0, width, sea);
      c.clip();
      c.fillStyle = now.sun;
      c.beginPath();
      c.arc(width * 0.68, sunY, disc, 0, TAU);
      c.fill();
      if (now.moon > 0.02) {
        c.globalAlpha = now.moon;
        c.fillStyle = '#f3edff';
        c.beginPath();
        c.arc(width * 0.76, sea - (small ? 52 : 92), disc * 0.42, 0, TAU);
        c.fill();
      }
      c.restore();
      drawCity(c, width, sea, small, t);

      const water = c.createLinearGradient(0, sea, 0, height);
      water.addColorStop(0, now.sea[0]);
      water.addColorStop(0.2, now.sea[1]);
      water.addColorStop(0.55, '#2c2277');
      water.addColorStop(1, '#170a31');
      c.fillStyle = water;
      c.fillRect(0, sea, width, height - sea);
      c.fillStyle = '#ffe27a';
      for (let i = 0; i < 5; i++) {
        const long = (small ? 14 : 34) - i * 4 + Math.sin(t * 2 + i) * 5;
        c.globalAlpha = 0.75 - i * 0.13;
        c.fillRect(width * 0.68 - long / 2, sea + 4 + i * 6, long, 1.6);
      }
      c.globalAlpha = 1;

      const scale = small ? 0.42 : 0.92;
      const ease = 1 - (1 - swap) ** 3;
      const home = width * (small ? 0.5 : 0.46);
      if (leaving)
        berth(leaving, home + ease * (width + 90), sea, scale, still);
      berth(shown, home - (1 - ease) * (width + 90), sea + 1, scale, still);

      c.strokeStyle = '#a8eef1';
      for (let row = 0; row < 3; row++) {
        c.globalAlpha = 0.62 - row * 0.18;
        c.lineWidth = 1.4;
        c.beginPath();
        for (let x = 0; x <= width + 6; x += 6)
          c.lineTo(
            x,
            sea +
              3 +
              row * 8 +
              Math.sin(x * 0.085 + t * (1.9 - row * 0.4) + row * 2) *
                (1.7 + splash * 3.4),
          );
        c.stroke();
      }
      if (splash > 0) {
        c.fillStyle = '#e6fbff';
        for (let i = 0; i < 12; i++) {
          const k = 1 - splash;
          const a = -Math.PI * (0.14 + (i / 11) * 0.72);
          const reach = (26 + noise(i) * 34) * (small ? 0.5 : 1);
          c.globalAlpha = splash;
          c.beginPath();
          c.arc(
            home + Math.cos(a) * reach * k * 1.5,
            sea +
              Math.sin(a) * reach * Math.sin(Math.min(1, k * 1.2) * Math.PI),
            1.9,
            0,
            TAU,
          );
          c.fill();
        }
      }

      const deep = height - sea;
      c.globalAlpha = 0.85;
      for (let i = 0; i < (small ? 2 : 5); i++)
        drawKelp(
          c,
          width * (small ? 0.24 + i * 0.5 : 0.08 + i * 0.21),
          height + 4,
          Math.min(deep * 0.52, 44 + noise(i + 60) * 48),
          t,
          i * 2.1,
          i % 2 ? '#1f6b78' : '#2a8a86',
        );
      for (const f of still ? [] : fish.slice(0, small ? 2 : 4)) {
        f.x += f.v * elapsed;
        const x = (((f.x % (width + 40)) + width + 40) % (width + 40)) - 20;
        c.globalAlpha = 0.9;
        drawFish(
          c,
          x,
          sea + 26 + deep * f.y * 0.8 + Math.sin(t + f.y * 20) * 3,
          small ? f.s * 0.7 : f.s,
          Math.sign(f.v),
          Math.sin(t * 8 + f.y * 9),
          f.v > 0 ? '#ff8f5f' : '#7d5be0',
          '#ffe6a8',
        );
      }
      c.strokeStyle = '#c8f2fa';
      c.lineWidth = 1;
      for (const b of still ? [] : bubbles) {
        b.y -= (b.v * elapsed) / Math.max(1, deep);
        if (b.y < 0.06) {
          b.y = 1;
          b.x = Math.random();
        }
        c.globalAlpha = 0.6;
        c.beginPath();
        c.arc(
          b.x * width + Math.sin(t * 2 + b.r * 9) * 3,
          sea + b.y * deep,
          b.r,
          0,
          TAU,
        );
        c.stroke();
      }
      if (light) {
        const glow = c.createRadialGradient(
          light.x,
          light.y,
          0,
          light.x,
          light.y,
          110,
        );
        glow.addColorStop(0, 'rgba(255,140,200,.24)');
        glow.addColorStop(1, 'rgba(255,140,200,0)');
        c.globalAlpha = 1;
        c.fillStyle = glow;
        c.fillRect(0, light.y - 110, width, 220);
      }
      c.globalAlpha = 1;
    });

    function move(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      const rect = rail!.getBoundingClientRect();
      light = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    function leave() {
      light = null;
    }
    rail.addEventListener('pointermove', move, { passive: true });
    rail.addEventListener('pointerleave', leave);
    return () => {
      stop();
      resize.disconnect();
      rail.removeEventListener('pointermove', move);
      rail.removeEventListener('pointerleave', leave);
    };
  }, []);

  return <canvas ref={canvas} className="coast-tide" aria-hidden="true" />;
}
