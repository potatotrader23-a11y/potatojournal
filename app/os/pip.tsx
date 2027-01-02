'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { pipShades, type PipShade } from '@/lib/os';
import { coastStill } from '../coast/clock';

/** The owner's robot, on a surfboard. His eyes follow the mouse. */
export function Pip({ shade, happy }: { shade: PipShade; happy: boolean }) {
  const art = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = art.current;
    if (!svg) return;
    function look(event: PointerEvent) {
      if (event.pointerType === 'touch' || coastStill()) return;
      const box = svg!.getBoundingClientRect();
      const x = (event.clientX - box.left - box.width / 2) / window.innerWidth;
      const y = (event.clientY - box.top - box.height / 3) / window.innerHeight;
      const keep = (value: number, most: number) =>
        Math.max(-most, Math.min(most, value)).toFixed(1) + 'px';
      svg!.style.setProperty('--look-x', keep(x * 14, 5));
      svg!.style.setProperty('--look-y', keep(y * 10, 3));
    }
    window.addEventListener('pointermove', look, { passive: true });
    return () => window.removeEventListener('pointermove', look);
  }, []);
  return (
    <svg
      ref={art}
      className="os-pip"
      data-happy={happy || undefined}
      viewBox="0 0 120 120"
      aria-hidden="true"
      style={{ '--pip': pipShades[shade] } as CSSProperties}
      fill="none"
      stroke="#1b0a38"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g className="os-pip-ride">
        <path d="M8 97Q60 84 112 97Q96 108 60 108T8 97Z" fill="#ffb45e" />
        <path d="M22 97Q60 91 98 97" stroke="#ff4f98" strokeWidth="4" />
        <path d="M44 72H76L72 94H48Z" fill="#fff4ee" />
        <g strokeWidth="9">
          <path d="M44 76Q30 78 27 68" />
          <path d="M44 76Q30 78 27 68" stroke="#fff4ee" strokeWidth="4" />
          <g className="os-pip-arm">
            <path d="M76 76Q92 74 95 60" />
            <path d="M76 76Q92 74 95 60" stroke="#fff4ee" strokeWidth="4" />
          </g>
        </g>
        <path d="M60 24V14" strokeWidth="4" />
        <circle cx="60" cy="11" r="5" fill="var(--pip)" />
        <rect x="28" y="24" width="64" height="48" rx="21" fill="#fff4ee" />
        <rect
          x="36"
          y="32"
          width="48"
          height="31"
          rx="14"
          fill="#1b0a38"
          stroke="none"
        />
        <g className="os-pip-face" stroke="var(--pip)" strokeWidth="4">
          <path
            d={
              happy
                ? 'M46 48Q49.5 41 53 48M67 48Q70.5 41 74 48'
                : 'M49.5 42V48M70.5 42V48'
            }
          />
          <path d="M55 55Q60 59 65 55" strokeWidth="3" />
        </g>
      </g>
    </svg>
  );
}
