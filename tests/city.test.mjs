import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cityMood,
  landmarkLimit,
  landmarksReached,
  planCity,
} from '../lib/city.ts';
import { savedHolidays, sessionAt } from '../lib/session.ts';

const sizes = [
  [320, 263],
  [390, 263],
  [768, 360],
  [1216, 580],
  [2299, 590],
];

test('the same screen gives the same city', () => {
  assert.deepEqual(planCity(1216, 580, 3), planCity(1216, 580, 3));
});

test('there is a window for hundreds of saves on any screen', () => {
  for (const [width, height] of sizes) {
    for (const reached of [0, 3, 14]) {
      const { windows } = planCity(width, height, reached);
      const note =
        width + ' wide, ' + reached + ' landmarks: ' + windows.length;
      assert.ok(windows.length > (width < 600 ? 300 : 450), note);
      assert.ok(
        windows.every(({ x, y }) => x >= 0 && x <= width && y < 0),
        note,
      );
      const spots = new Set(
        windows.map(({ back, x, y }) => [back, x, y].join()),
      );
      assert.equal(spots.size, windows.length, note);
    }
  }
});

test('landmarks arrive one by one, then towers get gold crowns', () => {
  const names = (reached, width = 2299) =>
    planCity(width, 590, reached).landmarks.map(({ name }) => name);
  assert.deepEqual(names(0), []);
  for (let reached = 1; reached <= landmarkLimit; reached++) {
    assert.equal(names(reached).length, reached);
    assert.deepEqual(names(reached).slice(0, -1), names(reached - 1));
  }
  assert.equal(planCity(2299, 590, landmarkLimit).crowns.length, 0);
  assert.equal(planCity(2299, 590, landmarkLimit + 3).crowns.length, 3);
  // A phone shows the newest ones, with room between them.
  const phone = planCity(390, 263, 8).landmarks;
  assert.ok(phone.length >= 2 && phone.at(-1).name === names(8).at(-1));
  for (let index = 1; index < phone.length; index++)
    assert.ok(phone[index].x - phone[index - 1].x > 50);
});

test('a landmark is earned at each 50R and survives a losing streak', () => {
  const run = (...results) =>
    results.map((r, index) => ({
      date: '2026-01-' + String(index + 1).padStart(2, '0'),
      time: '09:00',
      r: r ?? 0,
      outcome: r === null ? null : 'x',
    }));
  assert.equal(landmarksReached([], []), 0);
  assert.equal(landmarksReached(run(49.9)), 0);
  assert.equal(landmarksReached(run(30, 20)), 1);
  assert.equal(landmarksReached(run(60, -40, -30)), 1);
  assert.equal(landmarksReached(run(60, null), run(120)), 3);
  // Out of order: the peak is found by date, not by position.
  assert.equal(landmarksReached(run(60, -40, 35).reverse()), 1);
});

test('the city wakes up with London and goes dark after it', () => {
  const at = (moment) => {
    const now = Date.parse(moment);
    return cityMood(sessionAt(now, savedHolidays), now);
  };
  const lights = (moment) => at(moment).lights;
  assert.ok(lights('2027-01-06T03:00Z') < lights('2027-01-06T07:50Z'));
  assert.ok(lights('2027-01-06T07:59Z') < lights('2027-01-06T08:00Z'));
  assert.ok(lights('2027-01-06T08:00Z') < lights('2027-01-06T10:00Z'));
  assert.ok(lights('2027-01-06T17:30Z') > lights('2027-01-06T19:30Z'));
  assert.ok(lights('2027-01-06T22:00Z') < 0.1);
  for (let hour = 0; hour < 24 * 8; hour++) {
    const { lights: lit, traffic } = at(
      new Date(
        Date.parse('2027-01-01T00:20Z') + hour * 3_600_000,
      ).toISOString(),
    );
    assert.ok(lit > 0 && lit < 0.5 && traffic > 0 && traffic <= 1);
  }
});

test('the city behind the sidebar leaves the open part laid out as before', () => {
  const plain = planCity(1216, 590, 5);
  const wider = planCity(1440, 590, 5, 224);
  assert.equal(wider.width, 1440);
  assert.deepEqual(
    wider.landmarks.map(({ name, x }) => [name, Math.round(x - 224)]),
    plain.landmarks.map(({ name, x }) => [name, Math.round(x)]),
  );
  // Buildings reach the far left, and no sign hides behind the sidebar.
  assert.ok(wider.front[0].x <= 0);
  assert.ok(wider.signs.every(({ x }) => x > 224));
});
