import { useId } from 'react';
import { CoastVehicle } from './art';

const boardPath =
  'M46 5C69 28 73 47 71 69C70 95 58 116 46 133C34 116 22 95 21 69C19 47 23 28 46 5Z';

export function CoastSurfboard({
  rate,
  breakeven,
}: {
  rate: number | null;
  breakeven: number;
}) {
  const id = useId();
  const height = (128 * (rate ?? 0)) / 100;
  const line = 133 - (breakeven * 128) / 100;
  return (
    <svg
      className="coast-surfboard coast-only"
      viewBox="0 0 92 143"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={id}>
          <path d={boardPath} />
        </clipPath>
      </defs>
      <path d={boardPath} fill="#30205f" />
      <g clipPath={'url(#' + id + ')'}>
        <rect
          x="19"
          y={133 - height}
          width="54"
          height={height}
          fill="#2ee6c5"
        />
        <path
          d={'M11 ' + line + 'H81'}
          stroke="#fff4ee"
          strokeDasharray="3 3"
        />
      </g>
      <path d={boardPath} fill="none" stroke="#fff4ee" strokeWidth="1.4" />
      <path d="M46 9V131" stroke="#fff4ee" opacity=".42" />
    </svg>
  );
}

export function CoastCrab() {
  return (
    <svg
      className="coast-crab coast-only"
      viewBox="0 0 55 32"
      aria-hidden="true"
    >
      <path
        d="M12 15c-6-8-10-4-7 1l8 5m28-6c6-8 10-4 7 1l-8 5M16 22l-7 7m12-4l-3 6m18-9l7 7m-12-4l3 6"
        fill="none"
        stroke="#811e4f"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <ellipse cx="27" cy="20" rx="15" ry="8" fill="#ff6d86" />
      <circle cx="23" cy="14" r="2" fill="#32114f" />
      <circle cx="31" cy="14" r="2" fill="#32114f" />
    </svg>
  );
}

export function CoastHeatmapStreet() {
  return (
    <svg
      className="coast-heat-street coast-only"
      viewBox="0 0 1000 70"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M0 29H1000V70H0Z" fill="#1f1040" />
      <path d="M0 32H1000" stroke="#ffd480" strokeWidth="2" />
      <path d="M448 29V11Q448 4 455 4h90q7 0 7 7v18Z" fill="#ffe480" />
      <g className="coast-street-cars">
        <g transform="translate(140 50) scale(.34)">
          <CoastVehicle name="car" />
        </g>
        <g transform="translate(215 55) scale(.24)">
          <CoastVehicle name="car" />
        </g>
      </g>
    </svg>
  );
}
