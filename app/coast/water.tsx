'use client';

import { useEffect, type RefObject } from 'react';
import { observeCoastFrames } from './clock';

export function useCoastWater(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let travel = 0;
    const stop = observeCoastFrames(element, (_time, elapsed, still) => {
      travel = (travel + elapsed * 22) % 480;
      element.style.setProperty(
        '--coast-orbit',
        (still ? 0 : (travel * 360) / 192) + 'deg',
      );
      element.style.setProperty(
        '--coast-drop',
        (still ? 0 : travel % 14) + 'px',
      );
      element.style.setProperty('--coast-swim', (still ? 0 : travel) + 'px');
      element.style.setProperty(
        '--coast-wave',
        (still ? 0 : travel % 48) + 'px',
      );
    });
    return () => {
      stop();
      element.style.removeProperty('--coast-swim');
      element.style.removeProperty('--coast-orbit');
      element.style.removeProperty('--coast-drop');
      element.style.removeProperty('--coast-wave');
    };
  }, [ref]);
}

const waves = 'M-48 0' + 'q12 -5 24 0t24 0'.repeat(24);
const fish = 'M0 0c6 -7 16 -7 22 0c-6 7 -16 7 -22 0l-8 -5v10Z';

export function CoastWaterArt({ depth = false }: { depth?: boolean }) {
  return (
    <g className="coast-water-art coast-only" aria-hidden="true">
      {!depth && (
        <g fill="none" stroke="#89d7e4" opacity=".46">
          <path
            className="coast-water-wave"
            d={waves}
            transform="translate(0 278)"
          />
          <path
            className="coast-water-wave"
            d={waves}
            transform="translate(0 290)"
          />
        </g>
      )}
      <g
        className="coast-swimmer"
        fill={depth ? '#8fdadc' : '#ffd568'}
        opacity=".74"
      >
        <path
          d={fish}
          transform={
            depth
              ? 'translate(63 29) scale(.62)'
              : 'translate(60 267) scale(.55)'
          }
        />
        <path
          d={fish}
          transform={
            depth
              ? 'translate(323 38) scale(.46)'
              : 'translate(290 283) scale(.44)'
          }
        />
        <path
          d={fish}
          transform={
            depth
              ? 'translate(507 22) scale(.49)'
              : 'translate(485 271) scale(.53)'
          }
        />
        {depth && (
          <path
            d="M99 23a3 3 0 1 0 0 6a3 3 0 1 0 0-6m-8-8a2 2 0 1 0 0 4a2 2 0 1 0 0-4m248 17a2 2 0 1 0 0 4a2 2 0 1 0 0-4"
            fill="#d7fbff"
          />
        )}
      </g>
    </g>
  );
}
