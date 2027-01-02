import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeRoad,
  makeRoads,
  middleRoad,
  roadCount,
  roadFacts,
  roadTrades,
} from '../lib/roads.ts';

const steady = () => {
  let seed = 11;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};

test('one road, worked by hand', () => {
  const road = makeRoad([2, -1, -1, -1, 2, -1, 0, -1, 3]);
  assert.deepEqual(road.path, [0, 2, 1, 0, -1, 1, 0, 0, -1, 2]);
  assert.equal(road.end, 2);
  // From +2 down to −1.
  assert.equal(road.dip, 3);
  // A break-even ends a losing run.
  assert.equal(road.run, 3);
  assert.equal(makeRoad([-1, -1]).dip, 2);
});

test('a hundred roads of thirty trades, sorted from worst to best', () => {
  const roads = makeRoads([2, -1, -1, 3, 0], steady());
  assert.equal(roads.length, roadCount);
  for (const [index, { path, end }] of roads.entries()) {
    assert.equal(path.length, roadTrades + 1);
    assert.equal(path[0], 0);
    assert.equal(path.at(-1), end);
    if (index) assert.ok(end >= roads[index - 1].end);
    path
      .slice(1)
      .forEach((value, trade) =>
        assert.ok([2, -1, 3, 0].includes(value - path[trade])),
      );
  }
});

test('the facts match the roads', () => {
  const roads = makeRoads([2, -1, -1, 2, -1], steady());
  const facts = roadFacts(roads);
  assert.equal(facts.ahead, roads.filter(({ end }) => end > 0).length);
  assert.ok(facts.ahead + facts.behind <= roadCount);
  assert.ok(facts.dip <= facts.worstDip && facts.run <= facts.worstRun);
  assert.ok(roads.filter(({ dip }) => dip <= facts.dip).length >= 50);
  assert.ok(
    roads.filter(({ end }) => end >= roads[middleRoad].end).length >= 50,
  );
  const lost = roadFacts(makeRoads([-1], steady()));
  assert.deepEqual(
    [lost.ahead, lost.behind, lost.dip, lost.run],
    [0, 100, 30, 30],
  );
});
