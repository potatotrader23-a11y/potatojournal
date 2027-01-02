'use client';

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import {
  matching,
  signed,
  type ReviewTest,
  type ReviewTrade,
} from '@/lib/review';
import {
  makeRoads,
  middleRoad,
  roadCount,
  roadFacts,
  roadTestsNeeded,
  roadTrades,
  type Road,
} from '@/lib/roads';
import { coastStill, observeCoastFrames } from './coast/clock';
import { replayShare } from './coast/drive';
import { coastCue } from './coast/life';
import { ships } from './coast/ships';

const driveSeconds = 4.2;
const inset = { top: 26, right: 62, bottom: 26, left: 22 };

const size = (value: number) => signed(Math.abs(value)).replace('+', '');

function drawCar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  tilt: number,
) {
  c.save();
  c.translate(x, y - 5);
  c.rotate(tilt);
  c.scale(0.4, 0.4);
  const car = ships.car;
  c.fillStyle = car.c1;
  c.fill(new Path2D(car['1']));
  c.fillStyle = car.c2;
  c.fill(new Path2D(car['2']));
  c.strokeStyle = '#ffe3f0';
  c.lineWidth = 3;
  c.stroke(new Path2D(car['3']));
  c.restore();
}

/** Every road drives at its own pace, and all of them arrive by the end. */
const pace = (index: number) => 1 + ((index * 37) % 100) / 420;
const reached = (share: number, index: number) =>
  Math.min(1, share * pace(index)) * roadTrades;

type Box = { width: number; height: number };
type View = ReturnType<typeof viewOf>;

function viewOf({ width, height }: Box, roads: Road[]) {
  let low = 0;
  let high = 0;
  for (const { path } of roads) {
    for (const value of path) {
      if (value < low) low = value;
      if (value > high) high = value;
    }
  }
  const range = high - low || 1;
  const across = (width - inset.left - inset.right) / roadTrades;
  return {
    width,
    height,
    across,
    x: (trade: number) => inset.left + trade * across,
    y: (value: number) =>
      inset.top +
      ((high - value) / range) * (height - inset.top - inset.bottom),
  };
}

/** Where a road is after so many trades, part trades included. */
function along(view: View, road: Road, trade: number, nudge = 0) {
  const last = Math.min(roadTrades - 1, Math.floor(trade));
  const t = trade - last;
  const from = view.y(road.path[last]);
  const rise = view.y(road.path[last + 1]) - from;
  return {
    x: view.x(trade),
    y: from + rise * t * t * (3 - 2 * t) + nudge * Math.min(1, trade),
    tilt: Math.atan2(rise * 6 * t * (1 - t), view.across) * 0.6,
  };
}

function trace(
  c: CanvasRenderingContext2D,
  view: View,
  road: Road,
  from: number,
  to: number,
  nudge = 0,
) {
  const start = along(view, road, from, nudge);
  c.beginPath();
  c.moveTo(start.x, start.y);
  const pieces = 7;
  for (let n = Math.floor(from * pieces) + 1; n < to * pieces; n++) {
    const next = along(view, road, n / pieces, nudge);
    c.lineTo(next.x, next.y);
  }
  const end = along(view, road, to, nudge);
  c.lineTo(end.x, end.y);
}

/** A hair apart, so roads that share a stretch are still separate lines. */
const nudgeOf = (index: number) => ((index * 7) % 5) - 2;

/** Adds the stretch every road covered between two moments. */
function paintRoads(
  c: CanvasRenderingContext2D,
  view: View,
  roads: Road[],
  from: number,
  to: number,
) {
  c.lineJoin = 'round';
  c.lineWidth = 1.5;
  roads.forEach((road, index) => {
    const start = reached(from, index);
    const end = reached(to, index);
    if (end <= start) return;
    c.strokeStyle =
      road.end > 0 ? '#2ee6c55c' : road.end < 0 ? '#ff8d6b80' : '#e6d9ff66';
    trace(c, view, road, start, end, nudgeOf(index));
    c.stroke();
  });
}

/** The start line, the picked road with its car, and how it all ended. */
function paintPicked(
  c: CanvasRenderingContext2D,
  view: View,
  roads: Road[],
  picked: number,
  share: number,
) {
  const { width, x, y } = view;
  c.strokeStyle = '#ffe9f566';
  c.lineWidth = 1;
  c.setLineDash([4, 6]);
  c.beginPath();
  c.moveTo(inset.left, y(0));
  c.lineTo(x(roadTrades), y(0));
  c.stroke();
  c.setLineDash([]);

  if (share > 0 && share < 1) {
    c.fillStyle = '#ffe9b8d0';
    roads.forEach((road, index) => {
      const trade = reached(share, index);
      if (trade >= roadTrades) return;
      const at = along(view, road, trade, nudgeOf(index));
      c.beginPath();
      c.arc(at.x, at.y, 1.8, 0, 7);
      c.fill();
    });
  }

  const road = roads[picked];
  const trade = reached(share, middleRoad);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  trace(c, view, road, 0, trade);
  c.strokeStyle = '#1a0c36';
  c.lineWidth = 8;
  c.stroke();
  c.strokeStyle = '#ffd25a';
  c.lineWidth = 3.4;
  c.stroke();
  const at = along(view, road, trade);
  drawCar(c, Math.min(width - 24, at.x), at.y, at.tilt);

  if (share < 1) return;
  const font = 'px ' + getComputedStyle(c.canvas).fontFamily;
  c.font = '650 12.5' + font;
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  const spot = y(road.end);
  const label = (value: number, color: string, place = y(value)) => {
    c.fillStyle = color;
    c.fillText(signed(value), width - 8, place);
  };
  const best = roads[roadCount - 1].end;
  const worst = roads[0].end;
  if (Math.abs(y(best) - spot) > 22) label(best, '#8ff3e2');
  if (Math.abs(y(worst) - spot) > 22)
    label(worst, worst < 0 ? '#ffb49c' : '#8ff3e2');
  c.font = '750 14' + font;
  label(road.end, '#ffe18b', spot - 19 < 12 ? spot + 20 : spot - 19);
}

export default function HundredRoads({
  trades,
  tests,
}: {
  trades: ReviewTrade[];
  tests: ReviewTest[];
}) {
  const { only, results } = useMemo(() => {
    const { strategy, tests: own } = matching(trades, tests);
    return { only: strategy, results: own.map(({ r }) => r) };
  }, [trades, tests]);
  const [roads, setRoads] = useState<Road[] | null>(null);
  const [picked, setPicked] = useState(middleRoad);
  const [arrived, setArrived] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const box = useRef({ width: 0, height: 0 });
  /** Seconds into the drive, or null when everything is parked. */
  const time = useRef<number | null>(null);

  /** All hundred, kept as a picture that only grows where the cars are. */
  const sheet = useRef<{
    canvas: HTMLCanvasElement;
    roads: Road[] | null;
    share: number;
  } | null>(null);

  const draw = useEffectEvent(() => {
    const element = canvas.current;
    const c = element?.getContext('2d');
    if (!element || !c || !roads || !box.current.width) return;
    const view = viewOf(box.current, roads);
    const share =
      time.current === null ? 1 : replayShare(time.current / driveSeconds);
    sheet.current ??= {
      canvas: document.createElement('canvas'),
      roads: null,
      share: 0,
    };
    const kept = sheet.current;
    const back = kept.canvas.getContext('2d');
    if (!back) return;
    const ratio = element.width / view.width;
    // Once parked, it is drawn again in one go, without seams.
    if (
      kept.roads !== roads ||
      kept.canvas.width !== element.width ||
      kept.canvas.height !== element.height ||
      (share === 1 && kept.share < 1)
    ) {
      kept.canvas.width = element.width;
      kept.canvas.height = element.height;
      back.setTransform(ratio, 0, 0, ratio, 0, 0);
      kept.roads = roads;
      kept.share = 0;
    }
    paintRoads(back, view, roads, kept.share, share);
    kept.share = share;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, element.width, element.height);
    c.drawImage(kept.canvas, 0, 0);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintPicked(c, view, roads, picked, share);
  });
  useEffect(() => draw(), [roads, picked, arrived]);

  const resize = useEffectEvent((next: DOMRectReadOnly) => {
    const element = canvas.current;
    if (!element) return;
    box.current = { width: next.width, height: next.height };
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    element.width = Math.round(next.width * ratio);
    element.height = Math.round(next.height * ratio);
    draw();
  });
  const step = useEffectEvent((seconds: number, still: boolean) => {
    if (time.current === null) return;
    time.current = still ? driveSeconds : time.current + seconds;
    if (time.current >= driveSeconds) {
      time.current = null;
      setArrived(true);
    }
    draw();
  });
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect));
    observer.observe(element);
    const stop = observeCoastFrames(element, (_, seconds, still) =>
      step(seconds, still),
    );
    return () => {
      observer.disconnect();
      stop();
    };
  }, []);

  function drive() {
    setRoads(makeRoads(results));
    setPicked(middleRoad);
    const still = coastStill();
    time.current = still ? null : 0;
    setArrived(still);
    if (!still) coastCue('save');
  }

  const facts = roads && arrived ? roadFacts(roads) : null;
  const road = roads?.[picked];
  const enough = results.length >= roadTestsNeeded;
  const source = results.length + (only ? ' ' + only : '') + ' backtests';
  const which =
    picked === middleRoad
      ? 'The middle road'
      : picked === 0
        ? 'The worst road'
        : picked === roadCount - 1
          ? 'The best road'
          : 'Road ' + (picked + 1);

  return (
    <section
      className="review-card review-roads"
      aria-labelledby="review-roads"
    >
      <h2 id="review-roads">100 roads</h2>
      <p>
        {enough
          ? 'Your next ' +
            roadTrades +
            ' trades, 100 times over. Each road picks its results at random from your ' +
            source +
            '.'
          : 'Save at least ' +
            roadTestsNeeded +
            ' backtests to see 100 ways your next ' +
            roadTrades +
            ' trades could go. You have ' +
            results.length +
            '.'}
      </p>
      {enough && (
        <>
          <div
            ref={frame}
            className="roads-view"
            data-empty={!roads || undefined}
          >
            <canvas ref={canvas} aria-hidden="true" />
            {!roads && (
              <button type="button" onClick={drive}>
                Drive 100 roads
              </button>
            )}
          </div>
          {facts && road && (
            <div className="roads-facts">
              <dl aria-live="polite">
                <div>
                  <dt>Roads that finish ahead</dt>
                  <dd>
                    {facts.ahead}
                    <small> of 100</small>
                  </dd>
                </div>
                <div>
                  <dt>Usual worst drop on the way</dt>
                  <dd>{size(facts.dip)}</dd>
                </div>
                <div>
                  <dt>Usual longest losing run</dt>
                  <dd>
                    {facts.run}
                    <small> in a row</small>
                  </dd>
                </div>
              </dl>
              <p className="roads-lesson">
                {facts.ahead <= 50
                  ? 'Half of these roads or more don’t finish ahead. Test more before you trust this with money.'
                  : facts.behind
                    ? (facts.behind === 1
                        ? 'One road finishes'
                        : facts.behind + ' roads finish') +
                      ' behind, using the same strategy. A bad stretch of ' +
                      roadTrades +
                      ' trades doesn’t have to mean something is broken.'
                    : 'No road finishes behind this time, but every one of them has losses in it. The worst drop is ' +
                      size(facts.worstDip) +
                      '.'}
              </p>
              <label className="roads-pick">
                <span>
                  <b>{which}</b> ends at {signed(road.end)}. Its worst drop is{' '}
                  {size(road.dip)}, and it loses {road.run} in a row at one
                  point.
                </span>
                <input
                  type="range"
                  min={1}
                  max={roadCount}
                  value={picked + 1}
                  aria-label="Look at one road, from worst to best"
                  aria-valuetext={
                    which +
                    ', ends at ' +
                    signed(road.end) +
                    ', worst drop ' +
                    size(road.dip) +
                    ', longest losing run ' +
                    road.run
                  }
                  onChange={(event) =>
                    setPicked(event.currentTarget.valueAsNumber - 1)
                  }
                />
                <small>
                  <span>Worst</span>
                  <span>Slide to look at one road</span>
                  <span>Best</span>
                </small>
              </label>
              <button type="button" className="roads-again" onClick={drive}>
                Drive again
              </button>
              <p className="review-small">
                This is chance, not a forecast. Live results often come in below
                testing.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
