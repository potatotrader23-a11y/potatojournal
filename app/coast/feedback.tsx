'use client';

import { useEffect, useRef } from 'react';
import { toast } from '@/components/ui/toast';
import { deferDelete, type DeferredDelete } from '@/lib/deferred-delete';
import { coastSelected, coastStill, observeCoastFrames } from './clock';
import { makeFx } from './engine.mjs';
import { coastCue } from './life';

type EffectKind =
  | 'save'
  | 'win'
  | 'loss'
  | 'splash'
  | 'error'
  | 'tap'
  | 'undo'
  | 'milestone';
type Origin = { x: number; y: number };
type Effect = {
  kind: EffectKind;
  origin?: Origin;
  label?: string;
  rowId?: string;
};

export function coastOrigin(
  target: EventTarget | null | undefined,
): Origin | undefined {
  if (!(target instanceof HTMLElement)) return;
  const { x, y, width, height } = target.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}

export function coastSubmitOrigin(event: Event) {
  return coastOrigin(event instanceof SubmitEvent ? event.submitter : null);
}

export async function coastMutationId(response: Response) {
  if (!coastSelected()) return undefined;
  const record: unknown = await response.json().catch(() => null);
  return record &&
    typeof record === 'object' &&
    'id' in record &&
    typeof record.id === 'string'
    ? record.id
    : undefined;
}

export function coastFeedback(
  kind: Exclude<EffectKind, 'tap' | 'milestone'>,
  title: string,
  detail: Omit<Effect, 'kind'> = {},
) {
  if (!coastSelected()) return false;
  toast.add({ title, type: kind === 'error' ? 'error' : 'success' });
  coastCue(kind);
  document.dispatchEvent(
    new CustomEvent<Effect>('coast-effect', { detail: { kind, ...detail } }),
  );
  return true;
}

/** A notice with one button, and its effect. Returns a way to close it. */
export function coastNotice(
  kind: EffectKind,
  title: string,
  action: { label: string; run: () => void },
  detail: Omit<Effect, 'kind'> = {},
) {
  const notice = toast.add({
    title,
    type: kind === 'error' ? 'error' : 'success',
    timeout: kind === 'error' ? 12_000 : 6000,
    actionProps: {
      children: action.label,
      onClick: () => {
        toast.close(notice);
        action.run();
      },
    },
  });
  coastCue(kind);
  document.dispatchEvent(
    new CustomEvent<Effect>('coast-effect', { detail: { kind, ...detail } }),
  );
  return () => toast.close(notice);
}

/** Hides entries, offers Undo for a few seconds, then deletes them for good. */
export function coastDelete(
  title: string,
  restored: string,
  request: Omit<DeferredDelete, 'closed' | 'failed'>,
  origin?: Origin,
  wait = 7000,
) {
  let notice = '';
  const undo = deferDelete(
    {
      ...request,
      closed: () => toast.close(notice),
      failed: () =>
        coastFeedback(
          'error',
          'Could not delete it, so it is back in your list. Check your connection and try again.',
        ),
    },
    wait,
  );
  notice = toast.add({
    title,
    type: 'success',
    timeout: wait + 500,
    actionProps: {
      children: 'Undo',
      onClick: () => {
        if (undo()) coastFeedback('undo', restored, { origin });
      },
    },
  });
  coastCue('splash');
  document.dispatchEvent(
    new CustomEvent<Effect>('coast-effect', {
      detail: { kind: 'splash', origin },
    }),
  );
}

export function coastMilestone(value: number, name: string) {
  toast.add({
    title: value + 'R reached in ' + name + '. Your city has a new landmark.',
    type: 'success',
    timeout: 8000,
  });
  coastCue('milestone');
  document.dispatchEvent(
    new CustomEvent<Effect>('coast-effect', {
      detail: { kind: 'milestone', label: value + 'R' },
    }),
  );
}

function findRow(id: string) {
  return document.querySelector<HTMLElement>(
    '[data-coast-row="' + CSS.escape(id) + '"]',
  );
}

/** Centre of an entry's row when it is on screen, so effects land on it. */
export function coastRowOrigin(id: string | undefined): Origin | undefined {
  const origin = id ? coastOrigin(findRow(id)) : undefined;
  return origin && origin.y > 70 && origin.y < window.innerHeight
    ? origin
    : undefined;
}

export async function coastRowExit(id: string) {
  if (!coastSelected() || document.hidden || coastStill()) return;
  const row = findRow(id);
  if (!row) return;
  await row
    .animate(
      [
        { opacity: 1, translate: '0 0' },
        { opacity: 0.35, translate: '0 9px' },
      ],
      { duration: 165, easing: 'ease-in', fill: 'forwards' },
    )
    .finished.catch(() => {});
}

export function CoastEffects() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const target = element;
    const drawing = context;
    let fx = makeFx();
    let unsubscribe: (() => void) | undefined;
    let highlight: { id: string; seconds: number } | undefined;
    function stop() {
      unsubscribe?.();
      unsubscribe = undefined;
      highlight = undefined;
      fx = makeFx();
      target.width = 1;
      target.height = 1;
    }
    function launch(event: Event) {
      if (!coastSelected() || document.hidden || coastStill()) return;
      const { kind, origin, label, rowId } = (event as CustomEvent<Effect>)
        .detail;
      const bounds = target.getBoundingClientRect();
      if (
        ['win', 'loss', 'splash', 'tap', 'undo', 'milestone'].includes(kind)
      ) {
        fx.play(
          kind as Exclude<EffectKind, 'save' | 'error'>,
          origin?.x ?? bounds.width / 2,
          origin?.y ?? bounds.height / 2,
          label ?? '',
          bounds.width,
          bounds.height,
        );
      }
      if (rowId) highlight = { id: rowId, seconds: 0.65 };
      if (unsubscribe || (!highlight && !fx.busy())) return;
      unsubscribe = observeCoastFrames(target, (_, delta, still) => {
        if (still) {
          stop();
          return;
        }
        if (highlight) {
          const row = findRow(highlight.id);
          highlight.seconds -= delta;
          if (row) {
            row.animate(
              [
                { backgroundColor: '#684185', translate: '0 5px' },
                { backgroundColor: 'transparent', translate: '0 0' },
              ],
              { duration: 380, easing: 'ease-out' },
            );
          }
          if (row || highlight.seconds <= 0) highlight = undefined;
        }
        const { width, height } = target.getBoundingClientRect();
        const ratio = Math.min(1.5, devicePixelRatio || 1);
        const w = Math.round(width * ratio);
        const h = Math.round(height * ratio);
        if (target.width !== w || target.height !== h) {
          target.width = w;
          target.height = h;
        }
        drawing.setTransform(ratio, 0, 0, ratio, 0, 0);
        fx.step(drawing, delta, width, height);
        if (!highlight && !fx.busy()) stop();
      });
    }
    function suspend() {
      if (document.hidden || !coastSelected()) stop();
    }
    const observer = new MutationObserver(suspend);
    observer.observe(document.documentElement, {
      attributeFilter: ['data-theme'],
    });
    // A drop of water wherever a control is pressed.
    function ripple(event: PointerEvent) {
      if (
        event.button ||
        !(event.target instanceof Element) ||
        !event.target.closest(
          'button:not(:disabled), a[href], label:has(input[type="radio"]), [role="menuitem"]',
        )
      )
        return;
      document.dispatchEvent(
        new CustomEvent<Effect>('coast-effect', {
          detail: {
            kind: 'tap',
            origin: { x: event.clientX, y: event.clientY },
          },
        }),
      );
    }
    document.addEventListener('coast-effect', launch);
    document.addEventListener('visibilitychange', suspend);
    document.addEventListener('pointerdown', ripple, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', ripple);
      stop();
      observer.disconnect();
      document.removeEventListener('coast-effect', launch);
      document.removeEventListener('visibilitychange', suspend);
    };
  }, []);
  return (
    <canvas
      className="coast-effects coast-only"
      aria-hidden="true"
      ref={canvas}
    />
  );
}
