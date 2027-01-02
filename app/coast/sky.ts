import { coastSkyAt, paintCoast } from '@/lib/coast-sky';
import { wakeCoast } from './clock';

export const skyPreference = 'potato-coast-sky';
export const effectsPreference = 'potato-coast-effects';

let current = coastSkyAt(null);

/** The sky every scene should draw right now. */
export const coastSky = () => current;

let zone: string | null = 'Europe/London';

export function repaintCoast() {
  current = paintCoast(coastSkyAt, undefined, zone);
  wakeCoast();
}

/** Home has the reader's own sky; everywhere else it is London's. */
export function followSky(next: string | null) {
  if (next === zone) return;
  zone = next;
  repaintCoast();
}

/** The wide scenes stretch to fit, so this keeps the sun and moon round. */
export function keepRound(element: Element, width: number, height: number) {
  const resize = new ResizeObserver(() => {
    const box = element.getBoundingClientRect();
    if (!box.width || !box.height) return;
    (element as HTMLElement | SVGElement).style.setProperty(
      '--coast-round',
      ((box.height * width) / (box.width * height)).toFixed(3),
    );
  });
  resize.observe(element);
  return () => resize.disconnect();
}
