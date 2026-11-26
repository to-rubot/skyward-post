// The valley the game flies over: a deterministic patchwork of fields cut by one river
// and two roads, a village, tree clumps, and high ground to the west and far north.
// Everything is a pure function of world coordinates (a seeded hash per ground cell),
// so the terrain is identical on every visit and in every screenshot.

import { PALETTE, RUNWAY, WORLD } from './config.js';

/** Small integer hash -> 0..1, stable for any cell coordinate pair. */
export function hash2(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const FIELD_COLOURS = [PALETTE.fieldA, PALETTE.fieldB, PALETTE.fieldC, PALETTE.fieldD, PALETTE.fieldE, PALETTE.meadow];
export const CELL = 200; // metres per ground cell

/** The river's centreline x at a given world y: a slow sine meander running north. */
export function riverXAt(y) {
  return -620 + Math.sin(y * 0.00045) * 320 + Math.sin(y * 0.0016) * 90;
}
export const RIVER_HALF_WIDTH = 85;

/** The east-west road's y and the north-south road's x (the village sits at their crossing). */
export const ROAD_EW_Y = -2600;
export const ROAD_NS_X = 780;
export const VILLAGE = { x: 880, y: -2750 };

/** Ground colour of one cell, honouring river, roads and the runway strip. */
export function cellColour(cx, cz) {
  const wx = cx * CELL + CELL / 2;
  const wy = cz * CELL + CELL / 2;
  if (Math.abs(wx - riverXAt(wy)) < RIVER_HALF_WIDTH + 30) return PALETTE.river;
  if (Math.abs(wy - ROAD_EW_Y) < 42 || Math.abs(wx - ROAD_NS_X) < 42) return PALETTE.road;
  if (Math.abs(wx - RUNWAY.x) < RUNWAY.width / 2 + 26 && wy < RUNWAY.y + RUNWAY.length / 2 + 60 && wy > RUNWAY.y - RUNWAY.length / 2 - 60) return PALETTE.meadow;
  return FIELD_COLOURS[Math.floor(hash2(cx, cz) * FIELD_COLOURS.length)];
}

/** Ground elevation in metres: flat valley, rising into mountains west and far north. */
export function elevationAt(x, y) {
  let e = 0;
  if (x < WORLD.mountainX) e = Math.max(e, Math.min(1, (WORLD.mountainX - x) / 1500) * WORLD.mountainElevation * (0.7 + 0.3 * Math.sin(x * 0.001 + y * 0.0007)));
  if (y < WORLD.mountainNorthY) e = Math.max(e, Math.min(1, (WORLD.mountainNorthY - y) / 1600) * (WORLD.mountainElevation + 60));
  e += Math.max(0, Math.sin(x * 0.0006) * Math.cos(y * 0.0005)) * 14;
  // The valley floor near the runway and village stays flat for landings.
  if (Math.abs(x - RUNWAY.x) < 500 && Math.abs(y - RUNWAY.y) < 1100) return 0;
  return Math.max(0, e);
}

/** Village houses: fixed little boxes around the crossroads, generated once. */
export function villageHouses() {
  const houses = [];
  for (let i = 0; i < 26; i += 1) {
    const a = hash2(i, 71);
    const b = hash2(i, 97);
    houses.push({
      x: VILLAGE.x + (a - 0.5) * 520 + (i % 3) * 40,
      y: VILLAGE.y + (b - 0.5) * 420,
      w: 34 + a * 30,
      h: 16 + b * 14,
    });
  }
  return houses;
}

/** Tree clump positions in a ground cell (0, 1 or 2 trees), deterministic per cell. */
export function cellTrees(cx, cz) {
  const wx = cx * CELL;
  const wy = cz * CELL;
  if (Math.abs(wx - riverXAt(wy)) < RIVER_HALF_WIDTH + 60) return [];
  const n = hash2(cx + 5000, cz - 3000);
  if (n < 0.55) return [];
  const trees = [{ x: wx + 40 + hash2(cx, cz + 9) * 120, y: wy + 40 + hash2(cx + 3, cz) * 120, s: 13 + n * 9 }];
  if (n > 0.82) trees.push({ x: wx + 90 + hash2(cx + 8, cz + 4) * 80, y: wy + 100 + hash2(cx + 1, cz + 6) * 70, s: 11 + n * 7 });
  return trees;
}
