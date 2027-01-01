'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { CoastIcon } from './coast/icons';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';
import { allDates, periodRange, type DateRange } from '@/lib/journal-analytics';

function dateFromText(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const utc = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(+utc) || !utc.toISOString().startsWith(value))
    return undefined;
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

function dateText(date: Date | undefined) {
  if (!date) return '';
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export default function WorkspaceDateFilter({
  value,
  onChange,
  earliest,
  latest,
  today,
  years = [],
  formatDate,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
  earliest?: string;
  latest?: string;
  today: string;
  years?: string[];
  formatDate: (date: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [month, setMonth] = useState(() => dateFromText(latest ?? today)!);
  const from = dateFromText(draft.from);
  const to = dateFromText(draft.to);
  const invalid = Boolean(
    (draft.from && !from) ||
    (draft.to && !to) ||
    (draft.to && draft.from > draft.to),
  );
  const selectedYear = years.find(
    (year) => value.from === year + '-01-01' && value.to === year + '-12-31',
  );
  const label =
    selectedYear ??
    (value.from && value.to
      ? value.from === value.to
        ? formatDate(value.from)
        : formatDate(value.from) + ' – ' + formatDate(value.to)
      : value.from
        ? 'From ' + formatDate(value.from)
        : value.to
          ? 'Through ' + formatDate(value.to)
          : 'All time');
  const presets = [
    { label: 'All time', range: allDates },
    { label: '1 month', range: periodRange(today, '1m') },
    { label: '3 months', range: periodRange(today, '3m') },
    { label: '6 months', range: periodRange(today, '6m') },
    { label: 'This year', range: periodRange(today, 'ytd') },
  ];
  const annual = years.map((year) => ({
    label: year,
    range: { from: year + '-01-01', to: year + '-12-31' },
  }));
  function apply(range: DateRange) {
    onChange(range);
    setOpen(false);
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraft(value);
          setMonth(dateFromText(value.to || value.from || latest || today)!);
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger
        className="overview-date-trigger"
        aria-label={'Date range, ' + label}
      >
        <CoastIcon name="Date range" />
        <span>{label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="overview-date-popover"
      >
        <PopoverTitle>Date range</PopoverTitle>
        <div className="overview-date-presets" aria-label="Date presets">
          {presets.map(({ label: preset, range }) => (
            <button
              key={preset}
              type="button"
              aria-pressed={range.from === value.from && range.to === value.to}
              onClick={() => apply(range)}
            >
              {preset}
            </button>
          ))}
        </div>
        {annual.length > 0 && (
          <div
            className="overview-date-presets workspace-year-options"
            aria-label="Calendar years"
          >
            {annual.map(({ label: year, range }) => (
              <button
                key={year}
                type="button"
                aria-pressed={selectedYear === year}
                onClick={() => apply(range)}
              >
                {year}
              </button>
            ))}
          </div>
        )}
        <div className="overview-date-fields">
          <label>
            From
            <input
              type="text"
              autoComplete="off"
              placeholder="YYYY-MM-DD"
              value={draft.from}
              onChange={(event) =>
                setDraft({ ...draft, from: event.target.value })
              }
            />
          </label>
          <label>
            Through
            <input
              type="text"
              autoComplete="off"
              placeholder="YYYY-MM-DD"
              value={draft.to}
              onChange={(event) =>
                setDraft({ ...draft, to: event.target.value })
              }
            />
          </label>
        </div>
        <DayPicker
          className="overview-calendar"
          mode="range"
          month={month}
          onMonthChange={setMonth}
          captionLayout="dropdown"
          startMonth={
            new Date(Math.min(2023, Number((earliest ?? today).slice(0, 4))), 0)
          }
          endMonth={
            new Date(
              Math.max(
                Number(today.slice(0, 4)),
                Number((latest ?? today).slice(0, 4)),
              ),
              11,
            )
          }
          selected={from ? { from, to } : undefined}
          onSelect={(range) =>
            setDraft({ from: dateText(range?.from), to: dateText(range?.to) })
          }
        />
        {invalid && (
          <p className="overview-date-error" role="alert">
            Use YYYY-MM-DD and put the earlier date first.
          </p>
        )}
        <button
          type="button"
          className="overview-action"
          disabled={invalid}
          onClick={() => apply(draft)}
        >
          Apply dates
        </button>
      </PopoverContent>
    </Popover>
  );
}
