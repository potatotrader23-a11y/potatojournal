'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  addDays,
  liveCheck,
  liveTradesNeeded,
  planResults,
  recapWeek,
  signed,
  streakCheck,
  weekdayName,
  weekRecap,
  weekStart,
  type ReviewTest,
  type ReviewTrade,
} from '@/lib/review';
import { CoastIcon } from './coast/icons';
import { CoastCount } from './coast/motion';
import HundredRoads from './hundred-roads';

const plural = (count: number, one: string) =>
  count + ' ' + one + (count === 1 ? '' : 's');

const dayMonth = (date: string, year = false) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(year ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'));

const tone = (value: number) =>
  value > 0 ? 'win' : value < 0 ? 'loss' : undefined;

/** Yes or No. Tapping the chosen one again takes the answer back. */
export function PlanChoice({
  value,
  onChange,
}: {
  value: boolean | null;
  onChange: (next: boolean | null) => void;
}) {
  return (
    <fieldset className="plan-choice">
      <legend>Did you follow your plan?</legend>
      {([true, false] as const).map((answer) => (
        <button
          key={String(answer)}
          type="button"
          data-answer={answer ? 'yes' : 'no'}
          aria-pressed={value === answer}
          onClick={() => onChange(value === answer ? null : answer)}
        >
          {answer ? 'Yes' : 'No'}
        </button>
      ))}
    </fieldset>
  );
}

const streakWords = (current: number) =>
  (current === 1 ? '1 loss' : current + ' losses') + ' in a row';

function streakText(check: ReturnType<typeof streakCheck>) {
  const own = check.strategy ? check.strategy + ' backtests' : 'backtests';
  if (!check.longest) return 'Save some backtests to compare with.';
  if (!check.current)
    return (
      'The longest losing run in your ' +
      check.tests +
      ' ' +
      own +
      ' is ' +
      check.longest +
      '. Expect runs like that, even when nothing is wrong.'
    );
  if (check.current > check.longest)
    return (
      'Your ' +
      own +
      ' never lost more than ' +
      check.longest +
      ' in a row. Stop and look back at these trades before the next one.'
    );
  return (
    'Your ' +
    own +
    ' have had runs of ' +
    check.longest +
    ', and lost ' +
    check.current +
    ' or more in a row ' +
    (check.times === 1 ? 'once' : check.times + ' times') +
    '. This is normal so far.'
  );
}

const seenKey = 'potato-recap-seen';

/** Opening the review marks this week's recap as read. */
function markSeen(week: string) {
  try {
    localStorage.setItem(seenKey, week);
  } catch {}
}

function wasSeen(week: string) {
  try {
    return localStorage.getItem(seenKey) === week;
  } catch {
    return false;
  }
}

/**
 * One line at the top of a page, only when it matters: a losing streak, or the
 * week's recap on Sunday and Monday.
 */
export function ReviewNotice({
  trades,
  tests,
  today,
  onOpen,
}: {
  trades: ReviewTrade[];
  tests: ReviewTest[];
  today: string;
  onOpen: () => void;
}) {
  const [closed, setClosed] = useState('');
  const check = useMemo(() => streakCheck(trades, tests), [trades, tests]);
  const week = recapWeek(today);
  const recap = useMemo(
    () => weekRecap(trades, tests, week),
    [trades, tests, week],
  );
  const streak = check.current >= 3 && check.longest > 0;
  const weekday = weekdayName(today);
  const sunday =
    recap.source !== null &&
    (weekday === 'Sunday' || weekday === 'Monday') &&
    !wasSeen(week);
  const id = streak ? 'streak-' + trades.length : 'week-' + week;
  if ((!streak && !sunday) || closed === id) return null;
  return (
    <aside className="review-notice" data-tone={streak ? 'loss' : undefined}>
      <CoastIcon name={streak ? 'Loss' : 'Win'} />
      <p>
        <strong>
          {streak
            ? streakWords(check.current) + '.'
            : 'Your week: ' + signed(recap.net) + '.'}
        </strong>{' '}
        {streak ? streakText(check) : recap.focus}
      </p>
      <button
        type="button"
        onClick={() => {
          if (!streak) markSeen(week);
          onOpen();
        }}
      >
        See review
      </button>
      <button
        type="button"
        aria-label="Close this notice"
        onClick={() => {
          if (!streak) markSeen(week);
          setClosed(id);
        }}
      >
        <X aria-hidden="true" size={17} />
      </button>
    </aside>
  );
}

export default function JournalReview({
  trades,
  tests,
  today,
}: {
  trades: ReviewTrade[];
  tests: ReviewTest[];
  today: string;
}) {
  return (
    <div className="journal-review">
      <Week trades={trades} tests={tests} today={today} />
      <div className="review-grid">
        <Plan trades={trades} />
        <Streak trades={trades} tests={tests} />
        <Live trades={trades} tests={tests} />
      </div>
      <HundredRoads trades={trades} tests={tests} />
    </div>
  );
}

function Week({
  trades,
  tests,
  today,
}: {
  trades: ReviewTrade[];
  tests: ReviewTest[];
  today: string;
}) {
  const [from, setFrom] = useState(() => {
    const week = recapWeek(today);
    markSeen(week);
    return week;
  });
  const recap = useMemo(
    () => weekRecap(trades, tests, from),
    [trades, tests, from],
  );
  const thisWeek = weekStart(today);
  const first = [
    ...trades.map(({ date }) => date),
    ...tests.map(({ loggedOn }) => loggedOn),
  ].reduce((earliest, date) => (date < earliest ? date : earliest), today);
  const unit = recap.source === 'backtests' ? 'backtest' : 'trade';
  return (
    <section className="review-card review-week" aria-labelledby="review-week">
      <header>
        <div>
          <h2 id="review-week">
            {from === thisWeek && weekdayName(today) !== 'Sunday'
              ? 'This week so far'
              : 'Weekly recap'}
          </h2>
          <p>
            {dayMonth(recap.from)} to {dayMonth(recap.to, true)}
          </p>
        </div>
        <div className="review-week-nav">
          <button
            type="button"
            aria-label="Earlier week"
            disabled={from <= weekStart(first)}
            onClick={() => setFrom(addDays(from, -7))}
          >
            <ChevronLeft aria-hidden="true" size={18} />
          </button>
          <button
            type="button"
            aria-label="Later week"
            disabled={from >= thisWeek}
            onClick={() => setFrom(addDays(from, 7))}
          >
            <ChevronRight aria-hidden="true" size={18} />
          </button>
        </div>
      </header>
      {recap.source ? (
        <>
          <div className="review-week-body">
            <p className="review-net" data-tone={tone(recap.net)}>
              <strong>
                <CoastCount>{signed(recap.net)}</CoastCount>
              </strong>
              {recap.wins} of {plural(recap.count, unit)} won
            </p>
            {/* The week as a forecast: sun for a good day, rain for a bad one. */}
            <ol className="review-days">
              {recap.days.map(({ date, net, count }) => (
                <li key={date} data-tone={count ? tone(net) : 'none'}>
                  <span>{weekdayName(date).slice(0, 3)}</span>
                  {count ? (
                    <CoastIcon name={net < 0 ? 'Loss' : 'Win'} />
                  ) : (
                    <i aria-hidden="true" />
                  )}
                  <b>{count ? signed(net) : '–'}</b>
                </li>
              ))}
            </ol>
          </div>
          <dl className="review-takeaways">
            <div>
              <dt>{recap.source === 'live' ? 'Best trade' : 'Best day'}</dt>
              <dd>{recap.best}</dd>
            </div>
            <div>
              <dt>One thing to work on</dt>
              <dd>{recap.focus}</dd>
            </div>
          </dl>
          {recap.source === 'backtests' && (
            <p className="review-small">
              No live trades this week, so this is the backtests you saved.
            </p>
          )}
        </>
      ) : (
        <p className="review-empty">
          Nothing logged this week. Rest counts too.
        </p>
      )}
    </section>
  );
}

function Plan({ trades }: { trades: ReviewTrade[] }) {
  const { followed, off, unanswered } = planResults(trades);
  const answered = followed.count + off.count;
  return (
    <section className="review-card" aria-labelledby="review-plan">
      <h2 id="review-plan">Did I follow my plan?</h2>
      {answered ? (
        <>
          <div className="review-pair">
            {[
              { label: 'Followed', ...followed },
              { label: 'Didn’t follow', ...off },
            ].map(({ label, count, net }) => (
              <p key={label}>
                {label}
                <strong data-tone={count ? tone(net) : undefined}>
                  {count ? signed(net) : '–'}
                </strong>
                <small>{plural(count, 'trade')}</small>
              </p>
            ))}
          </div>
          <p>
            {!off.count
              ? 'You’ve followed your plan every time you answered.'
              : off.net < 0
                ? 'Leaving the plan has cost you ' +
                  signed(off.net).slice(1) +
                  ' so far.'
                : 'Trades off the plan haven’t cost you yet. Watch this over more trades.'}
          </p>
          {unanswered > 0 && (
            <p className="review-small">
              {plural(unanswered, 'closed trade')} with no answer. Add it under
              Edit result.
            </p>
          )}
        </>
      ) : (
        <p>
          When you close a trade, tap Yes or No. This will show what following
          the plan is worth, and what leaving it costs.
        </p>
      )}
    </section>
  );
}

function Streak({
  trades,
  tests,
}: {
  trades: ReviewTrade[];
  tests: ReviewTest[];
}) {
  const check = streakCheck(trades, tests);
  const drops = Math.max(check.longest, check.current);
  return (
    <section className="review-card" aria-labelledby="review-streak">
      <h2 id="review-streak">
        {check.current
          ? streakWords(check.current)
          : 'Is a losing streak normal?'}
      </h2>
      {drops > 0 && drops <= 24 && (
        <div className="review-drops" aria-hidden="true">
          {Array.from({ length: drops }, (_, index) => (
            <i
              key={index}
              data-filled={index < check.current || undefined}
              data-over={index >= check.longest || undefined}
            />
          ))}
        </div>
      )}
      <p>{streakText(check)}</p>
    </section>
  );
}

function Live({
  trades,
  tests,
}: {
  trades: ReviewTrade[];
  tests: ReviewTest[];
}) {
  const check = liveCheck(trades, tests);
  const left = liveTradesNeeded - check.count;
  const each = (value: number) => signed(value) + ' a trade';
  // Room around the range, so a marker outside it still fits.
  const from = Math.min(check.low, check.live) - 0.25;
  const width = Math.max(check.high, check.live) + 0.25 - from;
  const place = (value: number) => ((value - from) / width) * 100 + '%';
  const judged =
    check.verdict === 'normal' ||
    check.verdict === 'below' ||
    check.verdict === 'above';
  return (
    <section className="review-card" aria-labelledby="review-live">
      <h2 id="review-live">Live against backtest</h2>
      {judged ? (
        <>
          <div className="review-range" aria-hidden="true">
            <i
              style={{
                left: place(check.low),
                right: 'calc(100% - ' + place(check.high) + ')',
              }}
            />
            <b
              style={{ left: place(check.live) }}
              data-verdict={check.verdict}
            />
          </div>
          <p>
            <strong>
              {check.verdict === 'normal'
                ? 'You’re trading like you tested.'
                : check.verdict === 'below'
                  ? 'You’re below what you tested.'
                  : 'You’re ahead of what you tested.'}
            </strong>{' '}
            Live you make {each(check.live)}. After{' '}
            {plural(check.count, 'trade')}, anything from {signed(check.low)} to{' '}
            {signed(check.high)} is normal for your backtests.
          </p>
          {check.verdict !== 'normal' && (
            <p className="review-small">
              {check.verdict === 'below'
                ? 'Compare your live charts with your backtests. Entries, timing and skipped trades are the usual reasons.'
                : 'Good runs end too. Keep your size the same.'}
            </p>
          )}
        </>
      ) : check.verdict === 'no-tests' ? (
        <p>
          This needs at least 30 backtests of every strategy you trade live.
        </p>
      ) : (
        <>
          <div className="review-progress" aria-hidden="true">
            <i
              style={{ width: (check.count / liveTradesNeeded) * 100 + '%' }}
            />
          </div>
          <p>
            {check.count} of {liveTradesNeeded} live trades. After{' '}
            {left === liveTradesNeeded ? 'those' : left + ' more'}, this tells
            you if your results are close to what you tested. Before that, luck
            decides too much.
          </p>
        </>
      )}
    </section>
  );
}
