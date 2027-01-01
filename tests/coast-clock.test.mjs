import assert from 'node:assert/strict';
import test from 'node:test';
import { observeCoastFrames, wakeCoast } from '../app/coast/clock.ts';

test('coast uses one animation clock and pauses or draws a static frame as appropriate', (t) => {
  const element = class {};
  const root = { dataset: { theme: 'gta-6' } };
  const document = {
    documentElement: root,
    hidden: false,
    addEventListener() {},
    removeEventListener() {},
  };
  const preference = {
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  };
  const scheduled = new Map();
  let frame = 0;
  let visibility;
  const names = {
    document,
    window: { matchMedia: () => preference },
    HTMLElement: element,
    IntersectionObserver: class {
      constructor(callback) {
        visibility = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame: (callback) => {
      scheduled.set(++frame, callback);
      return frame;
    },
    cancelAnimationFrame: (id) => scheduled.delete(id),
  };
  for (const [key, value] of Object.entries(names)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (before) Object.defineProperty(globalThis, key, before);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  const first = new element();
  const second = new element();
  const painted = [];
  const one = observeCoastFrames(first, (...args) =>
    painted.push(['first', ...args]),
  );
  const two = observeCoastFrames(second, (...args) =>
    painted.push(['second', ...args]),
  );
  assert.equal(scheduled.size, 0, 'offscreen scenes have no scheduled work');

  visibility([
    { target: first, isIntersecting: true },
    { target: second, isIntersecting: true },
  ]);
  assert.equal(scheduled.size, 1, 'both visible scenes use one RAF');
  const [id, render] = [...scheduled.entries()][0];
  scheduled.delete(id);
  render(32);
  assert.deepEqual(
    painted.map(([key]) => key),
    ['first', 'second'],
  );
  assert.equal(scheduled.size, 1);

  document.hidden = true;
  wakeCoast();
  assert.equal(scheduled.size, 0, 'a hidden tab cancels its frame');

  document.hidden = false;
  root.dataset.theme = 'space';
  wakeCoast();
  assert.equal(scheduled.size, 0, 'other themes do not start the coast clock');

  root.dataset.theme = 'gta-6';
  preference.matches = true;
  wakeCoast();
  assert.equal(scheduled.size, 0, 'reduced motion never queues new RAF');
  assert.deepEqual(painted.slice(-2), [
    ['first', 0, 0, true],
    ['second', 0, 0, true],
  ]);
  one();
  two();
});
