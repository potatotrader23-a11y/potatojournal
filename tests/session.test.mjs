import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countdown,
  momentOf,
  readHolidays,
  savedHolidays,
  sessionAt,
  sessionWords,
} from '../lib/session.ts';
import { weekdayName } from '../lib/review.ts';

const at = (moment) => Date.parse(moment);
const see = (moment, holidays = savedHolidays) => {
  const { state, until, holiday, ahead } = sessionAt(at(moment), holidays);
  return [
    state,
    new Date(until).toISOString().slice(0, 16),
    holiday?.title ?? null,
    ahead?.title ?? null,
  ];
};

test('a normal winter day, from before the open to after the close', () => {
  assert.deepEqual(see('2027-01-06T00:30Z'), [
    'before',
    '2027-01-06T08:00',
    null,
    null,
  ]);
  assert.deepEqual(see('2027-01-06T07:59Z'), [
    'before',
    '2027-01-06T08:00',
    null,
    null,
  ]);
  assert.deepEqual(see('2027-01-06T08:00Z'), [
    'open',
    '2027-01-06T17:00',
    null,
    null,
  ]);
  assert.deepEqual(see('2027-01-06T16:59Z'), [
    'open',
    '2027-01-06T17:00',
    null,
    null,
  ]);
  assert.deepEqual(see('2027-01-06T17:00Z'), [
    'after',
    '2027-01-07T08:00',
    null,
    null,
  ]);
});

test('summer time moves the session an hour', () => {
  assert.deepEqual(see('2027-07-07T06:30Z'), [
    'before',
    '2027-07-07T07:00',
    null,
    null,
  ]);
  assert.deepEqual(see('2027-07-07T07:00Z'), [
    'open',
    '2027-07-07T16:00',
    null,
    null,
  ]);
  assert.equal(
    new Date(momentOf('2027-10-29', 8)).toISOString(),
    '2027-10-29T07:00:00.000Z',
  );
  assert.equal(
    new Date(momentOf('2027-11-01', 8)).toISOString(),
    '2027-11-01T08:00:00.000Z',
  );
});

test('the weekend runs from Friday to Sunday evening in New York', () => {
  assert.deepEqual(see('2027-01-08T18:00Z'), [
    'after',
    '2027-01-11T08:00',
    null,
    null,
  ]);
  assert.deepEqual(see('2027-01-08T22:00Z'), [
    'weekend',
    '2027-01-11T08:00',
    null,
    null,
  ]);
  assert.equal(see('2027-01-09T12:00Z')[0], 'weekend');
  assert.equal(see('2027-01-10T21:59Z')[0], 'weekend');
  assert.deepEqual(see('2027-01-10T22:00Z'), [
    'before',
    '2027-01-11T08:00',
    null,
    null,
  ]);
  // New York changes its clocks two weeks before London.
  assert.equal(see('2027-03-19T20:59Z')[0], 'after');
  assert.equal(see('2027-03-19T21:00Z')[0], 'weekend');
});

test('Easter: two holidays, a weekend and a clock change', () => {
  const tuesday = '2027-03-30T07:00';
  assert.deepEqual(see('2027-03-25T18:00Z'), [
    'after',
    tuesday,
    null,
    'Good Friday',
  ]);
  assert.deepEqual(see('2027-03-26T10:00Z'), [
    'holiday',
    tuesday,
    'Good Friday',
    'Easter Monday',
  ]);
  assert.deepEqual(see('2027-03-27T10:00Z'), [
    'weekend',
    tuesday,
    null,
    'Easter Monday',
  ]);
  assert.deepEqual(see('2027-03-29T10:00Z'), [
    'holiday',
    tuesday,
    'Easter Monday',
    null,
  ]);
  assert.equal(see('2027-03-30T07:00Z')[0], 'open');
});

test('Christmas Day and New Year’s Day shut the whole market', () => {
  assert.deepEqual(see('2026-12-25T10:00Z'), [
    'closed',
    '2026-12-29T08:00',
    'Christmas Day',
    'Boxing Day',
  ]);
  assert.deepEqual(see('2027-01-01T10:00Z'), [
    'closed',
    '2027-01-04T08:00',
    'New Year’s Day',
    null,
  ]);
  // Christmas 2027 is on a Saturday: Monday is only a bank holiday.
  assert.equal(see('2027-12-25T10:00Z')[0], 'weekend');
  assert.equal(see('2027-12-27T10:00Z')[0], 'holiday');
  // Still known if the list ever runs out.
  assert.equal(see('2031-12-25T10:00Z')[0], 'closed');
});

test('a one-off holiday from the feed counts', () => {
  const extra = [{ date: '2027-06-09', title: 'A new bank holiday' }];
  assert.equal(see('2027-06-09T10:00Z')[0], 'open');
  assert.equal(see('2027-06-09T10:00Z', extra)[0], 'holiday');
});

test('the feed is read, and nonsense is refused', () => {
  const events = [
    { title: 'Good Friday', date: '2027-03-26', notes: '', bunting: false },
    { title: 'Christmas Day', date: '2027-12-27', notes: 'Substitute day' },
    { title: 'Broken', date: 'soon' },
    null,
  ];
  assert.deepEqual(readHolidays({ 'england-and-wales': { events } }), [
    { date: '2027-03-26', title: 'Good Friday' },
    { date: '2027-12-27', title: 'Christmas Day', moved: true },
  ]);
  for (const data of [null, 'x', {}, { 'england-and-wales': { events: [] } }])
    assert.equal(readHolidays(data), null);
  assert.ok(
    savedHolidays.every(
      ({ date }) => !['Saturday', 'Sunday'].includes(weekdayName(date)),
    ),
  );
});

test('the words, in Manila', () => {
  const say = (moment) => {
    const now = at(moment);
    const { title, detail } = sessionWords(
      sessionAt(now, savedHolidays),
      now,
      'Asia/Manila',
    );
    return title + ' | ' + detail;
  };
  assert.equal(
    say('2027-01-06T05:46Z'),
    'London opens in 2h 14m | 4:00 PM your time',
  );
  assert.equal(
    say('2027-01-06T07:50:19Z'),
    'London opens in 9:41 | 4:00 PM your time',
  );
  assert.equal(
    say('2027-01-06T13:40Z'),
    'London is open | Closes in 3h 20m, at 1:00 AM your time',
  );
  assert.equal(
    say('2027-01-06T18:00Z'),
    'London is done for today | Opens today, 4:00 PM your time',
  );
  assert.equal(
    say('2027-01-02T04:40Z'),
    'Closed for the weekend | London opens Monday, 4:00 PM your time',
  );
  assert.equal(
    say('2027-03-25T19:00Z'),
    'London is done for today | Today is Good Friday. Opens Tuesday, 3:00 PM your time',
  );
  assert.equal(
    say('2027-03-29T09:00Z'),
    'UK holiday: Easter Monday | The pound may be quiet. London opens tomorrow, 3:00 PM your time',
  );
  assert.equal(
    say('2027-01-01T09:00Z'),
    'Market closed for New Year’s Day | London opens Monday, 4:00 PM your time',
  );
  assert.equal(
    say('2027-12-24T18:00Z'),
    'London is done for today | Monday is the day off for Christmas Day. Opens Wednesday, 4:00 PM your time',
  );
});

test('countdowns', () => {
  const left = (seconds) => countdown(seconds * 1000, 0);
  assert.deepEqual(
    [0, 59, 599, 600, 3600, 3660, 86_400, 90_000, 155_000].map(left),
    ['0:00', '0:59', '9:59', '10m', '1h', '1h 1m', '1d', '1d 1h', '1d 19h'],
  );
});
