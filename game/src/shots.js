// The screenshot scenes behind ?shot=start|play|end. Each plays the real simulation
// forward from a fresh world, steered by an autopilot that banks toward the next
// objective and manages pitch and throttle, so the frame is what a real flight looks
// like and the same seed always gives the same frame. The end scene's pilot dives at
// the ground, as a careless pilot does, and the crash screen is the real one.

import { STEP } from './config.js';
import { EVENT_CRASH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { headingTo, wrapAngle } from './world.js';

export function autopilotControl(state, objective) {
  const plane = state.plane;
  if (!objective) return { bankInput: 0, pitchInput: 0.05, throttleDelta: 0, fire: false };
  const wanted = headingTo(plane, objective);
  const diff = wrapAngle(wanted - plane.heading);
  const bankInput = Math.max(-1, Math.min(1, diff * 1.6));
  const altError = (objective.altitude ?? 260) - plane.altitude;
  const pitchInput = Math.max(-1, Math.min(1, altError * 0.006));
  const dist = Math.hypot(objective.x - plane.x, objective.y - plane.y);
  let throttleDelta = 0;
  if (objective.kind === 'runway') {
    if (plane.speed > 38) throttleDelta = -1;
    else if (plane.speed < 30) throttleDelta = 0.4;
  } else if (plane.speed < 48) throttleDelta = 0.7;
  else if (plane.speed > 68) throttleDelta = -0.5;
  const fire = objective.kind === 'target' && dist < 620 && Math.abs(diff) < 0.1;
  return { bankInput, pitchInput, throttleDelta, fire };
}

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title: a few seconds of level flight toward the first ring.
    for (let i = 0; i < 4 / STEP; i += 1) {
      world.step(STEP, autopilotControl(world.state, world.nextObjective()));
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < 30 / STEP; i += 1) {
      world.step(STEP, autopilotControl(world.state, world.nextObjective()));
      if (world.state.over) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // End: fly briefly, then dive into the valley floor.
  for (let i = 0; i < 3 / STEP; i += 1) {
    world.step(STEP, autopilotControl(world.state, world.nextObjective()));
  }
  for (let i = 0; i < 40 / STEP; i += 1) {
    const events = world.step(STEP, { bankInput: 0, pitchInput: -1, throttleDelta: 1, fire: false });
    if (events & EVENT_CRASH) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
