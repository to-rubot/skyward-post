// The three sorties of SKYWARD POST. Each mission is a list of rings to fly through in
// order; mission 2 adds ground targets to shoot, mission 3 adds storm wind and ends
// with the runway landing instead of a last ring.

import { RUNWAY } from './config.js';

function ring(x, y, altitude) {
  return { x, y, altitude, passed: false };
}

export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Mission 1 · Ring Run',
    brief: 'Fly through all 8 rings over the valley.',
    fuel: 100,
    wind: 0,
    rings: [
      ring(120, -900, 250), ring(430, -1750, 300), ring(300, -2600, 260),
      ring(-180, -3400, 330), ring(-420, -4250, 280), ring(-60, -5050, 360),
      ring(330, -5850, 300), ring(200, -6650, 270),
    ],
    targets: [],
  },
  {
    id: 'canyon-targets',
    name: 'Mission 2 · Canyon Targets',
    brief: 'Thread 5 rings and knock out 4 fuel dumps. Flak bites below 200 m near a live dump.',
    fuel: 100,
    wind: 0.25,
    rings: [
      ring(240, -7350, 290), ring(-260, -8050, 250), ring(-540, -8750, 320),
      ring(-140, -9450, 260), ring(180, -10150, 300),
    ],
    targets: [
      { x: -700, y: -7900, hit: false },
      { x: 420, y: -8600, hit: false },
      { x: -480, y: -9300, hit: false },
      { x: 560, y: -10050, hit: false },
    ],
  },
  {
    id: 'storm-delivery',
    name: 'Mission 3 · Storm Delivery',
    brief: 'Gusts push you sideways. Pass 4 rings, then land on the runway: slow, low and lined up.',
    fuel: 82,
    wind: 1,
    rings: [
      ring(60, -10850, 300), ring(-320, -11500, 350),
      ring(120, -12150, 280), ring(200, -12800, 210),
    ],
    targets: [],
    landing: true,
  },
];

/** The runway approach point the final mission aims at (its near threshold). */
export function runwayThreshold() {
  return { x: RUNWAY.x, y: RUNWAY.y + RUNWAY.length / 2 };
}
