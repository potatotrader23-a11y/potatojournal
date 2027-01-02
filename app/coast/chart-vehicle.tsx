'use client';

import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';

import { CoastVehicle } from './art';
import { coastStill, observeCoastFrames } from './clock';
import { createDrive, parked, ride, steer, type RoadPoint } from './drive';

/** The car or boat on an equity chart. It travels the line to each trade. */
export function ChartVehicle({
  points,
  index,
  width,
  height,
}: {
  /** In the chart's own units, left to right. */
  points: RoadPoint[];
  index: number;
  width: number;
  height: number;
}) {
  const vehicle = useRef<HTMLSpanElement>(null);
  const drive = useRef(createDrive());
  const size = useRef({ width: 0, height: 0, half: 0 });
  const line = points.map(({ x, y }) => x + ',' + y).join(' ');

  /** Its middle, kept far enough in that none of it is cut off. */
  function goal() {
    const { width: across, half } = size.current;
    const edge = across ? (half / across) * width : 0;
    return Math.min(width - edge, Math.max(edge, points[index].x));
  }

  function place(seconds: number, speedBefore?: number) {
    const element = vehicle.current;
    const box = size.current;
    if (!element || !box.width || !box.height) return;
    const now = drive.current;
    ride(now, points, {
      curved: false,
      across: box.width / width,
      down: box.height / height,
      half: box.half * 0.6,
      seconds,
      speedBefore,
    });
    element.style.translate =
      now.left.toFixed(2) + 'px ' + now.top.toFixed(2) + 'px';
    element.style.rotate = (now.tilt * 0.8 + now.pitch).toFixed(4) + 'rad';
  }

  function park() {
    drive.current.x = goal();
    drive.current.speed = 0;
    place(0);
  }

  const settle = useEffectEvent(() => {
    if (!drive.current.ready || coastStill()) park();
  });
  useLayoutEffect(() => settle(), [line, index]);

  const resized = useEffectEvent(() => {
    const element = vehicle.current;
    const plot = element?.parentElement;
    if (!element || !plot) return;
    size.current = {
      width: plot.clientWidth,
      height: plot.clientHeight,
      half: element.offsetWidth / 2,
    };
    park();
  });
  useLayoutEffect(() => {
    const plot = vehicle.current?.parentElement;
    if (!plot) return;
    resized();
    const observer = new ResizeObserver(() => resized());
    observer.observe(plot);
    return () => observer.disconnect();
  }, []);

  const step = useEffectEvent((seconds: number, still: boolean) => {
    if (still) {
      park();
      return;
    }
    const now = drive.current;
    const target = goal();
    if (!seconds || parked(now, target, size.current.width / width)) return;
    const before = now.speed;
    steer(now, target, 0.2, seconds);
    place(seconds, before);
  });
  useEffect(() => {
    // Watch the whole chart: the vehicle may be waiting below the fold.
    const plot = vehicle.current?.parentElement;
    if (!plot) return;
    return observeCoastFrames(plot, (_, seconds, still) =>
      step(seconds, still),
    );
  }, []);

  return (
    <span
      ref={vehicle}
      className="coast-chart-vehicle coast-only"
      aria-hidden="true"
    >
      <svg className="coast-car" viewBox="-58 -32 116 48">
        <CoastVehicle name="car" />
      </svg>
      <svg className="coast-speedboat" viewBox="-65 -34 132 49">
        <CoastVehicle name="boat" />
      </svg>
      <svg className="coast-sailboat" viewBox="-49 -67 98 81">
        <CoastVehicle name="sail" />
      </svg>
      <svg className="coast-ferry" viewBox="-60 -45 120 61">
        <CoastVehicle name="ferry" />
      </svg>
    </span>
  );
}
