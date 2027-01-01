'use client';

import { useEffect, useRef } from 'react';
import { milestoneReached } from '@/lib/milestones';
import { coastMilestone } from './feedback';

/** Celebrates the first time a running total passes each 50R step. */
export function CoastMilestones({
  name,
  total,
  ready,
}: {
  name: 'backtesting' | 'live trading';
  total: number;
  ready: boolean;
}) {
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const key = 'potato-milestone-' + name.replace(' ', '-');
    const reached = milestoneReached(total);
    if (seen.current === null) {
      // What was already earned before this visit is not news.
      let saved = 0;
      try {
        saved = Number(localStorage.getItem(key)) || 0;
      } catch {
        /* Fall back to the current total. */
      }
      seen.current = Math.max(saved, reached);
    } else if (reached > seen.current) {
      seen.current = reached;
      const timer = window.setTimeout(() => coastMilestone(reached, name), 900);
      try {
        localStorage.setItem(key, String(reached));
      } catch {
        /* It may celebrate again on another visit. */
      }
      return () => window.clearTimeout(timer);
    }
    try {
      localStorage.setItem(key, String(seen.current));
    } catch {
      /* Nothing to remember. */
    }
  }, [name, ready, total]);
  return null;
}
