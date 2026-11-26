// The valley the game flies over, generated once from the seed: a patchwork
// of fields on a 400 m grid, a river that wanders down the middle, two roads,
// a village west of the course, tree dots, and the mountain ridge that closes
// the valley to the north. Everything is plain data in world metres (x east,
// y south, so the course runs toward negative y); the renderer projects it.

import { PALETTE } from './config.js';

export const FIELD_SIZE = 400;
export const VALLEY = { minX: -3600, maxX: 3600, minY: -11800, maxY: 1600 };

const FIELD_COLOURS = [PALETTE.fieldA, PALETTE.fieldB, PALETTE.fieldC, PALETTE.fieldD];

/** Small deterministic hash of two integers, in [0, 1): colours the fields. */
function hash2(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The river's centre x at a given y: a slow sine wander down the valley. */
export function riverXAt(y) {
  return Math.sin(y * 0.00042) * 620 + Math.sin(y * 0.0013) * 160 - 500;
}

/**
 * Ground height in metres at a world point. The valley floor is flat; the
 * ridge rises at the far north end and the valley walls climb on both sides,
 * so flying into them is a real crash and not a drawing trick.
 */
export function groundHeightAt(x, y) {
  let height = 0;
  const north = (-y - 10600) / 1400; // 0 at the runway, 1 deep in the ridge
  if (north > 0) height = Math.max(height, north * north * 420);
  const side = (Math.abs(x) - 3000) / 900;
  if (side > 0) height = Math.max(height, side * side * 260);
  return height;
}

export function createTerrain(random) {
  // Tree positions, scattered but kept off the river and the runway strip.
  const trees = [];
  for (let i = 0; i < 420; i += 1) {
    const x = VALLEY.minX + random() * (VALLEY.maxX - VALLEY.minX);
    const y = VALLEY.minY + random() * (VALLEY.maxY - VALLEY.minY);
    if (Math.abs(x - riverXAt(y)) < 130) continue;
    if (Math.abs(x) < 120 && y < -9400) continue;
    trees.push({ x, y, size: 7 + random() * 9 });
  }

  // The village: a grid of houses west of the course, around y = -2600.
  const houses = [];
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      if (hash2(col * 3 + 1, row * 7 + 2) < 0.18) continue; // a gap in the grid
      houses.push({
        x: -1250 + col * 95 + hash2(col, row) * 26,
        y: -3050 + row * 110 + hash2(row, col) * 24,
        width: 34 + hash2(col + 9, row + 4) * 16,
        depth: 26 + hash2(col + 2, row + 11) * 12,
      });
    }
  }

  // Clouds drift far above the course; the renderer wraps them in x.
  const clouds = [];
  for (let i = 0; i < 26; i += 1) {
    clouds.push({
      x: -4200 + random() * 8400,
      y: -12000 + random() * 13600,
      altitude: 620 + random() * 260,
      size: 90 + random() * 150,
    });
  }

  return { trees, houses, clouds };
}

/** Colour of the field cell that contains a world point. */
export function fieldColourAt(x, y) {
  const cellX = Math.floor(x / FIELD_SIZE);
  const cellY = Math.floor(y / FIELD_SIZE);
  if (Math.abs(x - riverXAt(y)) < 95) return PALETTE.river;
  const pick = Math.floor(hash2(cellX, cellY) * FIELD_COLOURS.length);
  return FIELD_COLOURS[pick];
}
