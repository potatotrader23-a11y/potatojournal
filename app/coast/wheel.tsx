'use client';

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import { paceCoast } from './clock';
import { CoastIcon, type CoastIconName } from './icons';
import { coastCue } from './life';

// Hold Alt, point, let go. Eight places around a ring, and a place can hold
// more than one page: scroll to flip through them.

export type WheelItem = {
  id: string;
  label: string;
  icon: CoastIconName;
  /** One true thing about it right now. */
  fact?: string;
  /** What that is, in a few words. */
  note?: string;
};
/** Null is a place with nothing in it yet. */
export type WheelSlot = WheelItem[] | null;

const outer = 300;
const inner = 176;
const turn = Math.PI / 4;
/** Nothing is chosen this close to the middle. */
const middle = 46;

/** One slice, pointing up, with straight gaps between it and the next. */
function slice(from: number, to: number, gap: number) {
  const at = (radius: number, side: number) => {
    const angle = side * (turn / 2 - Math.asin(gap / 2 / radius));
    return [Math.sin(angle) * radius, -Math.cos(angle) * radius]
      .map((value) => value.toFixed(2))
      .join(' ');
  };
  return (
    `M${at(to, -1)}A${to} ${to} 0 0 1 ${at(to, 1)}` +
    `L${at(from, 1)}A${from} ${from} 0 0 0 ${at(from, -1)}Z`
  );
}
const plate = slice(inner, outer, 9);
const rim = slice(outer + 7, outer + 13, 9);

export type WheelPick = { slot: number; item: number };

const find = (slots: WheelSlot[], id: string): WheelPick | null => {
  const slot = slots.findIndex((items) => items?.some((one) => one.id === id));
  if (slot < 0) return null;
  return { slot, item: slots[slot]!.findIndex((one) => one.id === id) };
};

/** The ring itself. */
export function WheelFace({
  slots,
  current,
  pick,
  onPoint,
  onFlip,
  onChoose,
}: {
  slots: WheelSlot[];
  current: string;
  pick: WheelPick | null;
  onPoint?: (slot: number) => void;
  onFlip?: (by: number) => void;
  onChoose?: () => void;
}) {
  const items = pick && slots[pick.slot];
  const item = items && pick ? items[pick.item] : null;
  return (
    <div className="coast-wheel-ring">
      <svg viewBox="-320 -320 640 640" aria-hidden="true">
        <defs>
          <linearGradient id="coast-wheel-lit" x1="0" y1="1" x2="1" y2="0">
            <stop stopColor="#ff4f98" />
            <stop offset="1" stopColor="#ffb45e" />
          </linearGradient>
        </defs>
        <circle r={inner - 12} className="coast-wheel-hub" />
        {slots.map((one, index) => (
          <g key={index} transform={`rotate(${index * 45})`}>
            <path
              className="coast-wheel-plate"
              d={plate}
              data-empty={!one || undefined}
              data-on={pick?.slot === index || undefined}
            />
            {pick?.slot === index && (
              <path className="coast-wheel-rim" d={rim} />
            )}
          </g>
        ))}
      </svg>
      {slots.map((one, index) => {
        if (!one) return null;
        const on = pick?.slot === index;
        const shown = on ? one[pick.item] : one[0];
        const angle = index * turn;
        const radius = (inner + outer) / 2 / 640;
        return (
          <button
            key={index}
            type="button"
            tabIndex={-1}
            className="coast-wheel-slot"
            data-on={on || undefined}
            data-here={one.some(({ id }) => id === current) || undefined}
            aria-label={shown.label}
            style={{
              left: `${50 + Math.sin(angle) * radius * 100}%`,
              top: `${50 - Math.cos(angle) * radius * 100}%`,
            }}
            onPointerEnter={() => onPoint?.(index)}
            onClick={onChoose}
          >
            <CoastIcon name={shown.icon} />
            {one.length > 1 && (
              <i>
                {one.map(({ id }, at) => (
                  <b key={id} data-on={(on && at === pick.item) || undefined} />
                ))}
              </i>
            )}
          </button>
        );
      })}
      <div className="coast-wheel-middle" aria-live="polite">
        {item ? (
          <>
            <strong>{item.label}</strong>
            {item.fact && <em>{item.fact}</em>}
            {item.note && <span>{item.note}</span>}
            {items!.length > 1 && (
              <div className="coast-wheel-flip">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Previous"
                  onClick={() => onFlip?.(-1)}
                >
                  ‹
                </button>
                {pick!.item + 1} of {items!.length}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Next"
                  onClick={() => onFlip?.(1)}
                >
                  ›
                </button>
              </div>
            )}
          </>
        ) : (
          <span>Point at a place</span>
        )}
      </div>
    </div>
  );
}

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    !!target.closest(
      'input:not([type=range]), textarea, select, [role="textbox"], [role="combobox"]',
    ));

export function AppWheel({
  slots,
  current,
  onPick,
}: {
  slots: WheelSlot[];
  /** The page that is open. */
  current: string;
  onPick: (id: string) => void;
}) {
  /** Held with Alt, or opened with a tap and waiting for another. */
  const [open, setOpen] = useState<'held' | 'tapped' | null>(null);
  const [pick, setPick] = useState<WheelPick | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const flipped = useRef(0);

  const start = (how: 'held' | 'tapped') => {
    setPick(find(slots, current));
    setOpen(how);
    paceCoast(0.14);
    coastCue('open');
  };
  const shut = () => {
    setOpen(null);
    paceCoast(1);
  };
  const choose = () => {
    const id = pick && slots[pick.slot]?.[pick.item].id;
    shut();
    if (id && id !== current) onPick(id);
  };
  const point = (slot: number | null) => {
    if (slot === null || !slots[slot] || slot === pick?.slot) return;
    // Coming back to the open app starts on its open page.
    const here = find(slots, current);
    setPick({ slot, item: here?.slot === slot ? here.item : 0 });
    coastCue('tap');
  };
  const flip = (by: number) => {
    const many = pick ? slots[pick.slot]!.length : 0;
    if (!pick || many < 2) return;
    setPick({ ...pick, item: (pick.item + by + many) % many });
    coastCue('tap');
  };
  const around = (by: number) => {
    let slot = pick?.slot ?? (by > 0 ? -1 : 0);
    do slot = (slot + by + slots.length) % slots.length;
    while (!slots[slot]);
    point(slot);
  };

  const press = useEffectEvent((event: KeyboardEvent) => {
    if (open) {
      const moves: Record<string, () => void> = {
        Escape: shut,
        Enter: choose,
        ArrowLeft: () => flip(-1),
        ArrowRight: () => flip(1),
        ArrowUp: () => around(-1),
        ArrowDown: () => around(1),
      };
      if (event.key === 'Alt') event.preventDefault();
      else if (moves[event.key]) {
        event.preventDefault();
        moves[event.key]();
      } else if (open === 'held') shut();
      return;
    }
    if (
      event.key !== 'Alt' ||
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.getModifierState('AltGraph') ||
      event.defaultPrevented ||
      typing(event.target) ||
      document.querySelector(
        'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
      )
    )
      return;
    // Keeps the browser's own menu from taking the key.
    event.preventDefault();
    start('held');
  });
  const release = useEffectEvent((event: KeyboardEvent) => {
    if (open !== 'held' || event.key !== 'Alt') return;
    event.preventDefault();
    choose();
  });
  const leave = useEffectEvent(() => {
    if (open) shut();
  });
  useEffect(() => {
    const down = (event: KeyboardEvent) => press(event);
    const up = (event: KeyboardEvent) => release(event);
    const away = () => leave();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', away);
    window.addEventListener('pagehide', away);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', away);
      window.removeEventListener('pagehide', away);
      paceCoast(1);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    // Keys are handled for the whole wheel, so no single place takes focus.
    dialog.current?.focus();
  }, [open]);

  /** The direction from the middle of the screen is enough, as far as it goes. */
  function aim(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    const x = event.clientX - window.innerWidth / 2;
    const y = event.clientY - window.innerHeight / 2;
    if (Math.hypot(x, y) < middle) return;
    point((Math.round(Math.atan2(x, -y) / turn) + slots.length) % slots.length);
  }

  return (
    <>
      <button
        type="button"
        className="coast-wheel-open"
        aria-label="Switch app"
        title="Switch app. You can also hold Alt."
        onClick={() => start('tapped')}
      >
        <svg viewBox="-12 -12 24 24" aria-hidden="true">
          <circle r="8.4" pathLength="80" />
          <circle r="2.6" />
        </svg>
        <kbd>Alt</kbd>
      </button>
      {open && (
        <dialog
          ref={dialog}
          tabIndex={-1}
          className="coast-wheel"
          aria-label="Switch app"
          onCancel={(event) => {
            event.preventDefault();
            shut();
          }}
          onPointerMove={aim}
          onWheel={(event) => {
            const now = performance.now();
            if (!event.deltaY || now - flipped.current < 130) return;
            flipped.current = now;
            flip(Math.sign(event.deltaY));
          }}
          onPointerUp={(event) => {
            if (event.button || (event.target as Element).closest('button'))
              return;
            // A tap beside the ring closes it; a click with Alt held chooses.
            if (open === 'held') choose();
            else shut();
          }}
        >
          <WheelFace
            slots={slots}
            current={current}
            pick={pick}
            onPoint={point}
            onFlip={flip}
            onChoose={choose}
          />
          <p>
            {open === 'held' ? (
              <>
                Let go of <kbd>Alt</kbd> to open
              </>
            ) : (
              'Tap a place to open it'
            )}
          </p>
        </dialog>
      )}
    </>
  );
}
