'use client';

import { memo, useCallback, useId, useRef } from 'react';
import { Palm, Sky } from '../causeway-road';
import { City, type CityGlow } from '../coast/city';
import { CoastLife } from '../coast/life';
import { LondonTower } from '../coast/session';

const width = 1440;
const height = 460;
const horizon = 364;
const deck = 262;

/** The journal's own coast, with nothing on the bridge. Home looks out on it. */
export const HomeScene = memo(function HomeScene({
  lights,
  landmarks,
  rain,
  sign,
}: {
  lights: number | null;
  landmarks: number;
  /** 0 is dry, −1 rain, −2 a storm. */
  rain: number;
  /** What the airship says. */
  sign: string;
}) {
  const id = 'home-' + useId().replace(/[^a-z0-9_-]/gi, '');
  const glow = useRef<CityGlow>({ busy: 0.3, lights: [] });
  const share = useCallback((next: Partial<CityGlow>) => {
    Object.assign(glow.current, next);
  }, []);
  return (
    <div className="causeway-road" aria-hidden="true">
      <Sky id={id} />
      <City lights={lights} landmarks={landmarks} share={share} />
      <svg
        className="causeway-scene"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={id + '-water'} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#3acac5" stopOpacity=".89" />
            <stop offset="1" stopColor="#20113b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect
          y={horizon}
          width={width}
          height={height - horizon}
          fill={`url(#${id}-water)`}
        />
        {[142, 99, 75, 43, 64].map((length, index) => (
          <path
            key={length}
            d={`M${828 - length / 2 + index * 5} ${horizon + 9 + index * 13}h${length}`}
            stroke="#ffd77e"
            strokeWidth="1.2"
            opacity={(5 - index) / 8}
          />
        ))}
        {[90, 405, 720, 1035, 1350].map((x) => (
          <path
            key={x}
            d={`M${x} ${deck}V${horizon + 4}`}
            stroke="#1e1038"
            strokeWidth="2.8"
          />
        ))}
        <path d={`M0 ${deck}H${width}`} stroke="#1c1038" strokeWidth="10" />
        <path d={`M0 ${deck}H${width}`} stroke="#ffe18b" strokeWidth="2.1" />
      </svg>
      <LondonTower />
      <div className="coast-palms">
        {[1, 2].map((palm) => (
          <svg key={palm} viewBox="-62 -62 144 192" data-palm={palm}>
            <Palm x={0} y={0} scale={1} />
          </svg>
        ))}
      </div>
      <CoastLife
        horizon={horizon / height}
        loss={rain}
        bleed
        sign={sign}
        city={glow}
      />
    </div>
  );
});
