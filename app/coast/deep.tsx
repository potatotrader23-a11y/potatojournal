'use client';

import { useEffect, useRef } from 'react';
import { observeCoastFrames, wakeCoast } from './clock';

// Everything below the shoreline. The page is a dive: light at the surface, a reef at the end.

const TAU = Math.PI * 2;
const random = Math.random;
const between = (low: number, high: number) => low + random() * (high - low);
const wrap = (value: number, size: number) => ((value % size) + size) % size;

type Point = { x: number; y: number };
type Fish = { dx: number; dy: number; ox: number; oy: number; phase: number };
type School = {
  x: number;
  y: number;
  dir: number;
  speed: number;
  size: number;
  depth: number;
  color: string;
  stripe: string;
  fish: Fish[];
};
type Bubble = Point & { r: number; v: number; phase: number; life: number };

const schoolColors = [
  ['#5b3aa6', '#2ee6c5'],
  ['#6a3296', '#ff8cc0'],
  ['#4a3f9c', '#ffd98a'],
] as const;

function makeSchool(w: number, h: number, index: number): School {
  const size = between(5.5, 10.5);
  const count = Math.round(between(6, 12));
  const dir = random() < 0.5 ? 1 : -1;
  const [color, stripe] = schoolColors[index % schoolColors.length];
  return {
    x: random() * w,
    y: random() * h,
    dir,
    speed: between(16, 34),
    size,
    depth: between(0.55, 0.95),
    color,
    stripe,
    fish: Array.from({ length: count }, () => ({
      dx: between(-size * 8, size * 8),
      dy: between(-size * 4.5, size * 4.5),
      ox: 0,
      oy: 0,
      phase: random() * TAU,
    })),
  };
}

export function drawFish(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  dir: number,
  beat: number,
  color: string,
  stripe: string,
) {
  c.save();
  c.translate(x, y);
  c.scale(dir * s, s);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(1.5, 0);
  c.quadraticCurveTo(0.4, -0.85, -1, -0.12);
  c.lineTo(-1.75, -0.62 + beat * 0.34);
  c.lineTo(-1.45, beat * 0.2);
  c.lineTo(-1.75, 0.62 + beat * 0.34);
  c.lineTo(-1, 0.12);
  c.quadraticCurveTo(0.4, 0.85, 1.5, 0);
  c.fill();
  c.strokeStyle = stripe;
  c.lineWidth = 0.16;
  c.beginPath();
  c.moveTo(1, -0.06);
  c.quadraticCurveTo(0.1, -0.3, -0.85, 0);
  c.stroke();
  c.fillStyle = '#fff4ee';
  c.beginPath();
  c.arc(0.92, -0.16, 0.12, 0, TAU);
  c.fill();
  c.restore();
}

function drawManta(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  dir: number,
  flap: number,
) {
  const tip = flap * 0.5;
  c.save();
  c.translate(x, y);
  c.scale(dir * s, s);
  const skin = c.createLinearGradient(0, -1, 0, 1);
  skin.addColorStop(0, '#5a3aa3');
  skin.addColorStop(1, '#2b175c');
  c.fillStyle = skin;
  c.beginPath();
  c.moveTo(1.15, -0.1);
  c.quadraticCurveTo(0.9, -0.34, 0.5, -0.3);
  c.quadraticCurveTo(0.2, -0.9 - tip, -0.55, -1.5 - tip);
  c.quadraticCurveTo(-0.35, -0.6, -0.72, -0.06);
  c.quadraticCurveTo(-0.35, 0.5, -0.5, 1.05 + tip);
  c.quadraticCurveTo(0.25, 0.62 + tip * 0.5, 0.5, 0.2);
  c.quadraticCurveTo(0.9, 0.24, 1.15, 0.06);
  c.fill();
  c.strokeStyle = '#3a2276';
  c.lineWidth = 0.05;
  c.beginPath();
  c.moveTo(-0.7, 0);
  c.quadraticCurveTo(-1.3, flap * 0.16, -2, flap * -0.12);
  c.stroke();
  c.fillStyle = '#8a6be0';
  for (const [px, py] of [
    [0.25, -0.42],
    [0.02, -0.66],
    [-0.14, -0.38],
    [0.18, 0.28],
    [-0.1, 0.42],
  ]) {
    c.beginPath();
    c.arc(px, py, 0.045, 0, TAU);
    c.fill();
  }
  c.restore();
}

function drawTurtle(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  dir: number,
  stroke: number,
) {
  c.save();
  c.translate(x, y);
  c.scale(dir * s, s);
  c.rotate(-0.08 + stroke * 0.03);
  c.fillStyle = '#2b7f83';
  c.save();
  c.translate(0.45, 0.12);
  c.rotate(0.5 + stroke * 0.75);
  c.beginPath();
  c.ellipse(-0.25, 0.42, 0.2, 0.62, 0.55, 0, TAU);
  c.fill();
  c.restore();
  c.beginPath();
  c.ellipse(-0.82, 0.24, 0.34, 0.15, 0.55 - stroke * 0.3, 0, TAU);
  c.ellipse(1.1, -0.06, 0.3, 0.22, -0.15, 0, TAU);
  c.fill();
  const shell = c.createLinearGradient(0, -0.6, 0, 0.4);
  shell.addColorStop(0, '#a8559f');
  shell.addColorStop(1, '#4e2a84');
  c.fillStyle = shell;
  c.beginPath();
  c.moveTo(-0.98, 0.18);
  c.quadraticCurveTo(-0.5, -0.78, 0.3, -0.62);
  c.quadraticCurveTo(0.86, -0.46, 0.94, 0.14);
  c.quadraticCurveTo(0, 0.5, -0.98, 0.18);
  c.fill();
  c.strokeStyle = '#e19ac0';
  c.lineWidth = 0.045;
  c.beginPath();
  c.moveTo(-0.45, -0.38);
  c.lineTo(-0.28, 0.28);
  c.moveTo(0.1, -0.6);
  c.lineTo(0.16, 0.34);
  c.moveTo(0.56, -0.48);
  c.lineTo(0.6, 0.26);
  c.stroke();
  c.fillStyle = '#fff4ee';
  c.beginPath();
  c.arc(1.2, -0.12, 0.045, 0, TAU);
  c.fill();
  c.restore();
}

function drawJelly(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  t: number,
  tint: string,
  alpha: number,
) {
  const pulse = Math.sin(t * 1.9);
  const wide = s * (1 + pulse * 0.1);
  const tall = s * (0.86 - pulse * 0.09);
  c.globalAlpha = alpha * 0.5;
  const glow = c.createRadialGradient(x, y, 0, x, y, s * 3.4);
  glow.addColorStop(0, `rgba(${tint},.42)`);
  glow.addColorStop(1, `rgba(${tint},0)`);
  c.fillStyle = glow;
  c.fillRect(x - s * 3.4, y - s * 3.4, s * 6.8, s * 6.8);
  c.globalAlpha = alpha * 0.75;
  c.strokeStyle = `rgba(${tint},.8)`;
  c.lineWidth = Math.max(1, s * 0.07);
  for (let i = -3; i <= 3; i++) {
    const long = s * (2.1 + (i % 2 ? 0.7 : 0));
    c.beginPath();
    c.moveTo(x + (i / 3.4) * wide * 0.8, y + tall * 0.1);
    c.bezierCurveTo(
      x + (i / 3.4) * wide * 0.7 + Math.sin(t * 2 + i) * s * 0.3,
      y + long * 0.35,
      x + (i / 3.4) * wide * 0.6 - Math.sin(t * 2 + i) * s * 0.34,
      y + long * 0.7,
      x + (i / 3.4) * wide * 0.5 + Math.sin(t * 1.7 + i * 2) * s * 0.3,
      y + long,
    );
    c.stroke();
  }
  const bell = c.createLinearGradient(0, y - tall, 0, y + tall * 0.3);
  bell.addColorStop(0, `rgba(255,244,238,.6)`);
  bell.addColorStop(0.35, `rgba(${tint},.62)`);
  bell.addColorStop(1, `rgba(${tint},.28)`);
  c.fillStyle = bell;
  c.beginPath();
  c.moveTo(x - wide, y + tall * 0.16);
  c.bezierCurveTo(
    x - wide,
    y - tall * 1.25,
    x + wide,
    y - tall * 1.25,
    x + wide,
    y + tall * 0.16,
  );
  for (let i = 3; i >= -3; i--)
    c.quadraticCurveTo(
      x + ((i + 0.5) / 3.5) * wide,
      y + tall * 0.4,
      x + (i / 3.5) * wide,
      y + tall * 0.16,
    );
  c.fill();
}

export function drawKelp(
  c: CanvasRenderingContext2D,
  x: number,
  floor: number,
  tall: number,
  t: number,
  phase: number,
  color: string,
) {
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, floor);
  const at = (k: number) => x + Math.sin(t * 0.9 + phase + k * 3) * k * 13;
  for (let k = 0.1; k <= 1.001; k += 0.1) c.lineTo(at(k), floor - tall * k);
  c.stroke();
  for (let i = 1; i < 9; i++) {
    const k = i / 9;
    const side = i % 2 ? 1 : -1;
    c.beginPath();
    c.ellipse(
      at(k) + side * 7,
      floor - tall * k - 3,
      8.5,
      2.9,
      side * -0.55 + Math.sin(t + phase + k * 4) * 0.16,
      0,
      TAU,
    );
    c.fill();
  }
  c.lineCap = 'butt';
}

function drawCoral(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  seed: number,
) {
  c.strokeStyle = color;
  c.lineCap = 'round';
  const branch = (
    bx: number,
    by: number,
    angle: number,
    length: number,
    level: number,
  ) => {
    const ex = bx + Math.cos(angle) * length;
    const ey = by + Math.sin(angle) * length;
    c.lineWidth = Math.max(2, (level + 1) * size * 0.05);
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(ex, ey);
    c.stroke();
    if (!level) return;
    const lean = Math.sin(seed * 7 + level * 3) * 0.14;
    branch(ex, ey, angle - 0.46 + lean, length * 0.74, level - 1);
    branch(ex, ey, angle + 0.42 + lean, length * 0.7, level - 1);
  };
  branch(x, y, -Math.PI / 2, size * 0.34, 3);
  c.lineCap = 'butt';
}

export function CoastDeep() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    const page = element?.closest<HTMLElement>('#workspace-content');
    if (!element || !context || !page) return;
    const c = context;
    const box = page;
    let width = 0;
    let height = 0;
    let surface = 0;
    let pageHeight = 0;
    let schools: School[] = [];
    let motes: (Point & { s: number; p: number; z: number })[] = [];
    let bubbles: Bubble[] = [];
    let jellies: (Point & {
      s: number;
      p: number;
      z: number;
      pink: boolean;
    })[] = [];
    let giant: { kind: number; x: number; y: number; dir: number } | null =
      null;
    let giantIn = 3;
    let t = 0;
    let pointer: Point | null = null;
    let lastScroll = 0;

    function populate() {
      const small = width < 760;
      const count = small ? 2 : 5;
      schools = Array.from({ length: count }, (_, i) =>
        makeSchool(width, height + 240, i),
      );
      motes = Array.from({ length: small ? 26 : 64 }, () => ({
        x: random() * width,
        y: random() * height,
        s: between(0.6, 1.9),
        p: random() * TAU,
        z: between(0.3, 0.8),
      }));
      bubbles = Array.from({ length: small ? 12 : 26 }, () => ({
        x: random() * width,
        y: random() * height,
        r: between(1.4, 6),
        v: between(22, 58),
        phase: random() * TAU,
        life: Infinity,
      }));
      jellies = Array.from({ length: small ? 2 : 4 }, (_, i) => ({
        // Keep to the gaps beside headings.
        x: width * [0.56, 0.985, 0.66, 0.015][i],
        y: random() * (height + 400),
        s: between(15, 30),
        p: random() * TAU,
        z: between(0.6, 0.85),
        pink: i % 2 === 0,
      }));
    }

    function measure() {
      const header = box.querySelector<HTMLElement>(
        '.causeway-hero, [data-coast-heading]',
      );
      const top = box.getBoundingClientRect().top;
      surface = header ? header.getBoundingClientRect().bottom - top : 0;
      pageHeight = box.offsetHeight;
    }

    const resize = new ResizeObserver(() => {
      const next = element.getBoundingClientRect();
      const changed =
        Math.abs(next.width - width) > 1 || Math.abs(next.height - height) > 1;
      width = next.width;
      height = next.height;
      measure();
      if (changed && width && height) populate();
      wakeCoast();
    });
    resize.observe(element);
    resize.observe(box);

    const stop = observeCoastFrames(element, (_time, elapsed, still) => {
      if (width < 2 || height < 2) return;
      const ratio = Math.min(1.25, window.devicePixelRatio || 1);
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (element.width !== w || element.height !== h) {
        element.width = w;
        element.height = h;
      }
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, width, height);
      t += elapsed;
      const time = still ? 4 : t;
      // Distance from the top of the page to the top of this canvas.
      const scroll =
        element.getBoundingClientRect().top - box.getBoundingClientRect().top;
      const moved = scroll - lastScroll;
      lastScroll = scroll;
      const line = surface - scroll;
      if (line > height) return;
      const span = Math.max(1, pageHeight - surface);
      const depthAt = (y: number) =>
        Math.min(1, Math.max(0, (y - line) / span));

      c.save();
      c.beginPath();
      c.rect(0, Math.max(0, line), width, height);
      c.clip();

      // Sunlight through the surface, fading as you go down.
      const reach = 760;
      if (line > -reach) {
        for (let i = 0; i < 6; i++) {
          const x =
            width * (0.02 + i * 0.19) + Math.sin(time * 0.22 + i * 1.7) * 30;
          const wide = 70 + (i % 3) * 46;
          const shine = 0.05 + Math.sin(time * 0.55 + i * 2.1) * 0.022;
          // Nested slices give each ray a soft edge.
          for (let edge = 0; edge < 4; edge++) {
            const inset = (wide / 9) * edge;
            const beam = c.createLinearGradient(0, line, 0, line + reach);
            beam.addColorStop(0, `rgba(110,222,232,${shine})`);
            beam.addColorStop(0.42, `rgba(146,112,240,${shine * 0.62})`);
            beam.addColorStop(1, 'rgba(146,112,240,0)');
            c.globalAlpha = 1;
            c.fillStyle = beam;
            c.beginPath();
            c.moveTo(x + inset, line);
            c.lineTo(x + wide - inset, line);
            c.lineTo(x + wide * 2.2 - 230 - inset * 2.2, line + reach);
            c.lineTo(x - 250 + inset * 2.2, line + reach);
            c.fill();
          }
        }
      }

      c.fillStyle = '#b9a6f0';
      for (const m of motes) {
        m.y -= moved * m.z + elapsed * 4;
        m.x += Math.sin(time * 0.4 + m.p) * elapsed * 5;
        c.globalAlpha = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(time * 1.3 + m.p));
        c.beginPath();
        c.arc(wrap(m.x, width), wrap(m.y, height), m.s, 0, TAU);
        c.fill();
      }

      giantIn -= elapsed;
      if (!still && !giant && giantIn < 0) {
        const dir = random() < 0.5 ? 1 : -1;
        giant = {
          kind: random() < 0.55 ? 0 : 1,
          dir,
          x: dir > 0 ? -150 : width + 150,
          y: between(0.25, 0.75) * height,
        };
      }
      if (giant && !still) {
        giant.x += giant.dir * elapsed * (giant.kind ? 34 : 46);
        giant.y -= moved * 0.75;
        const lift = Math.sin(time * 0.5) * 14;
        c.globalAlpha = 0.5;
        if (giant.kind)
          drawTurtle(
            c,
            giant.x,
            giant.y + lift,
            38,
            giant.dir,
            Math.sin(time * 1.5),
          );
        else
          drawManta(
            c,
            giant.x,
            giant.y + lift,
            62,
            giant.dir,
            Math.sin(time * 1.35),
          );
        if (giant.x < -190 || giant.x > width + 190) {
          giant = null;
          giantIn = between(9, 20);
        }
      }

      for (const school of still ? [] : schools) {
        school.x += school.dir * school.speed * elapsed;
        school.y -= moved * school.depth;
        const tall = height + 240;
        const cx = wrap(school.x + 140, width + 280) - 140;
        const cy = wrap(school.y, tall) - 120;
        for (const f of school.fish) {
          const x = cx + f.dx + f.ox;
          const y = cy + f.dy + f.oy + Math.sin(time * 1.3 + f.phase) * 4;
          if (pointer) {
            const ax = x - pointer.x;
            const ay = y - pointer.y;
            const near = Math.hypot(ax, ay);
            if (near < 120) {
              const push = (120 - near) * 5.5 * elapsed;
              f.ox += (ax / (near || 1)) * push;
              f.oy += (ay / (near || 1)) * push;
            }
          }
          f.ox *= 1 - Math.min(1, elapsed * 0.9);
          f.oy *= 1 - Math.min(1, elapsed * 0.9);
          c.globalAlpha = 0.6 * school.depth;
          drawFish(
            c,
            x,
            y,
            school.size,
            school.dir,
            Math.sin(time * 8 + f.phase),
            school.color,
            school.stripe,
          );
        }
      }

      for (const j of still ? [] : jellies) {
        j.y -=
          moved * j.z +
          elapsed * (5 + Math.max(0, Math.sin(time * 1.9 + j.p)) * 13);
        const y = wrap(j.y, height + 400) - 200;
        const show = Math.min(1, Math.max(0, depthAt(y) * 2.2 - 0.3));
        if (show > 0.02)
          drawJelly(
            c,
            j.x + Math.sin(time * 0.3 + j.p) * 22,
            y,
            j.s,
            time + j.p,
            j.pink ? '255,111,178' : '70,226,214',
            show,
          );
      }

      const floor = pageHeight - scroll;
      if (floor < height + 190) {
        for (let row = 0; row < 2; row++) {
          const crest = floor - (row ? 46 : 84);
          c.globalAlpha = 1;
          if (row) {
            for (let i = 0; i < width / 150; i++)
              drawKelp(
                c,
                i * 150 + 40 + ((i * 53) % 60),
                crest + 26,
                72 + ((i * 37) % 64),
                time,
                i * 1.7,
                i % 2 ? '#1d6a70' : '#27837f',
              );
            for (let i = 0; i < width / 260; i++)
              drawCoral(
                c,
                i * 260 + 130 + ((i * 71) % 70),
                crest + 26,
                54 + ((i * 29) % 34),
                ['#c24a86', '#d9764a', '#8f4fc4'][i % 3],
                i + 1,
              );
          }
          const sand = c.createLinearGradient(0, crest, 0, floor);
          sand.addColorStop(0, row ? '#4d2a7c' : '#331a63');
          sand.addColorStop(1, '#1b0c3c');
          c.fillStyle = sand;
          c.beginPath();
          c.moveTo(0, floor + 2);
          for (let x = 0; x <= width + 30; x += 30)
            c.lineTo(
              x,
              crest +
                Math.sin(x * 0.006 + row * 2.2) * 17 +
                Math.sin(x * 0.017 + row) * 6,
            );
          c.lineTo(width + 30, floor + 2);
          c.fill();
        }
      }

      for (const b of still ? [] : bubbles) {
        b.y -= b.v * elapsed + moved * 0.9;
        b.life -= elapsed;
        const x = b.x + Math.sin(time * 2 + b.phase) * 5;
        let y = b.y;
        if (b.life === Infinity) y = wrap(b.y, height + 40) - 20;
        const size =
          b.r * (1 + (1 - Math.min(1, Math.max(0, y / height))) * 0.25);
        c.globalAlpha = Math.min(0.62, b.life);
        c.strokeStyle = '#bfe9f7';
        c.lineWidth = 1.1;
        c.beginPath();
        c.arc(x, y, size, 0, TAU);
        c.stroke();
        c.fillStyle = 'rgba(191,233,247,.16)';
        c.fill();
        c.fillStyle = '#f4fdff';
        c.beginPath();
        c.arc(x - size * 0.35, y - size * 0.38, size * 0.2, 0, TAU);
        c.fill();
      }
      bubbles = bubbles.filter((b) => b.life > 0);

      // The surface itself, seen from below.
      if (line > -30) {
        c.globalAlpha = 0.5;
        c.strokeStyle = '#9fe9ee';
        c.lineWidth = 1.5;
        c.beginPath();
        for (let x = 0; x <= width + 12; x += 12)
          c.lineTo(x, line + 3 + Math.sin(x * 0.035 + time * 1.5) * 2.4);
        c.stroke();
      }
      c.restore();
      c.globalAlpha = 1;
    });

    function move(event: PointerEvent) {
      const bounds = element!.getBoundingClientRect();
      pointer =
        event.pointerType === 'touch'
          ? null
          : { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      // A soft light follows the pointer across panels.
      const panel =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(
              '.causeway-stat, .causeway-gauge-stat, .causeway-inspector, .causeway-compare, .causeway-calendar-wrap, .causeway-trade-table tbody tr, .surface',
            )
          : null;
      if (panel) {
        const rect = panel.getBoundingClientRect();
        panel.style.setProperty('--glow-x', event.clientX - rect.left + 'px');
        panel.style.setProperty('--glow-y', event.clientY - rect.top + 'px');
      }
    }
    function leave() {
      pointer = null;
    }
    function puff(event: PointerEvent) {
      const bounds = element!.getBoundingClientRect();
      const y = event.clientY - bounds.top;
      if (y < surface - lastScroll) return;
      for (let i = 0; i < 9; i++)
        bubbles.push({
          x: event.clientX - bounds.left + between(-12, 12),
          y: y + between(-6, 8),
          r: between(1.6, 5),
          v: between(60, 130),
          phase: random() * TAU,
          life: between(0.7, 1.9),
        });
    }
    box.addEventListener('pointermove', move, { passive: true });
    box.addEventListener('pointerleave', leave);
    box.addEventListener('pointerdown', puff, { passive: true });
    window.addEventListener('scroll', wakeCoast, { passive: true });
    return () => {
      stop();
      resize.disconnect();
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerleave', leave);
      box.removeEventListener('pointerdown', puff);
      window.removeEventListener('scroll', wakeCoast);
    };
  }, []);

  return (
    <div className="coast-deep" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
