'use client';

import { useEffect, useId, useRef } from 'react';
import { observeCoastFrames } from './clock';
import { CoastLife } from './life';
import { keepRound } from './sky';

function perspective(time: number) {
  const n = (v: number) => v.toFixed(1);
  const y = (z: number) => 380 + 280 / z;
  const phase = (time * 1.5) % 1.5;
  const postsPhase = (time * 1.5) % 3;
  let lanes = '';
  let posts = '';
  let lamps = '';
  for (let i = 0; i < 16; i++) {
    const a = 0.8 + i * 1.5 + 1.5 - phase;
    const b = a + 0.6;
    lanes += `M${n(720 - 7 / a)} ${n(y(a))}H${n(720 + 7 / a)}L${n(720 + 7 / b)} ${n(y(b))}H${n(720 - 7 / b)}Z`;
  }
  for (let i = 8; i >= 0; i--) {
    const z = 0.9 + i * 3 + 3 - postsPhase;
    if (z < 1.3) continue;
    for (const direction of [-1, 1]) {
      const x = 720 + (direction * 700) / z;
      const bottom = y(z);
      const top = bottom - 420 / z;
      const width = 9 / z;
      const end = x - (direction * 130) / z;
      const radius = 9 / z;
      posts += `M${n(x - width)} ${n(bottom)}V${n(top)}H${n(x + width)}V${n(bottom)}ZM${n(x)} ${n(top)}L${n(end)} ${n(top - 12 / z)}V${n(top - 4 / z)}L${n(x)} ${n(top + 12 / z)}Z`;
      lamps += `M${n(end - radius)} ${n(top)}a${n(radius)} ${n(radius)} 0 1 0 ${n(2 * radius)} 0a${n(radius)} ${n(radius)} 0 1 0 ${n(-2 * radius)} 0`;
    }
  }
  return { lanes, posts, lamps };
}

const initial = perspective(0);

export function CoastAuthRoad({ progress }: { progress: number }) {
  const frame = useRef<HTMLDivElement>(null);
  const lanes = useRef<SVGPathElement>(null);
  const posts = useRef<SVGPathElement>(null);
  const lamps = useRef<SVGPathElement>(null);
  const speed = useRef(progress);
  const id = useId();
  useEffect(() => {
    speed.current = progress;
  }, [progress]);
  useEffect(() => {
    return frame.current ? keepRound(frame.current, 1440, 660) : undefined;
  }, []);
  useEffect(() => {
    if (!frame.current) return;
    let travel = 0;
    return observeCoastFrames(frame.current, (_, elapsed, still) => {
      travel = still ? 0 : travel + elapsed * (0.37 + speed.current * 2.8);
      const art = perspective(travel);
      lanes.current?.setAttribute('d', art.lanes);
      posts.current?.setAttribute('d', art.posts);
      lamps.current?.setAttribute('d', art.lamps);
    });
  }, []);

  return (
    <div className="coast-auth-art coast-only" ref={frame} aria-hidden="true">
      <svg viewBox="0 0 1440 660" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={id + '-sky'} x2="0" y2="1">
            <stop style={{ stopColor: 'var(--sky-0)' }} />
            <stop offset=".38" style={{ stopColor: 'var(--sky-1)' }} />
            <stop offset=".62" style={{ stopColor: 'var(--sky-2)' }} />
            <stop offset=".83" style={{ stopColor: 'var(--sky-3)' }} />
            <stop offset="1" style={{ stopColor: 'var(--sky-4)' }} />
          </linearGradient>
          <linearGradient id={id + '-shade'}>
            <stop stopColor="#170a4a" stopOpacity=".72" />
            <stop offset=".3" stopColor="#170a4a" stopOpacity=".58" />
            <stop offset=".62" stopColor="#170a4a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id + '-sea'} x2="0" y2="1">
            <stop style={{ stopColor: 'var(--sea-0)' }} />
            <stop offset=".45" style={{ stopColor: 'var(--sea-1)' }} />
            <stop offset="1" stopColor="#1f1040" />
          </linearGradient>
          <linearGradient id={id + '-road'} x2="0" y2="1">
            <stop stopColor="#6a4a9e" />
            <stop offset=".25" stopColor="#3a2168" />
            <stop offset="1" stopColor="#22114a" />
          </linearGradient>
        </defs>
        <rect width="1440" height="380" fill={'url(#' + id + '-sky)'} />
        <rect
          className="coast-sky-shade"
          width="1440"
          height="380"
          fill={'url(#' + id + '-shade)'}
        />
        <circle className="coast-sky-sun" cx="720" cy="362" r="112" />
        <circle className="coast-sky-moon" cx="1010" cy="96" r="38" />
        <path
          d="M0 380V352H60V340H104V356H168V330H206V350H282V322H318V346H380V334H430V356H520V348H560V362H610V380ZM1440 380V346H1392V326H1352V350H1290V312H1254V342H1196V330H1150V354H1070V340H1030V352H960V352H920V366H860V380Z"
          fill="#5a2490"
        />
        <rect y="380" width="1440" height="280" fill={'url(#' + id + '-sea)'} />
        <path d="M712 380H728L1370 660H70Z" fill={'url(#' + id + '-road)'} />
        <path
          d="M712 380L70 660M728 380L1370 660"
          stroke="#ffd06a"
          strokeWidth="2.5"
        />
        <path ref={lanes} d={initial.lanes} fill="#fff0a0" />
        <path ref={posts} d={initial.posts} fill="#1b0a38" />
        <path ref={lamps} d={initial.lamps} fill="#fff6d8" />
      </svg>
      <CoastLife road horizon={380 / 660} sun={0.5} progress={progress} />
    </div>
  );
}
