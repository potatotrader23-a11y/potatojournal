'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { CityGlow } from './city';
import { makeLife, type CoastSoundCue } from './engine.mjs';
import { observeCoastFrames, wakeCoast } from './clock';
import { coastSky } from './sky';

export function coastCue(cue: CoastSoundCue) {
  if (
    typeof document === 'undefined' ||
    document.documentElement.dataset.theme !== 'gta-6'
  )
    return;
  document.dispatchEvent(
    new CustomEvent<CoastSoundCue>('coast-sound', { detail: cue }),
  );
}

export function coastMood(wet: number, speed: number) {
  document.dispatchEvent(
    new CustomEvent('coast-mood', { detail: { wet, speed } }),
  );
}

/** Sets a style on the scene's shapes with these classes, only when it changes. */
function live(stage: HTMLElement, ...names: string[]) {
  const groups = names.map((name) => stage.getElementsByClassName(name));
  const last = new Map<string, WeakMap<Element, string>>();
  return (property: string, value: string) => {
    const known = last.get(property) ?? new WeakMap<Element, string>();
    last.set(property, known);
    for (const group of groups) {
      for (const shape of group) {
        if (known.get(shape) === value) continue;
        known.set(shape, value);
        (shape as SVGElement).style.setProperty(property, value);
      }
    }
  };
}

export function CoastLife({
  horizon = 0.7,
  sun = 0.59,
  progress = 0.25,
  loss = 0,
  road = false,
  bleed = false,
  quiet = false,
  sign = '',
  spot,
  city,
}: {
  horizon?: number;
  sun?: number;
  progress?: number;
  loss?: number;
  road?: boolean;
  /** Extend the sky above the scene to the top of its container. */
  bleed?: boolean;
  /** No airship. */
  quiet?: boolean;
  /** Text on the airship's display. */
  sign?: string;
  /** The day the car is parked on, as fractions of the scene. */
  spot?: { id: number; x: number; y: number; win: boolean; cheer: 0 | 1 | 2 };
  /** The city's traffic and its light on the water. */
  city?: RefObject<CityGlow>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef({ progress, loss, sign, spot });
  useEffect(() => {
    state.current = { progress, loss, sign, spot };
    wakeCoast();
  }, [progress, loss, sign, spot]);

  useEffect(() => {
    const element = canvas.current;
    const parent = element?.parentElement;
    const context = element?.getContext('2d');
    if (!element || !parent || !context) return;
    const life = makeLife();
    life.road = road;
    life.quiet = quiet;
    life.onGull = () => coastCue('gull');
    life.onSplash = () => coastCue('dive');
    let size = { width: 0, height: 0 };
    /** How much of the picture is behind the sidebar. */
    let start = 0;
    let seconds = 0;
    let wet = 0;
    let night = state.current.progress;
    let lastProgress = night;
    let speed = 0;
    let targetDepth = 0;
    let depth = 0;
    let lastMood = -1;
    let pathOffset = 0;
    let parked = state.current.spot?.id;
    let cheered = 0;
    const stage = (bleed && parent.parentElement) || parent;
    const style = stage.style;
    const sceneStyles = new Map<string, string>();
    function setSceneStyle(property: string, value: string) {
      if (sceneStyles.get(property) === value) return;
      sceneStyles.set(property, value);
      style.setProperty(property, value);
    }
    // These change on every frame of a drive, so they go straight to the few
    // shapes that use them. On the scene, each change restyled every window.
    const sky = live(stage, 'coast-sunset-dim', 'coast-sunset-sun');
    const layers = live(stage, 'coast-far', 'coast-city', 'coast-front');
    /** The heading's lines, measured by their letters, not their boxes. */
    function findWords() {
      const home = element!.getBoundingClientRect();
      const range = document.createRange();
      return [
        ...stage.querySelectorAll(
          '.causeway-hero-copy > :is(h1, p, ul, .coast-session, .causeway-periods)',
        ),
      ].map((line) => {
        // The title keeps a hidden copy for screen readers; skip that.
        range.selectNodeContents(
          line.querySelector(':scope > .sr-only')?.previousElementSibling ??
            line,
        );
        const box = range.getBoundingClientRect();
        return {
          left: box.left - home.left,
          right: box.right - home.left,
          top: box.top - home.top,
          bottom: box.bottom - home.top,
        };
      });
    }
    let lookIn = 0;
    const resize = new ResizeObserver(() => {
      lookIn = 0;
      const box = element.getBoundingClientRect();
      size = { width: box.width, height: box.height };
      start = Math.max(0, -element.offsetLeft);
      wakeCoast();
    });
    resize.observe(element);
    resize.observe(parent);
    const frame = observeCoastFrames(element, (_time, elapsed, still) => {
      const { width, height } = size;
      if (width < 1 || height < 1) return;
      const pixel = Math.min(1.5, window.devicePixelRatio || 1);
      const w = Math.ceil(width * pixel);
      const h = Math.ceil(height * pixel);
      if (element.width !== w || element.height !== h) {
        element.width = w;
        element.height = h;
      }
      context.setTransform(pixel, 0, 0, pixel, 0, 0);
      const next = state.current;
      // Steady rain on a −1R day, a full storm from −2R.
      const desiredWet =
        next.loss < 0
          ? Math.min(1, 0.58 + Math.max(0, -next.loss - 1) * 0.4)
          : 0;
      wet = still
        ? desiredWet
        : wet + (desiredWet - wet) * Math.min(1, elapsed * 3);
      const hour = coastSky();
      const desiredNight = Math.min(1, hour.dark + next.progress * hour.drive);
      night = still
        ? desiredNight
        : night + (desiredNight - night) * Math.min(1, elapsed * 4);
      depth = still
        ? 0
        : depth + (targetDepth - depth) * Math.min(1, elapsed * 6);
      speed = road
        ? next.progress
        : Math.min(
            1,
            speed * Math.max(0, 1 - elapsed * 4) +
              Math.abs(next.progress - lastProgress) * 8,
          );
      lastProgress = next.progress;
      sky('--coast-night', night.toFixed(3));
      setSceneStyle('--coast-wet', wet.toFixed(2));
      sky('--coast-wet', wet.toFixed(2));
      layers('--coast-depth', depth.toFixed(2) + 'px');
      if (road) {
        pathOffset = still
          ? 0
          : pathOffset - elapsed * (14 + next.progress * 75);
        setSceneStyle('--coast-road-offset', pathOffset.toFixed(2));
      }
      seconds += elapsed;
      const above = bleed ? parent.offsetTop : 0;
      life.size(
        width,
        height,
        above + (height - above) * horizon,
        start + (width - start) * sun,
      );
      life.sign = next.sign;
      life.city = city?.current ?? null;
      if (next.spot && next.spot.id !== parked) {
        parked = next.spot.id;
        if (
          !still &&
          (next.spot.cheer === 2 || (next.spot.win && seconds - cheered > 0.34))
        ) {
          cheered = seconds;
          life.cheer(
            start + next.spot.x * (width - start),
            above + next.spot.y * (height - above),
            next.spot.cheer,
          );
        }
      }
      // The words change now and then; once a second is often enough.
      if (bleed && (still || (lookIn -= elapsed) <= 0)) {
        life.words = findWords();
        lookIn = 1;
      }
      if (!still) life.step(elapsed);
      else life.rest();
      life.draw(context, still ? 2 : seconds, {
        night: night * 0.86,
        cloud: hour.cloud,
        wet,
        dt: still ? 0 : elapsed,
        storm: !still && next.loss <= -2,
        onBolt: () => coastCue('thunder'),
      });
      if (still || seconds - lastMood > 0.1) {
        if (road || horizon > 0.73) coastMood(wet, still ? 0 : speed);
        lastMood = seconds;
      }
    });
    function point(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      const bounds = element!.getBoundingClientRect();
      life.ptr = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      };
      targetDepth = Math.max(
        -9,
        Math.min(9, (life.ptr.x / Math.max(1, size.width) - 0.5) * 18),
      );
    }
    function leave() {
      life.ptr = null;
      targetDepth = 0;
    }
    parent.addEventListener('pointermove', point);
    parent.addEventListener('pointerleave', leave);
    return () => {
      parent.removeEventListener('pointermove', point);
      parent.removeEventListener('pointerleave', leave);
      resize.disconnect();
      frame();
      style.removeProperty('--coast-wet');
      style.removeProperty('--coast-road-offset');
      if (road || horizon > 0.73) coastMood(0, 0);
    };
  }, [horizon, sun, road, bleed, quiet, city]);

  return (
    <canvas
      ref={canvas}
      className="coast-life"
      data-bleed={bleed || undefined}
      aria-hidden="true"
    />
  );
}
