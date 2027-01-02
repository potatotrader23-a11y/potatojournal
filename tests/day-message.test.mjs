import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKind, pickMessage } from '../lib/day-message.ts';
import { messages } from '../lib/messages.ts';
import { addDays } from '../lib/review.ts';

// 6 January 2027 is a Wednesday.
const today = '2027-01-06';
const day = (own = {}) =>
  dayKind({
    closed: [],
    openDates: [],
    savedDates: [],
    today,
    hour: 9,
    ...own,
  });

test('the note fits the day', () => {
  assert.equal(day(), 'before');
  assert.equal(day({ hour: 12 }), 'none');
  assert.equal(day({ today: '2027-01-09' }), 'rest');
  assert.equal(day({ holiday: true }), 'holiday');
  assert.equal(day({ holiday: true, savedDates: [today] }), 'practice');
  assert.equal(day({ savedDates: [today], hour: 20 }), 'practice');
  assert.equal(
    day({ savedDates: ['2027-01-09'], today: '2027-01-09' }),
    'practice',
  );
  assert.equal(day({ openDates: [today], savedDates: [today] }), 'running');
  assert.equal(day({ openDates: ['2027-01-05'] }), 'running');
  assert.equal(day({ openDates: ['2026-12-01'] }), 'before');
});

test('closed trades decide first, by what the day adds up to', () => {
  const on = (...results) => results.map((r) => ({ date: today, r }));
  assert.equal(day({ closed: on(2), openDates: [today] }), 'win');
  assert.equal(day({ closed: on(-1, 2) }), 'win');
  assert.equal(day({ closed: on(-1) }), 'loss');
  assert.equal(day({ closed: on(1, -1) }), 'even');
  assert.equal(day({ closed: on(0) }), 'even');
  assert.equal(day({ closed: on(0.1, 0.2, -0.3) }), 'even');
  const before = [2, -1, -1].map((r) => ({ date: '2027-01-05', r }));
  assert.equal(day({ closed: [...before, ...on(-1)] }), 'streak');
  assert.equal(day({ closed: [...before.slice(0, 2), ...on(-1)] }), 'loss');
  // Yesterday's losses alone are not today's news.
  assert.equal(
    day({ closed: [...before, { date: '2027-01-05', r: -1 }] }),
    'before',
  );
});

test('no note repeats until its whole pile has been used', () => {
  for (const [kind, pile] of Object.entries(messages)) {
    const shown = pile.map((_, index) =>
      pickMessage(pile, kind, addDays(today, index)),
    );
    assert.equal(new Set(shown).size, pile.length, kind);
    assert.equal(pickMessage(pile, kind, today), shown[0]);
    const extra = Array.from({ length: pile.length / 2 }, (_, more) =>
      pickMessage(pile, kind, today, more),
    );
    assert.equal(new Set(extra).size, extra.length, kind + ' extra');
  }
});

test('the notes keep to the house rules', () => {
  const all = Object.values(messages).flat();
  assert.ok(all.length >= 400);
  assert.equal(new Set(all.map((text) => text.toLowerCase())).size, all.length);
  for (const text of all) {
    assert.ok(text.length <= 110, text);
    assert.ok(!text.includes("'") && !text.includes('!'), text);
    assert.match(text, /^[A-Z].*[.?]$/, text);
  }
});
