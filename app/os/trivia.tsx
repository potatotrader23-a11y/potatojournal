'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { scoreOf, streakOf, type TriviaDay } from '@/lib/os';
import { saveItem, useOs } from '@/lib/os-store';
import { dayOf } from '@/lib/os-words';
import { offlineQuestions, readQuestions, triviaUrl } from '@/lib/trivia';
import { coastFeedback, coastOrigin } from '../coast/feedback';
import { coastCue } from '../coast/life';
import { OsHeading, osNotReady, osReport, useMinute } from './shared';
import { publicJson } from './weather';

const keep = async (round: TriviaDay): Promise<void> => {
  const failure = await saveItem('trivia', round);
  osReport(failure, () => void keep(round));
};

export default function Trivia({ openArcade }: { openArcade: () => void }) {
  const os = useOs();
  const today = dayOf(useMinute(true));
  const round = os.trivia.find(({ id }) => id === today);
  const deck = round?.deck;
  const answers = round?.answers ?? [];
  const [busy, setBusy] = useState(false);
  /** The question just answered stays until you go on. */
  const [looking, setLooking] = useState<number | null>(null);
  const on = useRef<HTMLButtonElement>(null);

  const at = looking ?? answers.length;
  const question = deck?.[at];
  const given = looking === null ? null : answers[looking];
  const streak = streakOf(os.trivia, today);
  const points =
    10 *
    os.trivia.reduce(
      (sum, one) =>
        sum +
        (one.score ?? (one.deck ? scoreOf(one.deck, one.answers ?? []) : 0)),
      0,
    );

  useEffect(() => {
    if (looking !== null) on.current?.focus();
  }, [looking]);

  async function start() {
    setBusy(true);
    const online = await publicJson(triviaUrl)
      .then(readQuestions)
      .catch(() => null);
    setBusy(false);
    setLooking(null);
    await keep({
      id: today,
      deck: online ?? offlineQuestions(),
      offline: !online,
      answers: [],
      score: null,
    });
  }
  function answer(option: number, button: HTMLElement) {
    if (!round || !deck || !question || given !== null) return;
    const next = [...answers, option];
    const right = option === question.answer;
    setLooking(answers.length);
    coastCue(right ? 'win' : 'tap');
    if (right)
      document.dispatchEvent(
        new CustomEvent('coast-effect', {
          detail: { kind: 'save', origin: coastOrigin(button) },
        }),
      );
    void keep({
      ...round,
      answers: next,
      score: next.length === deck.length ? scoreOf(deck, next) : null,
    });
  }

  const waitingFor = osNotReady(os.status);
  const score = round?.score ?? null;
  return (
    <div className="os-app">
      <OsHeading
        title="Daily trivia"
        scene="trivia"
        note={
          streak > 1
            ? streak + ' days in a row, ' + points.toLocaleString('en') + ' XP'
            : points
              ? points.toLocaleString('en') + ' XP so far'
              : 'Five questions a day'
        }
      />
      {waitingFor ?? (
        <div className="os-column os-trivia">
          {question && deck ? (
            <section aria-label={`Question ${at + 1} of 5`}>
              <ol className="os-dots" aria-hidden="true">
                {deck.map((one, index) => (
                  <li
                    key={one.prompt}
                    data-state={
                      index < answers.length
                        ? answers[index] === one.answer
                          ? 'right'
                          : 'wrong'
                        : index === at
                          ? 'now'
                          : undefined
                    }
                  />
                ))}
              </ol>
              <p>{question.category}</p>
              <h2>{question.prompt}</h2>
              <ul>
                {question.options.map((option, index) => {
                  const right = given !== null && question.answer === index;
                  const wrong = given === index && !right;
                  return (
                    <li key={option}>
                      <button
                        type="button"
                        disabled={given !== null}
                        data-state={
                          right ? 'right' : wrong ? 'wrong' : undefined
                        }
                        onClick={(event) => answer(index, event.currentTarget)}
                      >
                        {option}
                        {right && <Check aria-hidden="true" />}
                        {wrong && <X aria-hidden="true" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {given !== null && (
                <div className="os-trivia-next">
                  <output>
                    {given === question.answer
                      ? 'Right! +10 XP'
                      : 'It’s ' + question.options[question.answer] + '.'}
                  </output>
                  <button
                    ref={on}
                    type="button"
                    className="finance-button"
                    onClick={(event) => {
                      if (answers.length === deck.length && score !== null)
                        coastFeedback(
                          score > 2 ? 'win' : 'save',
                          score + ' out of 5 today',
                          { origin: coastOrigin(event.currentTarget) },
                        );
                      setLooking(null);
                    }}
                  >
                    {answers.length === deck.length ? 'See my score' : 'Next'}
                  </button>
                </div>
              )}
            </section>
          ) : round && score !== null ? (
            <section className="os-trivia-end">
              <strong>
                {score}
                <small> / 5</small>
              </strong>
              <h2>
                {score === 5
                  ? 'A perfect round'
                  : score > 2
                    ? 'Nicely done'
                    : 'That was a hard one'}
              </h2>
              <p>New questions at midnight.</p>
              <button
                type="button"
                className="finance-quiet"
                onClick={openArcade}
              >
                Open the Arcade
              </button>
            </section>
          ) : (
            <section className="os-trivia-end">
              <h2>Ready for today’s five?</h2>
              <p>
                Each right answer is 10 XP. Finish every day to build a streak.
              </p>
              <button
                type="button"
                className="finance-button"
                disabled={busy}
                onClick={() => void start()}
              >
                {busy ? 'Picking questions…' : 'Start'}
              </button>
            </section>
          )}
          <p className="os-credit">
            {round?.offline ? (
              'Our own questions today, because Open Trivia DB wasn’t answering.'
            ) : (
              <>
                Questions from{' '}
                <a href="https://opentdb.com/" target="_blank" rel="noreferrer">
                  Open Trivia DB
                </a>
                ,{' '}
                <a
                  href="https://creativecommons.org/licenses/by-sa/4.0/"
                  target="_blank"
                  rel="noreferrer"
                >
                  CC BY-SA
                </a>
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
