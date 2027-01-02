import { useEffect, useId, useRef } from 'react';
import { CoastLife } from './life';
import { ships } from './ships';
import { keepRound } from './sky';
import { isProp, SceneProp, type PropName } from '../os/scene-props';

export type CoastVehicleName = keyof typeof ships;
export type CoastSceneName =
  | 'journal'
  | 'five'
  | 'fifteen'
  | 'combined'
  | 'analytics'
  | 'library'
  | PropName;

export function CoastVehicle({ name }: { name: CoastVehicleName }) {
  const shape = ships[name];
  return (
    <>
      <path d={shape[1]} fill={shape.c1} />
      <path d={shape[2]} fill={shape.c2} />
      <path
        d={shape[3]}
        fill="none"
        stroke="#fff4ee"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

function skyline(width: number, sea: number, from: number) {
  let seed = 41;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  let far = '';
  let city = '';
  let windows = '';
  for (let x = width * (from - 0.1); x < width + 20;) {
    const span = 20 + random() * 34;
    const slope = Math.sin(
      Math.max(0.1, (x / width - from + 0.1) / (1.1 - from)) * Math.PI * 0.95,
    );
    const h = 14 + slope * 74 * (0.4 + random() * 0.75);
    far +=
      'M' +
      x.toFixed(1) +
      ' ' +
      sea +
      'v' +
      (-h * 1.25).toFixed(1) +
      'h' +
      span.toFixed(1) +
      'V' +
      sea +
      'Z';
    x += span - 4;
  }
  for (let x = width * from; x < width + 20;) {
    const span = 22 + random() * 30;
    const slope = Math.sin(
      Math.min(1, (x / width - from) / (1 - from)) * Math.PI * 0.92 + 0.15,
    );
    const h = 12 + slope * 78 * (0.3 + random() * 0.8);
    city +=
      'M' +
      x.toFixed(1) +
      ' ' +
      sea +
      'v' +
      (-h).toFixed(1) +
      'h' +
      span.toFixed(1) +
      'V' +
      sea +
      'Z';
    for (let wx = x + 5; wx < x + span - 5; wx += 7) {
      for (let y = sea - h + 7; y < sea - 8; y += 10) {
        if (random() > 0.69)
          windows += 'M' + wx.toFixed(1) + ' ' + y.toFixed(1) + 'h3v4h-3Z';
      }
    }
    x += span + 3 + random() * 12;
  }
  return { far, city, windows };
}

const backdrop = skyline(1100, 174, 0.33);
const harbor = skyline(1100, 174, 0);
const foam = 'M-60 191' + 'q12 -7 24 0t24 0'.repeat(26);

const lineVehicles = {
  five: 'boat',
  fifteen: 'sail',
  combined: 'ferry',
} as const;

export function CoastLineVehicle({
  series,
  x,
  y,
}: {
  series: keyof typeof lineVehicles;
  x?: number;
  y?: number;
}) {
  if (x === undefined || y === undefined) return null;
  return (
    <g
      className="coast-line-vehicle coast-only"
      transform={`translate(${x - 9} ${y - 5}) scale(.36)`}
      aria-hidden="true"
    >
      <CoastVehicle name={lineVehicles[series]} />
    </g>
  );
}

export function CoastLighthouse() {
  return (
    <g>
      <path d="M-3 -58L-179 -102V-39Z" fill="#ffe681" opacity=".29" />
      <path d="M-13 0L-8 -52H8L13 0Z" fill="#fff4ee" />
      <path d="M-11 -21L-10 -32H10L11 -21ZM-9 -44H9L8 -52H-8Z" fill="#ff4f98" />
      <path d="M-13 -52H13V-65H-13ZM-15 -65L0 -77 15 -65Z" fill="#24105a" />
      <rect x="-5" y="-63" width="10" height="6" rx="1" fill="#ffd23f" />
      <path d="M-22 0H22L30 7H-30Z" fill="#170a31" />
    </g>
  );
}

export function CoastScenery({ scene }: { scene: CoastSceneName }) {
  const id = useId();
  const sea = 174;
  const art = useRef<SVGSVGElement>(null);
  useEffect(
    () => (art.current ? keepRound(art.current, 1100, 230) : undefined),
    [],
  );
  return (
    <div
      className="coast-scene coast-only"
      data-scene={scene}
      aria-hidden="true"
    >
      <svg
        ref={art}
        className="coast-scene-art"
        viewBox="0 0 1100 230"
        preserveAspectRatio="none"
        focusable="false"
      >
        <defs>
          <linearGradient id={id + '-sky'} x2="0" y2="1">
            <stop style={{ stopColor: 'var(--sky-0)' }} />
            <stop offset=".38" style={{ stopColor: 'var(--sky-1)' }} />
            <stop offset=".62" style={{ stopColor: 'var(--sky-2)' }} />
            <stop offset=".83" style={{ stopColor: 'var(--sky-3)' }} />
            <stop offset="1" style={{ stopColor: 'var(--sky-4)' }} />
          </linearGradient>
          <linearGradient id={id + '-shade'}>
            <stop stopColor="#170a4a" stopOpacity=".74" />
            <stop offset=".32" stopColor="#170a4a" stopOpacity=".6" />
            <stop offset=".62" stopColor="#170a4a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id + '-sea'} x2="0" y2="1">
            <stop style={{ stopColor: 'var(--sea-0)' }} />
            <stop offset=".45" style={{ stopColor: 'var(--sea-1)' }} />
            <stop offset="1" stopColor="#1f1040" />
          </linearGradient>
          <clipPath id={id + '-horizon'}>
            <rect width="1100" height={sea} />
          </clipPath>
        </defs>
        <rect width="1100" height={sea} fill={'url(#' + id + '-sky)'} />
        <rect
          className="coast-sky-shade"
          width="1100"
          height={sea}
          fill={'url(#' + id + '-shade)'}
        />
        {scene !== 'library' && (
          <>
            <g clipPath={'url(#' + id + '-horizon)'}>
              <circle className="coast-sky-sun" cx="714" cy="178" r="59" />
              <circle className="coast-sky-moon" cx="592" cy="48" r="17" />
            </g>
            <path className="coast-far" d={backdrop.far} fill="#773878" />
            <g className="coast-city">
              <path d={backdrop.city} fill="#3d2478" />
              <path d={backdrop.windows} fill="#f3b98e" opacity=".6" />
            </g>
          </>
        )}
        <rect y={sea} width="1100" height="56" fill={'url(#' + id + '-sea)'} />
        {scene !== 'library' && (
          <>
            <path
              className="coast-foam"
              d={foam}
              fill="none"
              stroke="#a8eef1"
              strokeWidth="1.5"
              opacity=".65"
            />
            {(scene === 'combined' || scene === 'analytics') && (
              <g transform="translate(1030 178)">
                <CoastLighthouse />
              </g>
            )}
            {scene === 'journal' && (
              <g fill="#1b0a38">
                <path d="M597 181H1100V188H597ZM617 185h5v45h-5ZM667 185h5v45h-5ZM717 185h5v45h-5ZM767 185h5v45h-5ZM817 185h5v45h-5ZM867 185h5v45h-5ZM917 185h5v45h-5ZM967 185h5v45h-5ZM1017 185h5v45h-5ZM1067 185h5v45h-5Z" />
                <g transform="translate(795 174)">
                  <CoastVehicle name="car" />
                </g>
              </g>
            )}
            {scene === 'five' && (
              <g transform="translate(819 190)">
                <CoastVehicle name="boat" />
              </g>
            )}
            {(scene === 'fifteen' || scene === 'combined') && (
              <g
                transform={
                  scene === 'combined'
                    ? 'translate(682 184)'
                    : 'translate(800 184)'
                }
              >
                <CoastVehicle name="sail" />
              </g>
            )}
            {scene === 'combined' && (
              <g transform="translate(860 190)">
                <CoastVehicle name="boat" />
              </g>
            )}
            {scene === 'analytics' && (
              <g transform="translate(827 188)">
                <CoastVehicle name="ferry" />
              </g>
            )}
          </>
        )}
      </svg>
      {scene === 'library' && (
        <svg className="coast-harbor" viewBox="0 0 1100 174" focusable="false">
          <clipPath id={id + '-above'}>
            <rect y="-700" width="1100" height="874" />
          </clipPath>
          <g clipPath={'url(#' + id + '-above)'}>
            <circle className="coast-sky-sun" cx="792" cy="166" r="74" />
          </g>
          <circle className="coast-sky-moon" cx="792" cy="-190" r="34" />
          <path className="coast-far" d={harbor.far} fill="#a2387f" />
          <g className="coast-city">
            <path d={harbor.city} fill="#3d2478" />
            <path d={harbor.windows} fill="#f3b98e" opacity=".6" />
          </g>
        </svg>
      )}
      {isProp(scene) && <SceneProp name={scene} />}
      <CoastLife horizon={174 / 230} sun={scene === 'library' ? 0.72 : 0.65} />
    </div>
  );
}
