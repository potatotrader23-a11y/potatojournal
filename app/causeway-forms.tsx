'use client';

import { useRef, useState, type SyntheticEvent } from 'react';
import { settleDeletes } from '@/lib/deferred-delete';
import { coastSelected } from './coast/clock';
import {
  coastFeedback,
  coastMutationId,
  coastSubmitOrigin,
} from './coast/feedback';
import { CoastIcon } from './coast/icons';
import { coastCue } from './coast/life';
import { CoastUploadPreview } from './coast/upload';
import { PlanChoice } from './journal-review';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  grossUsd,
  journalBalance,
  journalSetups,
  type JournalBalance,
} from '@/lib/causeway';
import { createClient } from '@/lib/supabase/client';

const cash = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export function CausewayTradeForm({
  close,
  saved,
}: {
  close: () => void;
  saved: () => Promise<void>;
}) {
  const [closed, setClosed] = useState(false);
  const [followedPlan, setFollowedPlan] = useState<boolean | null>(null);
  const [direction, setDirection] = useState('Buy');
  const [pips, setPips] = useState('');
  const [stop, setStop] = useState('');
  const [lots, setLots] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const submitLock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const today = new Date();
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(today);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(today);
  const riskMultiple =
    closed && pips !== '' && Number(stop) > 0
      ? Number(pips) / Number(stop)
      : null;

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    const origin = coastSubmitOrigin(event.nativeEvent);
    setBusy(true);
    setError('');
    try {
      const form = new FormData(event.currentTarget);
      form.set('direction', direction);
      form.set('entryMode', closed ? 'closed' : 'open');
      if (closed && followedPlan !== null)
        form.set('followedPlan', followedPlan ? 'yes' : 'no');
      if (coastSelected()) form.delete('setup');
      await settleDeletes();
      const response = await fetch('/api/trades', {
        method: 'POST',
        body: form,
      });
      if (!response.ok) {
        const value = await response.json().catch(() => ({}));
        const message =
          value.error ?? 'The trade could not be saved. Try again.';
        setError(message);
        coastFeedback('error', message);
        return;
      }
      const id = await coastMutationId(response);
      await saved();
      close();
      const result = riskMultiple ?? 0;
      const label =
        (result > 0 ? '+' : '') +
        result.toFixed(Number.isInteger(result) ? 0 : 2) +
        'R';
      coastFeedback(
        closed && result !== 0 ? (result > 0 ? 'win' : 'loss') : 'save',
        closed ? 'Trade logged · ' + label : 'Trade logged',
        { origin, label: closed ? label : undefined, rowId: id },
      );
    } catch {
      const message =
        'Could not reach the journal. Check your connection and try again.';
      setError(message);
      coastFeedback('error', message);
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent className="causeway-dialog coast-live-panel">
        <DialogHeader>
          <DialogTitle>Log a GBPUSD trade</DialogTitle>
          <DialogDescription>5m or 15m · London time</DialogDescription>
        </DialogHeader>
        <form className="causeway-form" onSubmit={submit}>
          <div className="causeway-switches" aria-label="Trade status">
            <button
              type="button"
              aria-pressed={!closed}
              onClick={() => setClosed(false)}
            >
              Open trade
            </button>
            <button
              type="button"
              aria-pressed={closed}
              onClick={() => setClosed(true)}
            >
              Closed trade
            </button>
          </div>
          <div className="causeway-fields">
            <label className="coast-hide-setup">
              Setup
              <select name="setup">
                <option value="">Untagged</option>
                {journalSetups.map((setup) => (
                  <option key={setup}>{setup}</option>
                ))}
              </select>
            </label>
            <label>
              Strategy
              <select name="timeframe">
                <option value="5m">5m</option>
                <option value="15m">15m</option>
              </select>
            </label>
            <label>
              Trade date
              <input
                type="date"
                name="tradeDate"
                defaultValue={date}
                required
              />
            </label>
            <label>
              Trade time
              <input
                type="time"
                name="tradeTime"
                defaultValue={time}
                required
              />
            </label>
          </div>
          <div className="causeway-switches" aria-label="Trade direction">
            <button
              type="button"
              aria-pressed={direction === 'Buy'}
              onClick={() => setDirection('Buy')}
            >
              Long
            </button>
            <button
              type="button"
              aria-pressed={direction === 'Sell'}
              onClick={() => setDirection('Sell')}
            >
              Short
            </button>
          </div>
          <div className="causeway-fields">
            {closed && (
              <label>
                Pips made
                <input
                  name="resultPips"
                  type="number"
                  min="-10000"
                  max="10000"
                  step=".01"
                  value={pips}
                  onChange={(e) => setPips(e.target.value)}
                  required
                />
              </label>
            )}
            <label>
              Stop, pips
              <input
                name="stopPips"
                type="number"
                min=".01"
                max="10000"
                step=".01"
                value={stop}
                onChange={(e) => setStop(e.target.value)}
                required={closed}
              />
            </label>
            <label>
              Standard lots
              <input
                name="lots"
                type="number"
                min=".01"
                max="10000"
                step=".01"
                value={lots}
                onChange={(e) => setLots(e.target.value)}
              />
            </label>
          </div>
          {riskMultiple !== null && (
            <p className="causeway-form-summary">
              {riskMultiple.toFixed(2)}R
              {Number(lots) > 0
                ? ' · ' +
                  cash.format(grossUsd(Number(pips), Number(lots))) +
                  ' before fees'
                : ''}
            </p>
          )}
          {closed && (
            <PlanChoice value={followedPlan} onChange={setFollowedPlan} />
          )}
          <label>
            What did you see?
            <textarea name="notes" maxLength={5000} rows={3} />
          </label>
          <label className="coast-quick-upload">
            <span>
              <CoastIcon name="Screenshot" /> Chart screenshot
            </span>
            <input
              name="image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                const next = event.target.files?.[0] ?? null;
                setImage(next);
                if (next) coastCue('tap');
              }}
            />
          </label>
          <CoastUploadPreview file={image} label="Entry screenshot preview" />
          {error && (
            <p role="alert" className="causeway-negative">
              {error}
            </p>
          )}
          <button type="submit" className="causeway-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save trade'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CausewayBalanceForm({
  initial,
  close,
  update,
}: {
  initial: JournalBalance;
  close: () => void;
  update: (balance: JournalBalance) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const balance = journalBalance({
      startingBalance: Number(form.get('balance')),
      startDate: form.get('startDate'),
      riskCap: Number(form.get('riskCap')),
    });
    if (balance.startingBalance !== null && !balance.startDate) {
      setError('Choose the date your starting balance applies to.');
      coastFeedback(
        'error',
        'Choose the date your starting balance applies to.',
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { error: saveError } = await createClient().auth.updateUser({
        data: { causewayBalance: balance },
      });
      if (saveError) {
        setError('Could not save your balance settings. Try again.');
        coastFeedback(
          'error',
          'Could not save your balance settings. Try again.',
        );
        return;
      }
      update(balance);
      close();
      coastFeedback('save', 'Balance settings saved');
    } catch {
      setError('Could not connect. Try again.');
      coastFeedback('error', 'Could not connect. Try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent className="causeway-dialog">
        <DialogHeader>
          <DialogTitle>Balance and open risk</DialogTitle>
          <DialogDescription>
            Set a USD starting balance to see an equity estimate from your
            logged GBPUSD trades.
          </DialogDescription>
        </DialogHeader>
        <form className="causeway-form" onSubmit={save}>
          <label>
            Starting balance, USD
            <input
              name="balance"
              type="number"
              min=".01"
              max="100000000"
              step=".01"
              defaultValue={initial.startingBalance ?? ''}
            />
          </label>
          <label>
            Balance starts on
            <input
              name="startDate"
              type="date"
              defaultValue={initial.startDate}
            />
          </label>
          <label>
            Open risk cap, %
            <input
              name="riskCap"
              type="number"
              min=".01"
              max="100"
              step=".01"
              defaultValue={initial.riskCap ?? ''}
            />
          </label>
          <p className="causeway-form-summary">
            The estimate uses recorded pips and standard lots before fees. The
            journal shows R if any results since the start date lack USD data.
          </p>
          {error && (
            <p role="alert" className="causeway-negative">
              {error}
            </p>
          )}
          <button className="causeway-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
