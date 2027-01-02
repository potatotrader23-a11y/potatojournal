'use client';

import { useEffect, useRef } from 'react';
import { observeCoastFrames, wakeCoast } from './clock';
import { drawKelp } from './deep';

// The page's own sky, city and sea carry on behind the sidebar. This only adds
// a little kelp at its foot, once the foot is under water, and a light that
// follows the mouse.

/** Room for the tallest kelp. The rest of the sidebar needs no canvas. */
const tall = 112;

export function CoastTide() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const lamp = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const light = lamp.current;
    const c = element?.getContext('2d');
    const rail = element?.parentElement;
    const page = rail?.parentElement;
    if (!element || !light || !c || !rail || !page) return;
    let width = 0;
    let height = 0;
    let t = 0;
    /** The waterline, from the top of the page. */
    let surface = 0;
    let lookIn = 0;
    let empty = true;

    const resize = new ResizeObserver(() => {
      width = rail.clientWidth;
      height = rail.clientHeight;
      lookIn = 0;
      wakeCoast();
    });
    resize.observe(rail);

    const stop = observeCoastFrames(element, (_time, elapsed, still) => {
      if (width < 2 || height < 2) return;
      t += elapsed;
      // Headers differ from page to page; twice a second is often enough.
      if (still || (lookIn -= elapsed) <= 0) {
        lookIn = 0.5;
        const header = page.querySelector(
          '.causeway-hero, [data-coast-heading]',
        );
        surface = header
          ? header.getBoundingClientRect().bottom -
            page.getBoundingClientRect().top
          : 0;
      }
      const deep = height - surface + window.scrollY;
      const grown = Math.min(1, Math.max(0, (deep - 90) / 150));
      if (!grown && empty) return;

      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      const w = Math.round(width * ratio);
      const h = Math.round(tall * ratio);
      if (element.width !== w || element.height !== h) {
        element.width = w;
        element.height = h;
      }
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, width, tall);
      empty = !grown;
      if (empty) return;
      const small = width < 120;
      c.globalAlpha = 0.8 * grown;
      for (let i = 0; i < (small ? 2 : 5); i++)
        drawKelp(
          c,
          width * (small ? 0.24 + i * 0.5 : 0.07 + i * 0.19),
          tall + 4,
          (46 + ((i * 37) % 48)) * (0.5 + grown * 0.5),
          t,
          i * 2.1,
          i % 2 ? '#1f6b78' : '#2a8a86',
        );
      c.globalAlpha = 1;
    });

    function move(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      const box = rail!.getBoundingClientRect();
      light!.style.translate =
        (event.clientX - box.left).toFixed(0) +
        'px ' +
        (event.clientY - box.top + rail!.scrollTop).toFixed(0) +
        'px';
      light!.dataset.on = '';
    }
    function leave() {
      delete light!.dataset.on;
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

  return (
    <>
      <canvas ref={canvas} className="coast-tide" aria-hidden="true" />
      <span ref={lamp} className="coast-lamp" aria-hidden="true" />
    </>
  );
}
