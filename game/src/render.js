// The renderer: a pseudo-3D chase view. World points are projected by their forward,
// lateral and vertical offset from a camera trailing the plane; the ground is drawn
// far-to-near as coloured cells (patchwork fields, river, roads), then the village,
// trees, runway, rings and targets, then the aircraft itself, the HUD and the lit
// cockpit gauges along the bottom.

import { FONT, PALETTE, RING, RUNWAY, VIEW } from './config.js';
import { CELL, cellColour, cellTrees, elevationAt, villageHouses } from './terrain.js';
import { MISSIONS } from './missions.js';
import { wrapAngle } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

const FOCAL = 620;
const HOUSES = villageHouses();

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function makeProjector(plane) {
    const fx = Math.sin(plane.heading);
    const fy = -Math.cos(plane.heading);
    const rx = Math.cos(plane.heading);
    const ry = Math.sin(plane.heading);
    const camX = plane.x - fx * 95;
    const camY = plane.y - fy * 95;
    const camAlt = plane.altitude + 27;
    const horizon = 292 + plane.pitch * 150;
    const roll = plane.bank * 0.38;
    const cosR = Math.cos(roll);
    const sinR = Math.sin(roll);
    return function project(x, y, altitude) {
      const dx = x - camX;
      const dy = y - camY;
      const fwd = dx * fx + dy * fy;
      if (fwd < 8) return null;
      const lat = dx * rx + dy * ry;
      let sx = VIEW.width / 2 + (lat / fwd) * FOCAL;
      let sy = horizon - ((altitude - camAlt) / fwd) * FOCAL;
      const ox = sx - VIEW.width / 2;
      const oy = sy - horizon;
      sx = VIEW.width / 2 + ox * cosR - oy * sinR;
      sy = horizon + ox * sinR + oy * cosR;
      return { x: sx, y: sy, scale: FOCAL / fwd, depth: fwd };
    };
  }

  function drawSky(plane) {
    const grad = ctx.createLinearGradient(0, 0, 0, 430);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.62, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyHorizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Sun and drifting clouds, placed by heading so turning moves them.
    const sunX = 640 + Math.sin(-plane.heading + 0.7) * 520;
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(sunX, 86, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.cloud;
    for (let i = 0; i < 7; i += 1) {
      const cx = ((i * 263 + Math.sin(plane.heading + i) * 160 + 1280) % 1400) - 60;
      const cy = 52 + (i % 3) * 44;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52, 15, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30, cy + 4, 36, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant mountain ridge on the horizon.
    ctx.fillStyle = PALETTE.mountain;
    ctx.beginPath();
    ctx.moveTo(0, 300);
    for (let x = 0; x <= VIEW.width; x += 64) {
      const peak = 236 + Math.sin(x * 0.011 + plane.heading * 2.2) * 26 + Math.sin(x * 0.004 - plane.heading) * 18;
      ctx.lineTo(x, peak);
    }
    ctx.lineTo(VIEW.width, 302); ctx.lineTo(0, 302); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.mountainSnow;
    for (let x = 32; x < VIEW.width; x += 128) {
      const peak = 240 + Math.sin(x * 0.011 + plane.heading * 2.2) * 26;
      ctx.beginPath(); ctx.moveTo(x - 13, peak + 13); ctx.lineTo(x, peak); ctx.lineTo(x + 13, peak + 13); ctx.closePath(); ctx.fill();
    }
  }

  function drawGround(plane, project) {
    const quads = [];
    const cellX = Math.floor(plane.x / CELL);
    const cellZ = Math.floor(plane.y / CELL);
    const range = 13;
    for (let cz = cellZ - range; cz <= cellZ + range; cz += 1) {
      for (let cx = cellX - range; cx <= cellX + range; cx += 1) {
        const x0 = cx * CELL;
        const y0 = cz * CELL;
        const corners = [
          project(x0, y0, elevationAt(x0, y0)),
          project(x0 + CELL, y0, elevationAt(x0 + CELL, y0)),
          project(x0 + CELL, y0 + CELL, elevationAt(x0 + CELL, y0 + CELL)),
          project(x0, y0 + CELL, elevationAt(x0, y0 + CELL)),
        ];
        if (corners.some((c) => c === null)) continue;
        const depth = Math.max(...corners.map((c) => c.depth));
        if (corners.every((c) => c.x < -220 || c.x > 1500 || c.y < -160 || c.y > 900)) continue;
        quads.push({ corners, depth, colour: cellColour(cx, cz), cx, cz });
      }
    }
    quads.sort((a, b) => b.depth - a.depth);
    for (const q of quads) {
      ctx.fillStyle = q.colour;
      ctx.beginPath();
      ctx.moveTo(q.corners[0].x, q.corners[0].y);
      for (let i = 1; i < 4; i += 1) ctx.lineTo(q.corners[i].x, q.corners[i].y);
      ctx.closePath(); ctx.fill();
    }
    // Trees, after the fields they stand on.
    for (const q of quads) {
      for (const tree of cellTrees(q.cx, q.cz)) {
        const p = project(tree.x, tree.y, elevationAt(tree.x, tree.y));
        if (!p || p.depth > 1900) continue;
        const s = tree.s * p.scale;
        if (s < 1.5) continue;
        ctx.fillStyle = '#5d4630';
        ctx.fillRect(p.x - s * 0.08, p.y - s * 0.5, s * 0.16, s * 0.5);
        ctx.fillStyle = PALETTE.tree;
        ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.72, s * 0.52, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawRunway(project) {
    const hw = RUNWAY.width / 2;
    const hl = RUNWAY.length / 2;
    const corners = [
      project(RUNWAY.x - hw, RUNWAY.y - hl, 0), project(RUNWAY.x + hw, RUNWAY.y - hl, 0),
      project(RUNWAY.x + hw, RUNWAY.y + hl, 0), project(RUNWAY.x - hw, RUNWAY.y + hl, 0),
    ];
    if (corners.some((c) => c === null)) return;
    ctx.fillStyle = PALETTE.runway;
    ctx.beginPath(); ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.runwayMark;
    ctx.lineWidth = Math.max(1, corners[0].scale * 3);
    ctx.setLineDash([18 * corners[0].scale, 14 * corners[0].scale]);
    const a = project(RUNWAY.x, RUNWAY.y - hl + 30, 0);
    const b = project(RUNWAY.x, RUNWAY.y + hl - 30, 0);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.setLineDash([]);
    // Threshold bars.
    const t = project(RUNWAY.x, RUNWAY.y + hl - 14, 0);
    if (t) {
      ctx.fillStyle = PALETTE.runwayMark;
      const w = RUNWAY.width * t.scale;
      ctx.fillRect(t.x - w / 2, t.y - 2, w, Math.max(2, 4 * t.scale));
    }
  }

  function drawVillage(project) {
    const sorted = [...HOUSES].sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y));
    for (const h of sorted) {
      const p = project(h.x, h.y, 0);
      if (!p || p.depth > 2400) continue;
      const w = h.w * p.scale;
      const ht = h.h * p.scale;
      if (w < 2) continue;
      ctx.fillStyle = PALETTE.villageWall;
      ctx.fillRect(p.x - w / 2, p.y - ht, w, ht);
      ctx.fillStyle = PALETTE.villageRoof;
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - ht); ctx.lineTo(p.x, p.y - ht * 1.55); ctx.lineTo(p.x + w * 0.62, p.y - ht);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawRingsAndTargets(state, project) {
    let nextFound = false;
    for (const r of state.rings) {
      const p = project(r.x, r.y, r.altitude);
      if (!p || p.depth > 2600) continue;
      const rad = RING.radius * p.scale;
      if (rad < 3) continue;
      const isNext = !r.passed && !nextFound;
      if (!r.passed) nextFound = true;
      ctx.strokeStyle = r.passed ? 'rgba(126,226,160,0.35)' : isNext ? PALETTE.ringNext : PALETTE.ring;
      ctx.lineWidth = Math.max(2, rad * 0.09);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rad, rad * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(1, rad * 0.03);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rad * 0.86, rad * 0.79, 0, 0, Math.PI * 2); ctx.stroke();
    }
    for (const t of state.targets) {
      const p = project(t.x, t.y, 0);
      if (!p || p.depth > 2400) continue;
      const s = 30 * p.scale;
      if (s < 2) continue;
      ctx.fillStyle = t.hit ? '#3a3a3a' : PALETTE.target;
      ctx.fillRect(p.x - s, p.y - s * 0.8, s * 2, s * 0.8);
      ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.8, s * 0.62, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffd9d2';
      ctx.font = `700 ${Math.max(9, s * 0.55)}px ${FONT}`;
      ctx.textAlign = 'center';
      if (!t.hit) ctx.fillText('FUEL', p.x, p.y - s * 1.15);
    }
  }

  function drawEffects(state, project) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2;
    for (const b of state.bullets) {
      const p = project(b.x, b.y, b.altitude);
      if (!p) continue;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + 7); ctx.stroke();
    }
    for (const pt of state.particles) {
      const p = project(pt.x, pt.y, pt.altitude);
      if (!p) continue;
      ctx.fillStyle = pt.kind === 'flak' ? 'rgba(60,60,60,0.8)' : pt.kind === 'spark' ? '#ffe9a8' : '#ff7a3c';
      const s = Math.min(20, Math.max(1.5, 7 * p.scale * pt.life));
      ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawPlane(state) {
    const plane = state.plane;
    const cx = VIEW.width / 2;
    const cy = 408 + plane.pitch * 90;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-plane.bank * 0.55);
    // Shadow of speed: blurred propeller arc.
    ctx.strokeStyle = 'rgba(230,238,244,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -64, 10, 30, 0, 0, Math.PI * 2); ctx.stroke();
    // Main wing.
    ctx.fillStyle = '#d8542e';
    ctx.beginPath();
    ctx.moveTo(-118, 6); ctx.lineTo(-16, -8); ctx.lineTo(16, -8); ctx.lineTo(118, 6); ctx.lineTo(104, 20); ctx.lineTo(-104, 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b23f1f';
    ctx.fillRect(-118, 14, 236, 5);
    // Fuselage, tail first (this is the view from behind).
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath(); ctx.ellipse(0, -6, 21, 58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9401f';
    ctx.beginPath(); ctx.ellipse(0, 34, 15, 24, 0, 0, Math.PI * 2); ctx.fill();
    // Tailplane and fin.
    ctx.fillStyle = '#d8542e';
    ctx.fillRect(-42, 40, 84, 10);
    ctx.beginPath(); ctx.moveTo(-4, 44); ctx.lineTo(0, 16); ctx.lineTo(4, 44); ctx.closePath(); ctx.fill();
    // Canopy.
    ctx.fillStyle = '#274b63';
    ctx.beginPath(); ctx.ellipse(0, -26, 11, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,225,245,0.75)';
    ctx.beginPath(); ctx.ellipse(-3, -32, 4.5, 9, -0.3, 0, Math.PI * 2); ctx.fill();
    // Wing roundels and nav lights.
    ctx.fillStyle = '#f4f1e6';
    ctx.beginPath(); ctx.arc(-78, 11, 8, 0, Math.PI * 2); ctx.arc(78, 11, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4040'; ctx.beginPath(); ctx.arc(-118, 12, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#39e75f'; ctx.beginPath(); ctx.arc(118, 12, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Crosshair.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, 330, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 22, 330); ctx.lineTo(cx - 6, 330); ctx.moveTo(cx + 6, 330); ctx.lineTo(cx + 22, 330);
    ctx.moveTo(cx, 308); ctx.lineTo(cx, 322); ctx.moveTo(cx, 338); ctx.lineTo(cx, 352);
    ctx.stroke();
  }

  function gauge(x, y, r, label, needleAngle, ticks, valueText) {
    ctx.fillStyle = PALETTE.gaugeFace;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = PALETTE.gaugeTick;
    ctx.fillStyle = PALETTE.gaugeTick;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < ticks.length; i += 1) {
      const a = ticks[i];
      ctx.beginPath();
      ctx.moveTo(x + Math.sin(a) * (r - 7), y - Math.cos(a) * (r - 7));
      ctx.lineTo(x + Math.sin(a) * (r - 2), y - Math.cos(a) * (r - 2));
      ctx.stroke();
    }
    ctx.strokeStyle = PALETTE.gaugeNeedle;
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(needleAngle) * (r - 9), y - Math.cos(needleAngle) * (r - 9)); ctx.stroke();
    ctx.fillStyle = PALETTE.gaugeGlow;
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 9px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(label, x, y + r + 12);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText(valueText, x, y + r * 0.52);
  }

  function drawPanel(state) {
    const plane = state.plane;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 566, VIEW.width, 154);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 566, VIEW.width, 3);
    const cy = 632;
    const r = 46;
    const speedKt = Math.round(plane.speed * 1.944);
    const altFt = Math.round(plane.altitude * 3.281);
    const hdg = ((Math.round(plane.heading * 180 / Math.PI) % 360) + 360) % 360;
    gauge(150, cy, r, 'AIRSPEED KT', -2.2 + (plane.speed / 110) * 4.4, [-2.2, -1.1, 0, 1.1, 2.2], String(speedKt));
    gauge(330, cy, r, 'ALTITUDE FT', -2.2 + Math.min(1, plane.altitude / 900) * 4.4, [-2.2, -1.1, 0, 1.1, 2.2], String(altFt));
    // Artificial horizon.
    ctx.save();
    ctx.beginPath(); ctx.arc(520, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#2e6db4'; ctx.fillRect(520 - r, cy - r, r * 2, r * 2);
    ctx.translate(520, cy);
    ctx.rotate(plane.bank);
    ctx.fillStyle = '#7a5a36';
    ctx.fillRect(-r, plane.pitch * 60, r * 2, r * 2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-r, plane.pitch * 60); ctx.lineTo(r, plane.pitch * 60); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(520, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = PALETTE.gaugeNeedle; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(520 - 16, cy); ctx.lineTo(520 - 5, cy); ctx.moveTo(520 + 5, cy); ctx.lineTo(520 + 16, cy); ctx.stroke();
    ctx.fillStyle = PALETTE.muted; ctx.font = `600 9px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('ATTITUDE', 520, cy + r + 12);
    gauge(700, cy, r, 'HEADING', plane.heading, [0, Math.PI / 2, Math.PI, -Math.PI / 2], `${hdg}°`);
    // Throttle quadrant.
    ctx.fillStyle = PALETTE.gaugeFace;
    ctx.fillRect(800, 588, 26, 92);
    ctx.fillStyle = PALETTE.gaugeGlow;
    ctx.fillRect(803, 588 + 88 * (1 - plane.throttle), 20, 88 * plane.throttle + 2);
    ctx.fillStyle = PALETTE.muted; ctx.font = `600 9px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('THROTTLE', 813, 694);
    // Fuel and hull.
    function bar(x, y, w, frac, colour, label) {
      ctx.fillStyle = '#0c0f13'; ctx.fillRect(x, y, w, 13);
      ctx.fillStyle = colour; ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, frac), 11);
      ctx.fillStyle = PALETTE.muted; ctx.font = `600 9px ${FONT}`; ctx.textAlign = 'left';
      ctx.fillText(label, x, y - 4);
    }
    bar(880, 606, 330, plane.fuel / 100, plane.fuel < 22 ? PALETTE.warn : '#e8a33c', `FUEL ${Math.max(0, Math.round(plane.fuel))}%`);
    bar(880, 646, 330, plane.hull / 100, plane.hull < 35 ? PALETTE.warn : PALETTE.gaugeGlow, `HULL ${Math.max(0, Math.round(plane.hull))}%`);
    ctx.fillStyle = PALETTE.muted; ctx.font = `11px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText('A/D bank · W/S pitch · Shift/Ctrl throttle · Space fire', 880, 692);
  }

  function drawHud(state, objective) {
    const plane = state.plane;
    ctx.fillStyle = 'rgba(10,14,20,0.62)';
    ctx.fillRect(0, 0, VIEW.width, 46);
    const speedKt = Math.round(plane.speed * 1.944);
    const altFt = Math.round(plane.altitude * 3.281);
    const hdg = ((Math.round(plane.heading * 180 / Math.PI) % 360) + 360) % 360;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 19px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText(`ALT ${altFt} ft`, 18, 30);
    ctx.fillText(`SPD ${speedKt} kt`, 190, 30);
    ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, 360, 30);
    const mission = MISSIONS[state.missionIndex];
    const ringsDone = state.rings.filter((r) => r.passed).length;
    const targetsDone = state.targets.filter((t) => t.hit).length;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(mission.name, 540, 30);
    ctx.textAlign = 'right';
    ctx.fillText(`Rings ${ringsDone}/${state.rings.length}${state.targets.length ? ` · Targets ${targetsDone}/${state.targets.length}` : ''} · SCORE ${state.score}`, 1262, 30);
    ctx.textAlign = 'left';
    if (objective) {
      const bearing = Math.atan2(objective.x - plane.x, -(objective.y - plane.y));
      const diff = wrapAngle(bearing - plane.heading);
      const dist = Math.round(Math.hypot(objective.x - plane.x, objective.y - plane.y));
      ctx.save();
      ctx.translate(640, 66);
      ctx.rotate(diff);
      ctx.fillStyle = PALETTE.ringNext;
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 7); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(`${objective.label} · ${dist} m`, 640, 92);
    }
    if (state.warning) {
      ctx.fillStyle = PALETTE.warn;
      ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(`⚠ ${state.warning}`, 640, 128);
    }
    if (state.message && state.messageTime > 0) {
      ctx.fillStyle = 'rgba(10,14,20,0.55)';
      const w = ctx.measureText(state.message).width + 36;
      ctx.font = `600 16px ${FONT}`;
      ctx.fillRect(640 - w / 2, 470, w, 34);
      ctx.fillStyle = PALETTE.text; ctx.textAlign = 'center';
      ctx.fillText(state.message, 640, 493);
    }
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(8,12,18,0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = accent || PALETTE.text;
    ctx.font = `800 54px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(title, 640, 218);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, 640, 268 + i * 27));
  }

  function draw(state, screen, best, objective) {
    const project = makeProjector(state.plane);
    drawSky(state.plane);
    drawGround(state.plane, project);
    drawRunway(project);
    drawVillage(project);
    drawRingsAndTargets(state, project);
    drawEffects(state, project);
    drawPlane(state);
    drawPanel(state);
    drawHud(state, screen === SCREEN_PLAY || screen === SCREEN_PAUSED ? objective : objective);
    if (screen === SCREEN_TITLE) {
      overlay('SKYWARD POST', [
        'A valley mail run in a little orange aeroplane.',
        '',
        ...MISSIONS.map((m) => `${m.name} — ${m.brief}`),
        '',
        'A/D or mouse: bank & turn · W/S: climb & dive · Shift/Ctrl: throttle',
        'Space: fire · P: pause · M: mute · R: restart',
        '',
        'Press Enter or click to take off',
      ]);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Enter to keep flying']);
    } else if (screen === SCREEN_OVER) {
      overlay('CRASHED', [state.endReason, '', `Score ${state.score} · Best ${best}`, '', 'Press Enter or R to fly again'], PALETTE.warn);
    } else if (screen === SCREEN_WON) {
      overlay('DELIVERED!', [state.endReason, '', `Final score ${state.score} · Best ${best}`, '', 'Press Enter or R to fly the valley again'], PALETTE.good);
    }
  }

  return { draw };
}
