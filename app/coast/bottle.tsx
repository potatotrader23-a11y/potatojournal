'use client';

import { useState, type ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { dayKind, pickMessage, type DayKind } from '@/lib/day-message';
import { coastOrigin } from './feedback';
import { coastCue } from './life';
import { useLondon } from './session';

const titles: Record<DayKind, string> = {
  before: 'Before you trade',
  win: 'You won today',
  loss: 'You lost today',
  streak: 'A few losses in a row',
  even: 'You broke even today',
  running: 'While your trade is open',
  none: 'No trade today',
  practice: 'You practiced today',
  holiday: 'London has the day off',
  rest: 'It’s the weekend',
};

const sea = 'M0 34q6-3 12 0t12 0 12 0 12 0 12 0 12 0V48H0Z';

/** The stamp in the corner: one small scene for each kind of day. */
const stamps: Record<DayKind, ReactNode> = {
  before: (
    <>
      <path d="M22 34a14 14 0 0 1 28 0Z" fill="#ffb454" />
      <path d="M0 34H72V48H0Z" fill="#5b3a8c" />
      <path d="M32 34H40L48 48H24Z" fill="#2c1750" />
      <path d="M36 36v3m0 3v4" stroke="#ffe18b" strokeWidth="1.6" />
    </>
  ),
  win: (
    <>
      <circle cx="36" cy="20" r="10" fill="#ff8a3c" />
      <path
        d="M36 3v4M22 8l3 3M50 8l-3 3M17 21h4M51 21h4"
        stroke="#ff8a3c"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d={sea} fill="#14a89e" />
    </>
  ),
  loss: (
    <>
      <path
        d="M19 21a17 15 0 0 1 34 0q-4-3-8 0-4.5-3-9 0-4.5-3-9 0-4-3-8 0Z"
        fill="#ff4f98"
      />
      <path
        d="M36 20V35q0 4 4 4t4-4"
        fill="none"
        stroke="#3a2170"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M8 8l-2 6M62 6l-2 6M11 27l-2 6M65 26l-2 6M14 15l-1 3"
        stroke="#6a74d8"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  streak: (
    <>
      <path d="M36 12L72 2V18Z" fill="#ffc94d" opacity=".8" />
      <path d="M31 14H41L44 38H28Z" fill="#fff6ea" />
      <path d="M30 22H42L42.7 28H29.300Z" fill="#ff4f98" />
      <path d="M30 8H42V14H30ZM33 4H39L42 8H30Z" fill="#3a2170" />
      <path d={sea} fill="#4a59bd" />
    </>
  ),
  even: (
    <>
      <circle cx="36" cy="24" r="8" fill="#fff6ea" />
      <path d="M0 24H72V48H0Z" fill="#7b62c9" />
      <path
        d="M14 31H58M20 37H52M27 43H45"
        stroke="#fff6ea"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  running: (
    <>
      <path d="M0 36H72V48H0Z" fill="#3a2170" />
      <path d="M6 42H18M28 42H40M50 42H62" stroke="#ffe18b" strokeWidth="2" />
      <path d="M14 34V28L22 25L29 18H42L49 25L58 28V34Z" fill="#ff4f98" />
      <path d="M26 25L31 20H36V25ZM38 20H41L46 25H38Z" fill="#3a2170" />
      <circle cx="24" cy="34" r="4.5" fill="#1d0f3a" />
      <circle cx="48" cy="34" r="4.5" fill="#1d0f3a" />
    </>
  ),
  none: (
    <>
      <path
        d="M44 34Q46 20 42 9"
        stroke="#3a2170"
        strokeWidth="3"
        fill="none"
      />
      <path
        d="M42 9Q33 3 27 12Q35 8 42 9Q50 2 57 11Q49 7 42 9Q50 12 51 21Q46 13 42 9Q34 13 33 21Q36 13 42 9Z"
        fill="#14a89e"
      />
      <path d="M8 36Q36 26 66 36V48H8Z" fill="#ffc97a" />
      <path d="M14 30L24 36M12 30L16 36" stroke="#ff4f98" strokeWidth="2.4" />
      <path d="M0 42q6-3 12 0t12 0 12 0 12 0 12 0 12 0V48H0Z" fill="#4bbfd0" />
    </>
  ),
  practice: (
    <>
      <path d="M29 4L14 44H58L43 4Z" fill="#3a2170" />
      <path d="M36 7v5M36 17v6M36 29v8" stroke="#ffe18b" strokeWidth="2" />
      <path d="M8 40L13 24L18 40Z" fill="#ff7a3c" />
      <path d="M10.6 32H15.4" stroke="#fff6ea" strokeWidth="2.4" />
      <path d="M54 40L59 24L64 40Z" fill="#ff7a3c" />
      <path d="M56.6 32H61.4" stroke="#fff6ea" strokeWidth="2.4" />
    </>
  ),
  holiday: (
    <>
      <path d="M0 40H72V48H0Z" fill="#3a2170" />
      <path d="M28 40V14H44V40Z" fill="#7b62c9" />
      <path d="M26 14H46L36 3Z" fill="#3a2170" />
      <circle cx="36" cy="21" r="5" fill="#fff6ea" />
      <path d="M36 18V21H38.5" fill="none" stroke="#3a2170" strokeWidth="1.5" />
      <path
        d="M4 9Q16 17 27 12M45 12Q56 17 68 9"
        fill="none"
        stroke="#3a2170"
        strokeWidth="1.5"
      />
      <path d="M8 12h6l-3 7ZM17 14h6l-3 7Z" fill="#ff4f98" />
      <path d="M49 14h6l-3 7ZM58 12h6l-3 7Z" fill="#ff8a3c" />
    </>
  ),
  rest: (
    <>
      <path d="M12 44V12M60 44V12" stroke="#3a2170" strokeWidth="3" />
      <path d="M12 18Q36 46 60 18Q36 34 12 18Z" fill="#ff4f98" />
      <circle cx="36" cy="9" r="6" fill="#ffc94d" />
      <path d="M0 42H72V48H0Z" fill="#ffc97a" />
    </>
  ),
};

/** A glass bottle on its side, with the note rolled up inside. */
function BottleArt() {
  return (
    <svg viewBox="0 0 84 52" aria-hidden="true">
      <g data-float="">
        <path
          d="M10 17Q10 10 18 10H45Q53 10 58 15L62 18H72V30H62L58 33Q53 38 45 38H18Q10 38 10 31Z"
          fill="#9ff3e6"
          fillOpacity=".34"
          stroke="#c9fff6"
          strokeWidth="2"
        />
        <g data-note="">
          <path d="M19 17H45V31H19Z" fill="#ffe3bd" />
          <path d="M19 17a3.5 7 0 0 0 0 14a3.5 7 0 0 0 0-14Z" fill="#f3b98a" />
          <path d="M31 17V31" stroke="#ff4f98" strokeWidth="3.4" />
        </g>
        <path d="M72 17H80V31H72Z" fill="#c98250" />
        <path d="M76 17V31" stroke="#a5623a" strokeWidth="1.6" />
        <path
          d="M17 14.500H42"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity=".8"
        />
      </g>
      {/* The sea in front of it, fading out so it has no edges. */}
      <linearGradient id="bottle-sea" x2="0" y2="1">
        <stop stopColor="#2590a8" stopOpacity=".86" />
        <stop offset="1" stopColor="#1d5f92" stopOpacity="0" />
      </linearGradient>
      <path
        d="M4 37q6-4 13 0t13 0 12 0 13 0 12 0 13 0Q62 54 42 54T4 37Z"
        fill="url(#bottle-sea)"
      />
      <path
        d="M4 37q6-4 13 0t13 0 12 0 13 0 12 0 13 0"
        fill="none"
        stroke="#8ff0e6"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

const seenKey = 'potato-bottle-seen';

function readSeen() {
  try {
    return localStorage.getItem(seenKey) ?? '';
  } catch {
    return '';
  }
}

/**
 * Today's note, floating in the water under the bridge. It waits to be tapped,
 * and a new one floats in when the day turns into a different kind of day.
 */
export function MessageBottle(
  days: Pick<
    Parameters<typeof dayKind>[0],
    'closed' | 'openDates' | 'savedDates'
  >,
) {
  const london = useLondon();
  return (
    london && (
      <Bottle
        kind={dayKind({
          ...days,
          today: london.date,
          hour: london.hour,
          holiday: london.holiday,
        })}
        today={london.date}
      />
    )
  );
}

function Bottle({ kind, today }: { kind: DayKind; today: string }) {
  const id = today + ':' + kind;
  const [seen, setSeen] = useState(readSeen);
  const [letter, setLetter] = useState<{
    kind: DayKind;
    text: string;
    more: number;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  async function read(more: number, of: DayKind) {
    try {
      const { messages } = await import('@/lib/messages');
      setFailed(false);
      setLetter({
        kind: of,
        more,
        text: pickMessage(messages[of], of, today, more),
      });
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  }

  return (
    <>
      <button
        key={id}
        type="button"
        className="coast-bottle"
        data-new={seen !== id || undefined}
        onClick={async (event) => {
          const origin = coastOrigin(event.currentTarget);
          if (!(await read(0, kind))) return;
          coastCue('splash');
          document.dispatchEvent(
            new CustomEvent('coast-effect', {
              detail: { kind: 'splash', origin },
            }),
          );
          setOpen(true);
          setSeen(id);
          try {
            localStorage.setItem(seenKey, id);
          } catch {}
        }}
      >
        <BottleArt />
        <span>
          {failed
            ? 'Couldn’t open it. Try again'
            : seen === id
              ? 'Read again'
              : 'A note for you'}
        </span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        {letter && (
          <DialogContent className="coast-letter" data-kind={letter.kind}>
            <div className="coast-letter-sheet">
              <div>
                <header>
                  <div>
                    <DialogTitle>{titles[letter.kind]}</DialogTitle>
                    <time dateTime={today}>
                      {new Intl.DateTimeFormat('en-GB', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        timeZone: 'UTC',
                      }).format(new Date(today + 'T00:00:00Z'))}
                    </time>
                  </div>
                  <svg viewBox="0 0 72 48" aria-hidden="true">
                    {stamps[letter.kind]}
                  </svg>
                </header>
                <DialogDescription key={letter.more} aria-live="polite">
                  {letter.text}
                </DialogDescription>
                <button
                  type="button"
                  onClick={() => void read(letter.more + 1, letter.kind)}
                >
                  Another one
                </button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
