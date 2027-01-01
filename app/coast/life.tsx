'use client';

import { useEffect, useRef } from 'react';
import { makeLife, type CoastSoundCue } from './engine.mjs';
import { observeCoastFrames, wakeCoast } from './clock';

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

export function CoastLife({
  horizon = 0.7,
  sun = 0.59,
  progress = 0.25,
  loss = 0,
  road = false,
}: {
  horizon?: number;
  sun?: number;
  progress?: number;
  loss?: number;
  road?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef({ progress, loss });
  useEffect(() => {
    state.current = { progress, loss };
    wakeCoast();
  }, [progress, loss]);

  useEffect(() => {
    const element = canvas.current;
    const parent = element?.parentElement;
    const context = element?.getContext('2d');
    if (!element || !parent || !context) return;
    const life = makeLife();
    life.road = road;
    life.onGull = () => coastCue('gull');
    life.onSplash = () => coastCue('dive');
    let size = { width: 0, height: 0 };
    let seconds = 0;
    let wet = 0;
    let night = state.current.progress;
    let lastProgress = night;
    let speed = 0;
    let targetDepth = 0;
    let depth = 0;
    let lastMood = -1;
    let pathOffset = 0;
    const style = parent.style;
    const sceneStyles = new Map<string, string>();
    function setSceneStyle(property: string, value: string) {
      if (sceneStyles.get(property) === value) return;
      sceneStyles.set(property, value);
      style.setProperty(property, value);
    }
    const resize = new ResizeObserver(([entry]) => {
      size = {
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      };
      wakeCoast();
    });
    resize.observe(element);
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
      const desiredWet =
        next.loss < 0 ? Math.min(1, 0.55 - next.loss * 0.14) : 0;
      wet = still
        ? desiredWet
        : wet + (desiredWet - wet) * Math.min(1, elapsed * 3);
      night = still
        ? next.progress
        : night + (next.progress - night) * Math.min(1, elapsed * 4);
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
      setSceneStyle('--coast-night', night.toFixed(3));
      setSceneStyle('--coast-wet', wet.toFixed(3));
      setSceneStyle('--coast-depth', depth.toFixed(2) + 'px');
      if (road) {
        pathOffset = still
          ? 0
          : pathOffset - elapsed * (14 + next.progress * 75);
        setSceneStyle('--coast-road-offset', pathOffset.toFixed(2));
      }
      seconds += elapsed;
      setSceneStyle(
        '--coast-rain',
        still || wet < 0.001 ? '0px' : ((seconds * 620) % 90).toFixed(1) + 'px',
      );
      life.size(width, height, height * horizon, width * sun);
      if (!still) life.step(elapsed);
      life.draw(context, still ? 2 : seconds, {
        night: night * 0.86,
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
      parent.style.removeProperty('--coast-wet');
      parent.style.removeProperty('--coast-rain');
      parent.style.removeProperty('--coast-depth');
      parent.style.removeProperty('--coast-night');
      parent.style.removeProperty('--coast-road-offset');
      if (road || horizon > 0.73) coastMood(0, 0);
    };
  }, [horizon, sun, road]);

  return <canvas ref={canvas} className="coast-life" aria-hidden="true" />;
}
