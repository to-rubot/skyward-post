// The flight simulation and the rules of the three sorties, with no drawing
// and no browser in it. The plane is a point in world metres with a heading,
// an altitude, a speed, a throttle, a bank and a pitch; step() advances one
// fixed step under the pilot's controls and returns what happened as event
// flags, so the caller can play sounds and change screens without the world
// knowing about either.

import { FUEL, GUNS, HULL, PLANE, RING, RUNWAY } from './config.js';
import { MISSIONS, missionCourse } from './missions.js';
import { groundHeightAt } from './terrain.js';

export const EVENT_RING = 1;
export const EVENT_SHOOT = 2;
export const EVENT_TARGET_DOWN = 4;
export const EVENT_FLAK = 8;
export const EVENT_WARN = 16;
export const EVENT_CRASH = 32;
export const EVENT_LANDED = 64;
export const EVENT_BOUNCE = 128;
export const EVENT_MISSION = 256;

const TAU = Math.PI * 2;

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(angle) {
  let wrapped = angle % TAU;
  if (wrapped > Math.PI) wrapped -= TAU;
  if (wrapped < -Math.PI) wrapped += TAU;
  return wrapped;
}

/** Heading in degrees clockwise from north, 0..359, for the HUD and compass. */
export function headingDegrees(heading) {
  const degrees = Math.round((heading * 180) / Math.PI);
  return ((degrees % 360) + 360) % 360;
}

export function createWorld(random) {
  const plane = {
    x: 0, y: 0, heading: 0, altitude: PLANE.startAltitude,
    speed: PLANE.startSpeed, throttle: 0.55, bank: 0, pitch: 0,
    sink: 0, stalled: false,
  };
  const state = {
    plane,
    missionIndex: 0,
    rings: [],
    targets: [],
    ringsPassed: 0,
    targetsDown: 0,
    score: 0,
    fuel: FUEL.start,
    hull: HULL.start,
    elapsed: 0,
    gunCooldown: 0,
    flakTimer: 0,
    warnTimer: 0,
    gustPhase: random() * TAU,
    banner: '',
    bannerTimer: 0,
    message: '',
    crashed: false,
    crashReason: '',
    landed: false,
    finished: false,
  };

  function startMission(index) {
    const course = missionCourse(index);
    state.missionIndex = index;
    state.rings = course.rings;
    state.targets = course.targets;
    state.ringsPassed = 0;
    state.targetsDown = 0;
    plane.x = 0;
    plane.y = 0;
    plane.heading = 0;
    plane.altitude = PLANE.startAltitude;
    plane.speed = PLANE.startSpeed;
    plane.throttle = 0.55;
    plane.bank = 0;
    plane.pitch = 0;
    plane.stalled = false;
    state.fuel = FUEL.start;
    if (index > 0) state.hull = Math.min(HULL.start, state.hull + HULL.repairPerMission);
    state.banner = MISSIONS[index].name;
    state.bannerTimer = 3.2;
    state.message = MISSIONS[index].brief;
  }

  function reset() {
    state.score = 0;
    state.hull = HULL.start;
    state.elapsed = 0;
    state.crashed = false;
    state.crashReason = '';
    state.landed = false;
    state.finished = false;
    startMission(0);
  }

  function crash(reason) {
    state.crashed = true;
    state.crashReason = reason;
    return EVENT_CRASH;
  }

  function nextRing() {
    for (const ring of state.rings) if (!ring.passed) return ring;
    return null;
  }

  function objectivesDone() {
    if (nextRing() !== null) return false;
    for (const target of state.targets) if (target.alive) return false;
    return true;
  }

  function stepFlight(dt, controls) {
    let events = 0;
    state.elapsed += dt;

    // Throttle: the lever moves while the keys are held, and stays where it
    // was left — flying fast everywhere is how you run the tank dry.
    if (controls.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.55);
    if (controls.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.55);

    // Bank follows the stick; the turn rate grows with bank and speed, and a
    // steep bank bleeds speed, which is the discipline the rings ask for.
    const wantedBank = controls.bank * PLANE.maxBank;
    plane.bank += Math.max(-PLANE.bankRate * dt, Math.min(PLANE.bankRate * dt, wantedBank - plane.bank));
    plane.heading = wrapAngle(plane.heading + Math.sin(plane.bank) * plane.speed * PLANE.turnFactor * dt);

    // Pitch follows its stick too. Climbing trades speed away, diving gains
    // it back; the throttle sets the speed the plane settles toward.
    const wantedPitch = plane.stalled ? -0.55 : controls.pitch;
    plane.pitch += Math.max(-3 * dt, Math.min(3 * dt, wantedPitch - plane.pitch));
    const targetSpeed = PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
    plane.speed += (targetSpeed - plane.speed) * Math.min(1, PLANE.throttleAccel * dt * 0.22);
    plane.speed -= plane.pitch * 9.5 * dt;
    plane.speed -= Math.abs(Math.sin(plane.bank)) * 7 * dt;
    plane.speed = Math.max(14, Math.min(PLANE.maxSpeed + 12, plane.speed));

    // Stall: too slow and the nose drops by itself until speed recovers.
    const wasStalled = plane.stalled;
    plane.stalled = plane.speed < PLANE.stallSpeed;
    if (plane.stalled && !wasStalled) events |= EVENT_WARN;

    // Storm gusts on the last sortie push the nose and the altitude around.
    let gustSink = 0;
    if (MISSIONS[state.missionIndex].gust > 0) {
      state.gustPhase += dt * 0.7;
      gustSink = Math.sin(state.gustPhase * 2.3) * 2.6;
      plane.heading = wrapAngle(plane.heading + Math.sin(state.gustPhase * 1.7) * 0.05 * dt);
    }

    plane.sink = plane.pitch * PLANE.climbRate * Math.min(1, plane.speed / PLANE.cruiseSpeed) - PLANE.baseSink + gustSink;
    if (state.fuel <= 0) {
      plane.sink -= 3.5; // a dead engine glides, and glides descend
      plane.speed = Math.max(14, plane.speed - 6 * dt);
    }
    plane.altitude += plane.sink * dt;

    const forwardX = Math.sin(plane.heading);
    const forwardY = -Math.cos(plane.heading);
    plane.x += forwardX * plane.speed * dt;
    plane.y += forwardY * plane.speed * dt;

    // Fuel and timers.
    if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - (FUEL.burnBase + plane.throttle * FUEL.burnThrottle) * dt);
    if (state.gunCooldown > 0) state.gunCooldown -= dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.warnTimer > 0) state.warnTimer -= dt;
    if ((plane.stalled || state.fuel <= FUEL.lowWarning) && state.warnTimer <= 0) {
      events |= EVENT_WARN;
      state.warnTimer = 1.4;
    }
    return events;
  }

  function stepRingsAndTargets(dt, controls) {
    let events = 0;

    const ring = nextRing();
    if (ring !== null) {
      const dx = ring.x - plane.x;
      const dy = ring.y - plane.y;
      const dz = ring.altitude - plane.altitude;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) < RING.radius + plane.speed * dt) {
        ring.passed = true;
        state.ringsPassed += 1;
        state.score += RING.score;
        state.fuel = Math.min(FUEL.start, state.fuel + FUEL.ringBonus);
        events |= EVENT_RING;
      }
    }

    // Guns: a burst every cooldown while firing; a target inside the cone
    // ahead and below the guns takes a hit.
    if (controls.fire && state.gunCooldown <= 0) {
      state.gunCooldown = GUNS.cooldown;
      events |= EVENT_SHOOT;
      const forwardX = Math.sin(plane.heading);
      const forwardY = -Math.cos(plane.heading);
      for (const target of state.targets) {
        if (!target.alive) continue;
        const dx = target.x - plane.x;
        const dy = target.y - plane.y;
        const ahead = dx * forwardX + dy * forwardY;
        const lateral = Math.abs(dx * forwardY - dy * forwardX);
        if (ahead > 20 && ahead < GUNS.range && lateral < GUNS.cone && plane.altitude < 320) {
          target.hits += 1;
          if (target.hits >= GUNS.hitsToKill) {
            target.alive = false;
            state.targetsDown += 1;
            state.score += RING.targetScore;
            events |= EVENT_TARGET_DOWN;
          }
        }
      }
    }

    // Flak: live dumps shoot back at a low attacker, in bursts.
    if (state.flakTimer > 0) state.flakTimer -= dt;
    if (plane.altitude < 200 && state.flakTimer <= 0) {
      for (const target of state.targets) {
        if (!target.alive) continue;
        const dx = target.x - plane.x;
        const dy = target.y - plane.y;
        if (dx * dx + dy * dy < 420 * 420) {
          state.flakTimer = 1.1;
          state.hull -= HULL.flakDamage;
          events |= EVENT_FLAK;
          if (state.hull <= 0) {
            state.hull = 0;
            events |= crash('Shot down by flak over the dumps.');
          }
          break;
        }
      }
    }
    return events;
  }

  function stepGround() {
    const ground = groundHeightAt(plane.x, plane.y);
    if (plane.altitude > ground + 1.5) return 0;

    // Touchdown: on the last sortie the runway is a landing, anywhere else
    // (or any hard arrival) is a crash the screen can name.
    if (MISSIONS[state.missionIndex].landing) {
      const along = RUNWAY.y + RUNWAY.length / 2 - plane.y; // distance past the threshold
      const onRunway = Math.abs(plane.x - RUNWAY.x) < RUNWAY.width / 2 && along > 0 && along < RUNWAY.length;
      if (onRunway) {
        const linedUp = Math.abs(wrapAngle(plane.heading)) < 0.22;
        if (plane.speed <= RUNWAY.maxLandingSpeed && plane.sink >= -RUNWAY.maxSink && linedUp) {
          state.landed = true;
          state.finished = true;
          state.score += RUNWAY.score;
          return EVENT_LANDED;
        }
        if (plane.sink < -11 || plane.stalled) return crash('Came down too hard on the runway.');
        state.hull -= HULL.bounceDamage;
        state.message = 'Too fast or off line — bounced off. Go around and come back slower.';
        plane.altitude = ground + 26;
        plane.pitch = 0.35;
        if (state.hull <= 0) {
          state.hull = 0;
          return crash('The bounce broke the aeroplane.');
        }
        return EVENT_BOUNCE;
      }
    }
    if (ground > 40) return crash('Flew into the high ground.');
    return crash(plane.stalled ? 'Stalled and went in.' : 'Flew into the ground.');
  }

  /** One fixed step. `controls` comes from input.controls(); returns EVENT_* flags. */
  function step(dt, controls, harmless) {
    if (state.crashed || state.finished) return 0;
    let events = stepFlight(dt, controls);
    if (!harmless) {
      events |= stepRingsAndTargets(dt, controls);
      events |= stepGround();
      if (!state.crashed && !state.finished && objectivesDone() && !MISSIONS[state.missionIndex].landing) {
        if (state.missionIndex + 1 < MISSIONS.length) {
          startMission(state.missionIndex + 1);
          events |= EVENT_MISSION;
        }
      }
      // On the landing sortie, finishing the rings arms the landing: the
      // world ends only on the runway (or in the ground), as stepGround says.
    }
    return events;
  }

  reset();
  return { state, reset, step, nextRing };
}
