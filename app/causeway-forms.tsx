'use client';

import { useState, type SyntheticEvent } from 'react';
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
  const [direction, setDirection] = useState('Buy');
  const [pips, setPips] = useState('');
  const [stop, setStop] = useState('');
  const [lots, setLots] = useState('');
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
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const form = new FormData(event.currentTarget);
      form.set('direction', direction);
      form.set('entryMode', closed ? 'closed' : 'open');
      const response = await fetch('/api/trades', {
        method: 'POST',
        body: form,
      });
      if (!response.ok) {
        const value = await response.json().catch(() => ({}));
        setError(value.error ?? 'The trade could not be saved. Try again.');
        return;
      }
      await saved();
      close();
    } catch {
      setError(
        'Could not reach the journal. Check your connection and try again.',
      );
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
            <label>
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
          <label>
            What did you see?
            <textarea name="notes" maxLength={5000} rows={3} />
          </label>
          <label>
            Chart screenshot
            <input
              name="image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
            />
          </label>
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
        return;
      }
      update(balance);
      close();
    } catch {
      setError('Could not connect. Try again.');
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
