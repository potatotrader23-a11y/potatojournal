'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

const still = () =>
  document.hidden ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Counts the first number in a label up to its value. The finished label is
 * always what ends up on screen, even if the tab is hidden part way through.
 */
export function CoastCount({ children }: { children: string }) {
  const [shown, setShown] = useState(children);
  const previous = useRef<string | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = children;
    const match = /\d[\d,]*(?:\.\d+)?/.exec(children);
    if (!match || before === children || still()) {
      setShown(children);
      return;
    }
    const to = Number(match[0].replace(/,/g, ''));
    const decimals = match[0].split('.')[1]?.length ?? 0;
    const old = before ? /\d[\d,]*(?:\.\d+)?/.exec(before) : null;
    const from = old ? Number(old[0].replace(/,/g, '')) : 0;
    const head = children.slice(0, match.index);
    const tail = children.slice(match.index + match[0].length);
    const grouped = match[0].includes(',');
    let frame = 0;
    let start = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      setShown(children);
    };
    const tick = (time: number) => {
      start ||= time;
      const k = Math.min(1, (time - start) / 850);
      if (k >= 1) {
        finish();
        return;
      }
      const value = from + (to - from) * (1 - (1 - k) ** 4);
      setShown(
        head +
          (grouped
            ? value.toLocaleString('en-US', {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
              })
            : value.toFixed(decimals)) +
          tail,
      );
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const guard = window.setTimeout(finish, 1200);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(guard);
    };
  }, [children]);

  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{children}</span>
    </>
  );
}

/** Marks sections as they scroll into view so their artwork can arrive. */
export function useCoastReveal(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = root.current;
    if (!element || still()) return;
    const sections = [
      ...element.querySelectorAll<HTMLElement>('[data-coast-reveal]'),
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          (target as HTMLElement).dataset.coastReveal = 'in';
          observer.unobserve(target);
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    for (const section of sections) {
      if (section.getBoundingClientRect().top > window.innerHeight)
        section.dataset.coastReveal = 'wait';
      observer.observe(section);
    }
    return () => {
      observer.disconnect();
      for (const section of sections) section.dataset.coastReveal = '';
    };
  }, [root]);
}
