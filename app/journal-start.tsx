'use client';

import { useMemo } from 'react';
import { backtestReward } from '@/lib/backtests';
import { normalRun, type ReviewTest } from '@/lib/review';
import { CoastIcon } from './coast/icons';

/** The journal before its first trade: one button, the plan, and what to expect. */
export default function JournalStart({
  tests,
  onLog,
}: {
  tests: ReviewTest[];
  onLog: () => void;
}) {
  const normal = useMemo(() => normalRun(tests), [tests]);
  const tested = (['5m', '15m'] as const).filter((timeframe) =>
    tests.some((test) => test.timeframe === timeframe),
  );
  return (
    <div className="journal-start">
      <section className="journal-start-first">
        <h2>Your first live trade goes here</h2>
        <p>
          Log it when you take one. There’s no rush, and your numbers will fill
          this page by themselves.
        </p>
        <button type="button" onClick={onLog}>
          <CoastIcon name="Log trade" /> Log your first trade
        </button>
      </section>
      {normal && (
        <div className="journal-start-known">
          <section aria-labelledby="journal-start-plan">
            <h2 id="journal-start-plan">What you tested</h2>
            <ul>
              <li>GBPUSD, London session</li>
              {tested.map((timeframe) => (
                <li key={timeframe}>
                  <b>{timeframe}</b> wins +{backtestReward(timeframe)}R, loses
                  −1R
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="journal-start-normal">
            <h2 id="journal-start-normal">What was normal</h2>
            <dl>
              <div>
                <dt>Trades that won</dt>
                <dd>
                  {normal.wins}
                  <small> in 100</small>
                </dd>
              </div>
              <div>
                <dt>Longest losing run</dt>
                <dd>
                  {normal.losses}
                  <small> in a row</small>
                </dd>
              </div>
              <div>
                <dt>Worst drop</dt>
                <dd>{normal.drop}R</dd>
              </div>
              <div>
                <dt>Trades</dt>
                <dd>
                  {normal.perMonth}
                  <small> a month</small>
                </dd>
              </div>
            </dl>
            <p>
              From your {tests.length} backtests. Live trading often comes in
              below testing, so expect a rougher road than this.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
