// The screenshot scenes behind ?shot=start|play|end. Each one flies the real
// simulation forward from a fresh world, steered by a simple autopilot that
// aims at the next ring (bank toward it, pitch toward its altitude, cruise
// throttle), so every frame is what a short flight really looks like and the
// same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';

/** Controls that steer the plane toward a point, the autopilot's whole trick. */
function steerToward(state, tx, ty, talt, throttle) {
  const plane = state.plane;
  const fx = Math.sin(plane.heading);
  const fy = -Math.cos(plane.heading);
  const dx = tx - plane.x;
  const dy = ty - plane.y;
  const ahead = dx * fx + dy * fy;
  const lateral = dx * -fy + dy * fx; // rightward distance to the target
  const bank = Math.max(-1, Math.min(1, lateral / Math.max(60, ahead) * 1.6));
  const pitch = Math.max(-1, Math.min(1, (talt - plane.altitude) / 90));
  return {
    bank,
    pitch,
    throttleUp: plane.throttle < throttle,
    throttleDown: plane.throttle > throttle + 0.04,
    fire: false,
  };
}

const IDLE = { bank: 0, pitch: 0, throttleUp: false, throttleDown: false, fire: false };

function flySeconds(world, seconds, controlsFor) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, controlsFor(world.state), false);
    if (world.state.crashed || world.state.finished) break;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // 26 seconds of autopilot flight: a ring or two down, the valley unrolling.
    flySeconds(world, 26, (state) => {
      const ring = world.nextRing();
      if (ring === null) return IDLE;
      return steerToward(state, ring.x, ring.y, ring.altitude, 0.62);
    });
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // A careless run: aim at the first ring, then push the nose down and hold
    // it — the ground arrives, and the crash screen is a real one.
    flySeconds(world, 8, (state) => {
      const ring = world.nextRing();
      if (ring === null) return IDLE;
      return steerToward(state, ring.x, ring.y, ring.altitude, 0.62);
    });
    flySeconds(world, 30, () => ({ bank: 0.2, pitch: -1, throttleUp: true, throttleDown: false, fire: false }));
    const state = world.state;
    return { screen: state.finished ? SCREEN_WON : SCREEN_OVER, best: state.score };
  }
  // start: a few seconds of gentle flight behind the title panel.
  flySeconds(world, 5, (state) => {
    const ring = world.nextRing();
    if (ring === null) return IDLE;
    return steerToward(state, ring.x, ring.y, ring.altitude, 0.55);
  });
  return { screen: SCREEN_TITLE, best: 0 };
}
