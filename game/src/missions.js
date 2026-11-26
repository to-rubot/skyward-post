// The three sorties of SKYWARD POST, as data: each mission lays a line of
// rings down the valley, and later missions add ground targets, weather and
// the final landing. The world module flies them; this file only says where
// things are and what each mission asks of the pilot.

import { RUNWAY } from './config.js';

/**
 * A ring line: starts ahead of the take-off point and works north, stepping
 * sideways and up or down so the pilot must bank and manage altitude, never
 * just fly straight. `swing` is the sideways step between rings in metres.
 */
function ringLine(count, firstY, gapY, swing, baseAltitude, climb) {
  const rings = [];
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    rings.push({
      x: side * swing * (0.55 + 0.45 * Math.sin(i * 1.7)),
      y: firstY - i * gapY,
      altitude: baseAltitude + Math.sin(i * 0.9) * 55 + i * climb,
      passed: false,
    });
  }
  return rings;
}

export const MISSIONS = [
  {
    name: 'Mission 1 · Ring Run',
    brief: 'Fly the valley post run: pass every ring to deliver the mail.',
    rings: ringLine(8, -900, 780, 330, 320, 6),
    targets: [],
    gust: 0,
    landing: false,
  },
  {
    name: 'Mission 2 · Canyon Targets',
    brief: 'Rings first, then strafe the four fuel dumps. Flak guards them below 200 m.',
    rings: ringLine(5, -900, 720, 380, 300, 4),
    targets: [
      { x: 420, y: -5200, hits: 0, alive: true },
      { x: -520, y: -6100, hits: 0, alive: true },
      { x: 300, y: -7050, hits: 0, alive: true },
      { x: -260, y: -7950, hits: 0, alive: true },
    ],
    gust: 0,
    landing: false,
  },
  {
    name: 'Mission 3 · Storm Delivery',
    brief: 'Gusts over the ridge road. Fly the rings, then land on the runway: slow, low, lined up.',
    rings: ringLine(4, -900, 760, 430, 330, 10),
    targets: [],
    gust: 1,
    landing: true,
  },
];

/** A fresh, mutable copy of a mission's rings and targets for one attempt. */
export function missionCourse(index) {
  const mission = MISSIONS[index];
  return {
    rings: mission.rings.map((ring) => ({ ...ring, passed: false })),
    targets: mission.targets.map((target) => ({ ...target, hits: 0, alive: true })),
  };
}

export { RUNWAY };
