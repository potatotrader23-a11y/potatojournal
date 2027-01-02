'use client';

import { useEffect, useRef, useState } from 'react';
import { Delete } from 'lucide-react';
import { changePasscode, enterPasscode } from '@/lib/finance-store';
import { coastCue } from './coast/life';

type Step = 'enter' | 'current' | 'choose' | 'again';

const titles: Record<Step, string> = {
  enter: 'Enter your passcode',
  current: 'Your passcode now',
  choose: 'Choose a passcode',
  again: 'Type it once more',
};

function waitText(seconds: number) {
  if (seconds < 60) return seconds + (seconds === 1 ? ' second' : ' seconds');
  const minutes = Math.ceil(seconds / 60);
  return minutes + (minutes === 1 ? ' minute' : ' minutes');
}

/** Six numbers. The sixth one sends them, so there is no button to press. */
export default function Passcode({ start }: { start: Step }) {
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>(start);
  const [code, setCode] = useState('');
  const [current, setCurrent] = useState<string>();
  const [chosen, setChosen] = useState('');
  const [message, setMessage] = useState('');
  const [misses, setMisses] = useState(0);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => input.current?.focus(), [step, busy, wait]);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function missed(text: string) {
    setCode('');
    setMisses(misses + 1);
    setMessage(text);
    coastCue('error');
  }

  async function send(typed: string) {
    setMessage('');
    if (step === 'choose' || step === 'current') {
      if (step === 'choose') setChosen(typed);
      else setCurrent(typed);
      setCode('');
      setStep(step === 'choose' ? 'again' : 'choose');
      return;
    }
    if (step === 'again' && typed !== chosen) {
      setStep('choose');
      missed('Those two didn’t match. Choose it again.');
      return;
    }
    setBusy(true);
    const answer = await enterPasscode(typed, step === 'again', current);
    if (answer.status === 'open') {
      coastCue('save');
      return;
    }
    setBusy(false);
    // A wrong passcode while changing it goes back to the first question.
    if (step === 'again') setStep(start);
    if (answer.status === 'wait') {
      setWait(answer.seconds);
      missed('');
    } else if (answer.status === 'wrong')
      missed(
        'That’s not it. ' +
          answer.left +
          (answer.left === 1 ? ' try' : ' tries') +
          ' left.',
      );
    else missed('Couldn’t check it. Look at your connection and try again.');
  }

  function type(next: string) {
    if (busy || wait) return;
    const digits = next.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6) void send(digits);
    else if (digits) setMessage('');
  }

  const note = wait
    ? 'Too many tries. Wait ' + waitText(wait) + '.'
    : message ||
      (step === 'choose'
        ? 'Six numbers, asked each time you open Potato Finance.'
        : '');

  return (
    <div className="finance-passcode">
      <h1>{titles[step]}</h1>
      <div className="finance-dots" key={misses} data-wrong={misses > 0}>
        {Array.from({ length: 6 }, (_, index) => (
          <i
            key={index}
            data-filled={index < code.length || undefined}
            data-busy={busy || undefined}
          />
        ))}
        {/* The phone keyboard stays away: the numbers below are quicker. */}
        <input
          ref={input}
          value={code}
          onChange={(event) => type(event.target.value)}
          inputMode="none"
          autoComplete="off"
          aria-label={titles[step]}
          disabled={busy || wait > 0}
        />
      </div>
      <output>{note}</output>
      <div className="finance-keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={busy || wait > 0}
            onClick={() => type(code + digit)}
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          aria-label="Delete the last number"
          disabled={busy || !code}
          onClick={() => type(code.slice(0, -1))}
        >
          <Delete aria-hidden="true" size={22} />
        </button>
      </div>
      {start !== 'enter' ? (
        <button
          type="button"
          className="finance-quiet"
          onClick={() => changePasscode(false)}
        >
          {start === 'choose' ? 'Not now' : 'Keep the one I have'}
        </button>
      ) : (
        misses > 0 && (
          <p className="finance-forgot">
            Forgot it? It can be reset from your Supabase project. Your entries
            are safe.
          </p>
        )
      )}
    </div>
  );
}
