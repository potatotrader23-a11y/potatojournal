import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDrive,
  parked,
  replayShare,
  ride,
  roadHeight,
  steer,
} from '../app/coast/drive.ts';

const road = [0, 3, 2, 5, 4, 6].map((y, index) => ({
  x: index * 50,
  y: 200 - y * 12,
}));
const view = { curved: true, across: 1, down: 1, half: 9 };

test('the road height meets every day and stays between its neighbours', () => {
  for (const { x, y } of road) {
    assert.ok(Math.abs(roadHeight(road, x, true) - y) < 1e-6);
    assert.ok(Math.abs(roadHeight(road, x, false) - y) < 1e-6);
  }
  assert.equal(roadHeight(road, -40, true), road[0].y);
  assert.equal(roadHeight(road, 999, true), road.at(-1).y);
  const between = roadHeight(road, 75, true);
  assert.ok(between > road[1].y && between < road[2].y);
});

test('steering arrives without overshooting, whatever the frame rate', () => {
  const ends = [1 / 120, 1 / 60, 1 / 20].map((seconds) => {
    const drive = createDrive();
    drive.ready = true;
    for (let time = 0; time < 0.5 - 1e-9; time += seconds) {
      steer(drive, 400, 0.24, seconds);
      assert.ok(drive.x <= 400);
    }
    const halfway = drive.x;
    for (let time = 0; time < 3; time += seconds)
      steer(drive, 400, 0.24, seconds);
    assert.ok(parked(drive, 400, 1));
    return halfway;
  });
  assert.ok(Math.max(...ends) - Math.min(...ends) < 0.5);
});

test('a replay starts and ends gently and never goes back', () => {
  assert.equal(replayShare(0), 0);
  assert.equal(replayShare(1), 1);
  let last = 0;
  let speed = 0;
  for (let i = 1; i <= 400; i++) {
    const now = replayShare(i / 400);
    assert.ok(now >= last);
    assert.ok(Math.abs(now - last - speed) < 0.0003, 'sudden change of speed');
    speed = now - last;
    last = now;
  }
});

test('a parked car sits on its day and a moving one never jumps', () => {
  const drive = createDrive();
  drive.x = road[3].x;
  ride(drive, road, { ...view, seconds: 0 });
  assert.equal(drive.left, road[3].x);
  assert.ok(Math.abs(drive.top - road[3].y) < 0.01);

  const trip = createDrive();
  ride(trip, road, { ...view, seconds: 0 });
  let before = { ...trip };
  for (let time = 0; time < 3; time += 1 / 60) {
    const speedBefore = trip.speed;
    steer(trip, 250, 0.24, 1 / 60);
    ride(trip, road, { ...view, seconds: 1 / 60, speedBefore });
    assert.ok(Math.abs(trip.tilt - before.tilt) < 0.1);
    assert.ok(Math.abs(trip.top - before.top) < 8);
    before = { ...trip };
  }
  assert.ok(Math.abs(trip.top - road[5].y) < 0.1);
});
