'use client';

import { useEffect, useRef } from 'react';
import { observeCoastFrames, wakeCoast } from './clock';

// Winning days become small sunrises. One canvas behind the calendar draws them all.

const TAU = Math.PI * 2;
const winning =
  "[data-coast-result='win'], button[data-tone='positive'][data-coast-net]";

type Cell = {
  element: HTMLElement;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  corner: number;
  glow: number;
  sparks: number;
  seed: number;
  start: number;
  lift: number;
};
type Burst = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
};

const fraction = (value: number) => value - Math.floor(value);

function raySprite(ratio: number) {
  const sprite = document.createElement('canvas');
  const size = Math.round(200 * ratio);
  sprite.width = size;
  sprite.height = size;
  const c = sprite.getContext('2d');
  if (!c) return sprite;
  c.scale(ratio, ratio);
  const fade = c.createRadialGradient(100, 100, 0, 100, 100, 98);
  fade.addColorStop(0, 'rgba(255,226,122,1)');
  fade.addColorStop(0.3, 'rgba(255,226,122,.7)');
  fade.addColorStop(0.85, 'rgba(255,226,122,0)');
  c.fillStyle = fade;
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const angle = (i * TAU) / 16;
    c.moveTo(100, 100);
    c.arc(100, 100, 98, angle - 0.088, angle + 0.088);
    c.closePath();
  }
  c.fill();
  return sprite;
}

function star(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  turn: number,
) {
  const inner = size * 0.24;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const radius = i % 2 ? inner : size;
    const angle = turn + (i * TAU) / 8;
    c.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  c.fill();
}

function wave(
  c: CanvasRenderingContext2D,
  cell: Cell,
  top: number,
  shift: number,
) {
  c.beginPath();
  c.moveTo(cell.x, cell.y + cell.h);
  for (let x = 0; x <= cell.w + 4; x += 4)
    c.lineTo(cell.x + x, top + Math.sin((x + shift) * 0.262) * 2.3);
  c.lineTo(cell.x + cell.w, cell.y + cell.h);
  c.fill();
}

export function CoastSunrise() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    const host = element?.parentElement;
    if (!element || !context || !host) return;
    const c = context;
    const section = host.closest<HTMLElement>('[data-coast-reveal]');
    let cells: Cell[] = [];
    let bursts: Burst[] = [];
    let width = 0;
    let height = 0;
    let t = 0;
    let rays: HTMLCanvasElement | null = null;
    let raysRatio = 0;
    let over: HTMLElement | null = null;
    let stale = true;

    // Layout position, so cells that are still sliding in are not misread.
    function place(target: HTMLElement) {
      let x = 0;
      let y = 0;
      let node: HTMLElement | null = target;
      while (node && node !== host) {
        x += node.offsetLeft;
        y += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }
      return { x, y };
    }

    function measure() {
      stale = false;
      const before = new Map(cells.map((cell) => [cell.id, cell]));
      width = host!.scrollWidth;
      height = host!.scrollHeight;
      cells = [...host!.querySelectorAll<HTMLElement>(winning)].map(
        (target, index) => {
          const id = target.getAttribute('aria-label') ?? String(index);
          const net = Number(target.dataset.coastNet) || 1;
          const known = before.get(id);
          return {
            element: target,
            id,
            ...place(target),
            w: target.offsetWidth,
            h: target.offsetHeight,
            corner: parseFloat(getComputedStyle(target).borderRadius) || 0,
            glow: Math.min(1, 0.5 + net * 0.1),
            sparks: net >= 3 ? 6 : 4,
            seed: index * 7.3 + net,
            start: known?.start ?? t + index * 0.045,
            lift: known?.lift ?? 0,
          };
        },
      );
    }

    const refresh = () => {
      stale = true;
      wakeCoast();
    };
    const resize = new ResizeObserver(refresh);
    resize.observe(host);
    const changes = new MutationObserver(refresh);
    changes.observe(host, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'aria-label',
        'data-coast-net',
        'data-coast-result',
        'data-tone',
      ],
    });

    const stop = observeCoastFrames(element, (_time, elapsed, still) => {
      if (section?.dataset.coastReveal === 'wait') return;
      t += elapsed;
      if (stale) measure();
      if (!width || !height) return;
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (element.width !== w || element.height !== h) {
        element.width = w;
        element.height = h;
        element.style.width = width + 'px';
        element.style.height = height + 'px';
      }
      if (!rays || raysRatio !== ratio) {
        rays = raySprite(ratio);
        raysRatio = ratio;
      }
      element.dataset.ready = '';
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, width, height);

      for (const cell of cells) {
        const small = cell.w < 70;
        const age = still ? 9 : t - cell.start;
        if (age < 0) continue;
        const k = Math.min(1, age / 1.05);
        // Overshoots a little, then settles.
        const rise = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
        cell.lift +=
          ((over === cell.element ? 1 : 0) - cell.lift) *
          Math.min(1, elapsed * 7);
        c.save();
        c.beginPath();
        c.roundRect(cell.x, cell.y, cell.w, cell.h, cell.corner);
        c.clip();
        c.globalAlpha = Math.min(1, age * 4);
        const sky = c.createLinearGradient(
          cell.x,
          cell.y,
          cell.x + cell.w * 0.45,
          cell.y + cell.h,
        );
        sky.addColorStop(0, '#24407f');
        sky.addColorStop(0.55, '#1a5a78');
        sky.addColorStop(1, '#15707a');
        c.fillStyle = sky;
        c.fillRect(cell.x, cell.y, cell.w, cell.h);

        const sunX = cell.x + cell.w - (small ? 12 : 17) - (1 - rise) * 44;
        const sunY =
          cell.y +
          (small ? 12 : 16) +
          (1 - rise) * (cell.h - (small ? 12 : 16));
        const spread = 200 * (1 + cell.lift * 0.4);
        c.save();
        c.translate(sunX, sunY);
        c.rotate(t * 0.21 + cell.seed);
        c.globalAlpha =
          Math.min(1, age) *
          cell.glow *
          ((small ? 0.28 : 0.46) + cell.lift * 0.26);
        c.drawImage(rays, -spread / 2, -spread / 2, spread, spread);
        c.restore();

        c.globalAlpha = 0.32;
        c.fillStyle = '#2ee6c5';
        wave(c, cell, cell.y + cell.h - 10, t * 8 + cell.seed * 9);
        c.globalAlpha = 0.62;
        c.fillStyle = '#0e4f6c';
        wave(c, cell, cell.y + cell.h - 5, -t * 6 + cell.seed * 5);

        const sweep = fraction((t + cell.seed * 0.83) / 6.5);
        if (sweep > 0.7 && !still) {
          const at = cell.x - 40 + ((sweep - 0.7) / 0.3) * (cell.w + 80);
          const shine = c.createLinearGradient(at - 16, 0, at + 16, 7);
          shine.addColorStop(0, 'rgba(255,243,196,0)');
          shine.addColorStop(0.5, 'rgba(255,243,196,.34)');
          shine.addColorStop(1, 'rgba(255,243,196,0)');
          c.globalAlpha = 1;
          c.fillStyle = shine;
          c.fillRect(at - 30, cell.y, 60, cell.h);
        }

        c.fillStyle = '#ffe27a';
        for (let i = 0; i < cell.sparks; i++) {
          const phase = still
            ? 0.25 + i * 0.1
            : fraction(t / 4.2 + cell.seed * 0.31 + i * 0.29);
          c.globalAlpha =
            Math.min(1, phase * 6, (1 - phase) * 2.4) * Math.min(1, age);
          star(
            c,
            cell.x +
              cell.w * (0.08 + fraction(cell.seed * 0.17 + i * 0.37) * 0.8),
            cell.y + cell.h - 8 - phase * Math.min(58, cell.h * 0.82),
            (small ? 2.4 : 3) + (i % 3) * 0.8,
            phase * 2,
          );
        }

        c.globalAlpha = Math.min(1, age * 2);
        const radius = (small ? 4.8 : 6.4) * (1 + cell.lift * 0.25);
        c.fillStyle = '#ffd94a';
        c.beginPath();
        c.arc(sunX, sunY, radius, 0, TAU);
        c.fill();
        c.strokeStyle = '#fff0b3';
        c.lineWidth = 1.4;
        c.lineCap = 'round';
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const angle = t * 0.35 + (i * TAU) / 8;
          c.moveTo(
            sunX + Math.cos(angle) * (radius + 2.2),
            sunY + Math.sin(angle) * (radius + 2.2),
          );
          c.lineTo(
            sunX + Math.cos(angle) * (radius + 4.8),
            sunY + Math.sin(angle) * (radius + 4.8),
          );
        }
        c.stroke();
        c.restore();
      }

      // Sparkles that leave the cell when you point at a winning day.
      c.fillStyle = '#ffe9a0';
      bursts = bursts.filter((spark) => {
        spark.life -= elapsed;
        spark.vy += 130 * elapsed;
        spark.x += spark.vx * elapsed;
        spark.y += spark.vy * elapsed;
        c.globalAlpha = Math.max(0, Math.min(1, spark.life * 2));
        star(c, spark.x, spark.y, spark.size, spark.life * 5);
        return spark.life > 0;
      });
      c.globalAlpha = 1;
    });

    function point(event: PointerEvent) {
      const found =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(winning)
          : null;
      if (found === over) return;
      over = found;
      const cell = cells.find((item) => item.element === found);
      if (!cell) return;
      for (let i = 0; i < 14; i++) {
        const angle = -Math.PI * (0.08 + Math.random() * 0.84);
        const speed = 50 + Math.random() * 80;
        bursts.push({
          x: cell.x + cell.w * (0.3 + Math.random() * 0.4),
          y: cell.y + cell.h * 0.62,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.5 + Math.random() * 0.5,
          size: 2.4 + Math.random() * 2.6,
        });
      }
    }
    function leave() {
      over = null;
    }
    host.addEventListener('pointerover', point, { passive: true });
    host.addEventListener('pointerleave', leave);
    return () => {
      stop();
      resize.disconnect();
      changes.disconnect();
      host.removeEventListener('pointerover', point);
      host.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      className="coast-sunrise coast-only"
      aria-hidden="true"
    />
  );
}
