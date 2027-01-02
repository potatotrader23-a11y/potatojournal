type CoastFrame = (time: number, elapsed: number, staticFrame: boolean) => void;
type Client = { draw: CoastFrame; visible: boolean };

const clients = new Map<HTMLElement, Client>();
let observer: IntersectionObserver | undefined;
let themeObserver: MutationObserver | undefined;
let reducedMotion: MediaQueryList | undefined;
let frame = 0;
let previous: number | undefined;
let pace = 1;

/** How fast the scenes run. 1 is their own speed. */
export function paceCoast(next: number) {
  pace = next;
}

export function coastSelected() {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.dataset.theme === 'gta-6'
  );
}

/** True when nothing should move: the device asks for it, or Calm is on. */
export function coastStill() {
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.dataset.effects === 'calm'
  );
}

function stop() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  previous = undefined;
}

function draw(time: number) {
  frame = 0;
  const elapsed = Math.min(0.05, (time - (previous ?? time)) / 1000) * pace;
  previous = time;
  for (const { draw: render, visible } of clients.values()) {
    if (visible) render(time, elapsed, false);
  }
  wakeCoast();
}

export function wakeCoast() {
  if (
    !coastSelected() ||
    document.hidden ||
    ![...clients.values()].some(({ visible }) => visible)
  ) {
    stop();
    return;
  }
  if (
    reducedMotion?.matches ||
    document.documentElement.dataset.effects === 'calm'
  ) {
    stop();
    for (const { draw: render, visible } of clients.values()) {
      if (visible) render(0, 0, true);
    }
    return;
  }
  if (!frame) frame = requestAnimationFrame(draw);
}

function observe() {
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion.addEventListener('change', wakeCoast);
  document.addEventListener('visibilitychange', wakeCoast);
  themeObserver = new MutationObserver(wakeCoast);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-effects'],
  });
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const target = entry.target;
      if (!(target instanceof HTMLElement)) continue;
      const client = clients.get(target);
      if (client) client.visible = entry.isIntersecting;
    }
    wakeCoast();
  });
}

export function observeCoastFrames(
  element: HTMLElement,
  drawFrame: CoastFrame,
) {
  if (!clients.size) observe();
  clients.set(element, { draw: drawFrame, visible: false });
  observer?.observe(element);
  wakeCoast();

  return () => {
    observer?.unobserve(element);
    clients.delete(element);
    if (clients.size) {
      wakeCoast();
      return;
    }
    stop();
    observer?.disconnect();
    themeObserver?.disconnect();
    reducedMotion?.removeEventListener('change', wakeCoast);
    document.removeEventListener('visibilitychange', wakeCoast);
  };
}
