// The flight simulation: one plane over the valley, its physics (throttle, banked
// turns, stall, wind), fuel and hull, the gun, ring and target checks, flak, ground
// collision, and the runway landing judgement. No drawing and no DOM here.

import { FUEL, GUN, HULL, LANDING, PLANE, RING, RUNWAY } from './config.js';
import { MISSIONS } from './missions.js';
import { elevationAt } from './terrain.js';

export const EVENT_RING = 1;
export const EVENT_TARGET = 2;
export const EVENT_CRASH = 4;
export const EVENT_LANDED = 8;
export const EVENT_MISSION = 16;
export const EVENT_BOUNCE = 32;
export const EVENT_SHOT = 64;
export const EVENT_FLAK = 128;

const TAU = Math.PI * 2;
export function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}
export function headingTo(from, to) {
  return Math.atan2(to.x - from.x, -(to.y - from.y));
}

export function createWorld(random) {
  const state = {
    time: 0,
    plane: null,
    missionIndex: 0,
    rings: [],
    targets: [],
    bullets: [],
    particles: [],
    score: 0,
    shotsFired: 0,
    gunCooldown: 0,
    gust: { x: 0, phase: 0 },
    message: '',
    messageTime: 0,
    warning: '',
    over: false,
    won: false,
    endReason: '',
  };

  function loadMission(index, keepScore) {
    const m = MISSIONS[index];
    state.missionIndex = index;
    state.rings = m.rings.map((r) => ({ ...r }));
    state.targets = m.targets.map((t) => ({ ...t }));
    state.bullets = [];
    if (!keepScore) {
      const first = m.rings[0];
      state.plane = {
        x: first ? first.x : 0, y: (first ? first.y : 0) + 1500,
        altitude: PLANE.startAltitude, heading: 0,
        speed: PLANE.startSpeed, throttle: 0.62, bank: 0, pitch: 0,
        fuel: m.fuel, hull: HULL.start, descent: 0,
      };
      state.score = 0;
    } else {
      state.plane.fuel = Math.min(100, state.plane.fuel + 45);
      state.plane.hull = Math.min(100, state.plane.hull + 25);
      state.message = m.name;
      state.messageTime = 3.5;
    }
    state.over = false;
    state.won = false;
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.shotsFired = 0;
    state.particles = [];
    state.message = MISSIONS[0].name;
    state.messageTime = 3.5;
    state.warning = '';
    state.endReason = '';
    loadMission(0, false);
  }

  function nextObjective() {
    const r = state.rings.find((ring) => !ring.passed);
    if (r) return { kind: 'ring', x: r.x, y: r.y, altitude: r.altitude, label: 'Next ring' };
    const t = state.targets.find((target) => !target.hit);
    if (t && state.missionIndex === 1) {
      // Targets can be shot while rings remain, but guide to rings first is wrong once
      // rings are done; targets are also valid objectives during the mission.
    }
    if (t) return { kind: 'target', x: t.x, y: t.y, altitude: 60, label: 'Fuel dump target' };
    if (MISSIONS[state.missionIndex].landing) {
      return { kind: 'runway', x: RUNWAY.x, y: RUNWAY.y + RUNWAY.length / 2, altitude: 15, label: 'Runway — land slow, low, lined up' };
    }
    return null;
  }

  function crash(reason) {
    state.over = true;
    state.won = false;
    state.endReason = reason;
    for (let i = 0; i < 26; i += 1) {
      state.particles.push({
        x: state.plane.x, y: state.plane.y, altitude: Math.max(4, state.plane.altitude),
        vx: (random() - 0.5) * 60, vy: (random() - 0.5) * 60, vz: random() * 26,
        life: 0.9 + random() * 0.8, kind: 'fire',
      });
    }
    return EVENT_CRASH;
  }

  function checkLanding(dt) {
    const p = state.plane;
    const inZone = Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 + LANDING.maxLateralOffset
      && p.y < RUNWAY.y + RUNWAY.length / 2 + 30 && p.y > RUNWAY.y - RUNWAY.length / 2 - 30;
    if (!inZone || p.altitude > LANDING.maxAltitude) return 0;
    const headingError = Math.abs(wrapAngle(p.heading - RUNWAY.heading));
    const lateral = Math.abs(p.x - RUNWAY.x);
    if (p.speed > LANDING.maxSpeed || headingError > LANDING.maxHeadingError || lateral > LANDING.maxLateralOffset) {
      state.message = 'Too fast or off line — bounce! Climb away and come around again.';
      state.messageTime = 3;
      p.altitude = LANDING.maxAltitude + 26;
      p.pitch = 0.18;
      return EVENT_BOUNCE;
    }
    if (p.descent < -LANDING.maxDescent || p.speed < LANDING.minSpeed) {
      return crash(p.descent < -LANDING.maxDescent ? 'You slammed into the runway — too hard a landing.' : 'You stalled onto the runway — too slow on approach.');
    }
    state.over = true;
    state.won = true;
    state.endReason = 'Down safe. The valley mail is delivered.';
    state.score += 500;
    return EVENT_LANDED;
  }

  // control: {bankInput -1..1, pitchInput -1..1, throttleDelta, fire}
  function step(dt, control) {
    if (state.over) return 0;
    let events = 0;
    const p = state.plane;
    const mission = MISSIONS[state.missionIndex];
    state.time += dt;
    if (state.messageTime > 0) state.messageTime -= dt;

    // Controls: bank and pitch ease toward the stick, so the plane feels weighted.
    p.bank += Math.max(-PLANE.bankRate * dt, Math.min(PLANE.bankRate * dt, control.bankInput * PLANE.maxBank - p.bank));
    p.pitch += Math.max(-PLANE.pitchRate * dt, Math.min(PLANE.pitchRate * dt, control.pitchInput * PLANE.maxPitch - p.pitch));
    p.throttle = Math.max(0, Math.min(1, p.throttle + control.throttleDelta * dt * 0.55));

    // Storm gusts: a slow sine shove plus seeded jitter, only as strong as the mission says.
    state.gust.phase += dt * 0.7;
    const gustX = mission.wind * (Math.sin(state.gust.phase) * 7 + Math.sin(state.gust.phase * 2.7) * 3);
    p.x += gustX * dt * mission.wind;

    // Speed from throttle, drag, and trading height for speed in a dive.
    const accel = p.throttle * PLANE.throttleAccel - PLANE.drag * p.speed * p.speed - Math.sin(p.pitch) * 9.5;
    p.speed = Math.max(PLANE.minSpeed, Math.min(PLANE.maxSpeed + 18, p.speed + accel * dt));

    // Banked turn: tighter at moderate speed, wallowing when very fast or near stall.
    const turnAuthority = Math.max(0.25, Math.min(1.15, 46 / Math.max(p.speed, 18)));
    p.heading = wrapAngle(p.heading + Math.sin(p.bank) * 1.05 * turnAuthority * dt);

    // Climb from pitch and speed; a stall drops the nose and the plane with it.
    const stalled = p.speed < PLANE.stallSpeed && p.altitude > elevationAt(p.x, p.y) + 12;
    let climb = Math.sin(p.pitch) * p.speed * 0.62 - PLANE.idleSink;
    if (stalled) climb -= (PLANE.stallSpeed - p.speed) * 0.55;
    p.descent = climb;
    p.altitude += climb * dt;

    const fx = Math.sin(p.heading);
    const fy = -Math.cos(p.heading);
    p.x += fx * p.speed * dt;
    p.y += fy * p.speed * dt;

    // Fuel and the decisions it forces.
    p.fuel -= (FUEL.burnBase + FUEL.burnThrottle * p.throttle) * dt;
    if (p.fuel <= 0) {
      p.fuel = 0;
      p.throttle = 0;
      if (p.altitude <= elevationAt(p.x, p.y) + PLANE.groundClearance + 2) return crash('Out of fuel — you came down in the fields.');
    }

    state.warning = stalled ? 'STALL — nose down, add throttle'
      : p.fuel < FUEL.lowWarning ? 'LOW FUEL'
        : p.hull < 35 ? 'HULL CRITICAL' : '';

    // The gun: short-lived tracers flying the plane's line.
    state.gunCooldown -= dt;
    if (control.fire && state.gunCooldown <= 0 && p.fuel > 0) {
      state.gunCooldown = GUN.cooldown;
      state.shotsFired += 1;
      events |= EVENT_SHOT;
      state.bullets.push({
        x: p.x + fx * 20, y: p.y + fy * 20, altitude: p.altitude - 2,
        vx: fx * 420, vy: fy * 420, vz: climb * 2.4 - 14, life: GUN.range / 420,
      });
    }
    for (const b of state.bullets) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.altitude += b.vz * dt; b.life -= dt;
      for (const t of state.targets) {
        if (t.hit) continue;
        const d = Math.hypot(b.x - t.x, b.y - t.y);
        if (d < GUN.targetRadius && b.altitude < 70) {
          t.hit = true;
          state.score += GUN.points;
          events |= EVENT_TARGET;
          state.message = 'Fuel dump destroyed +150';
          state.messageTime = 2;
          for (let i = 0; i < 14; i += 1) state.particles.push({ x: t.x, y: t.y, altitude: 10, vx: (random() - 0.5) * 44, vy: (random() - 0.5) * 44, vz: random() * 22, life: 0.8 + random() * 0.6, kind: 'fire' });
        }
      }
      if (b.altitude <= elevationAt(b.x, b.y)) b.life = 0;
    }
    state.bullets = state.bullets.filter((b) => b.life > 0);

    // Flak around live targets on mission 2.
    if (state.missionIndex === 1 && p.altitude < 200) {
      for (const t of state.targets) {
        if (!t.hit && Math.hypot(p.x - t.x, p.y - t.y) < 430) {
          p.hull -= 26 * dt;
          events |= EVENT_FLAK;
          if (random() < 0.3) state.particles.push({ x: p.x + (random() - 0.5) * 90, y: p.y + (random() - 0.5) * 90, altitude: p.altitude + (random() - 0.5) * 30, vx: 0, vy: 0, vz: 4, life: 0.4, kind: 'flak' });
          if (p.hull <= 0) return crash('Flak tore the plane apart over the canyon.');
        }
      }
    }

    // Rings: passing near the centre in the plane of the ring counts.
    for (const r of state.rings) {
      if (r.passed) continue;
      const d = Math.hypot(p.x - r.x, p.y - r.y);
      if (d < 110 && Math.abs(p.altitude - r.altitude) < 78) {
        r.passed = true;
        state.score += RING.points;
        p.fuel = Math.min(100, p.fuel + FUEL.ringBonus);
        events |= EVENT_RING;
        state.message = `Ring clear +${RING.points} · fuel +${FUEL.ringBonus}`;
        state.messageTime = 2;
        for (let i = 0; i < 10; i += 1) state.particles.push({ x: r.x, y: r.y, altitude: r.altitude, vx: (random() - 0.5) * 30, vy: (random() - 0.5) * 30, vz: (random() - 0.5) * 16, life: 0.6, kind: 'spark' });
      }
    }
    for (const pt of state.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.altitude += pt.vz * dt; pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);

    // Mission complete?
    const ringsDone = state.rings.every((r) => r.passed);
    const targetsDone = state.targets.every((t) => t.hit);
    if (ringsDone && targetsDone && !mission.landing) {
      if (state.missionIndex + 1 < MISSIONS.length) {
        loadMission(state.missionIndex + 1, true);
        events |= EVENT_MISSION;
        return events;
      }
    }

    // Ground and landing.
    const ground = elevationAt(p.x, p.y);
    if (p.altitude <= ground + PLANE.groundClearance) {
      if (mission.landing && ringsDone) {
        const landingEvents = checkLanding(dt);
        if (landingEvents) return events | landingEvents;
      }
      return crash(ground > 40 ? 'You flew into the high ground.' : 'You hit the ground — the valley floor is unforgiving.');
    }
    if (p.altitude > 900) p.altitude = 900;
    return events;
  }

  reset();
  return { state, step, reset, nextObjective };
}
