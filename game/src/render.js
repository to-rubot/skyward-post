// Drawing only: the world state in, pixels out. The view is a chase camera
// behind the aeroplane: world features are projected by their forward,
// lateral and vertical distance from the plane, the horizon tilts with the
// bank, and the cockpit panel along the bottom carries lit round gauges for
// airspeed, altitude, attitude and heading, with the HUD strip on top.

import { FONT, PALETTE, RUNWAY, VIEW } from './config.js';
import { MISSIONS } from './missions.js';
import { FIELD_SIZE, createTerrain, fieldColourAt, riverXAt } from './terrain.js';
import { headingDegrees } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

const FOCAL = 620; // projection focal length, in screen pixels
const PANEL_HEIGHT = 148;
const terrain = createTerrain((() => { let s = 1234567; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })());

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align) {
    context.font = `${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  /** Project a world point: returns screen x/y and scale, or null if behind. */
  function project(plane, wx, wy, walt) {
    const dx = wx - plane.x;
    const dy = wy - plane.y;
    const fx = Math.sin(plane.heading);
    const fy = -Math.cos(plane.heading);
    const forward = dx * fx + dy * fy;
    if (forward < 12) return null;
    // The rightward distance: the right vector is (cos h, sin h), which is
    // (-fy, fx) in terms of the forward vector's parts.
    const lateral = dx * -fy + dy * fx;
    const horizon = 318 + plane.pitch * 36;
    const x = VIEW.width / 2 + (lateral / forward) * FOCAL;
    // A point's height on screen follows the plane's height above it: ground
    // points (walt 0) sink below the horizon, a ring at the plane's own
    // altitude sits on it, and a higher cloud floats above it.
    const y = horizon + ((plane.altitude - walt) / forward) * FOCAL;
    return { x, y, groundY: y, scale: FOCAL / forward, forward };
  }

  function drawSky(plane) {
    const horizon = 318 + plane.pitch * 36;
    const gradient = context.createLinearGradient(0, 0, 0, horizon + 60);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyHorizon);
    context.fillStyle = gradient;
    context.fillRect(0, 0, VIEW.width, horizon + 60);
    // Sun, fixed high to the east.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1050, 92, 40, 0, Math.PI * 2);
    context.fill();
    // Clouds: projected like very distant, high features.
    context.fillStyle = PALETTE.cloud;
    for (const cloud of terrain.clouds) {
      const point = project(plane, cloud.x, cloud.y, cloud.altitude);
      if (point === null || point.x < -220 || point.x > VIEW.width + 220) continue;
      const size = cloud.size * point.scale * 0.4;
      if (size < 6) continue;
      context.beginPath();
      context.ellipse(point.x, point.y, size, size * 0.32, 0, 0, Math.PI * 2);
      context.ellipse(point.x + size * 0.5, point.y + size * 0.1, size * 0.7, size * 0.26, 0, 0, Math.PI * 2);
      context.fill();
    }
    // The far ridge: a silhouette band along the horizon to the north.
    context.fillStyle = PALETTE.mountain;
    context.beginPath();
    context.moveTo(0, horizon + 6);
    for (let sx = 0; sx <= VIEW.width; sx += 80) {
      const peak = horizon - 52 - Math.abs(Math.sin(sx * 0.011 + plane.heading * 2.2)) * 66;
      context.lineTo(sx, peak);
    }
    context.lineTo(VIEW.width, horizon + 6);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.mountainSnow;
    for (let sx = 40; sx < VIEW.width; sx += 160) {
      const peak = horizon - 52 - Math.abs(Math.sin(sx * 0.011 + plane.heading * 2.2)) * 66;
      context.beginPath();
      context.moveTo(sx - 13, peak + 15);
      context.lineTo(sx, peak);
      context.lineTo(sx + 13, peak + 15);
      context.closePath();
      context.fill();
    }
  }

  function drawGround(plane) {
    const horizon = 318 + plane.pitch * 36;
    context.fillStyle = PALETTE.fieldB;
    context.fillRect(0, horizon, VIEW.width, VIEW.height - horizon);
    // Field cells around the plane, far ones first so near ones overpaint.
    const cellRange = 9;
    const centreCellX = Math.floor(plane.x / FIELD_SIZE);
    const centreCellY = Math.floor(plane.y / FIELD_SIZE);
    const cells = [];
    for (let cy = centreCellY - cellRange; cy <= centreCellY + cellRange; cy += 1) {
      for (let cx = centreCellX - cellRange; cx <= centreCellX + cellRange; cx += 1) {
        cells.push({ cx, cy });
      }
    }
    cells.sort((a, b) => {
      const da = (a.cx * FIELD_SIZE - plane.x) ** 2 + (a.cy * FIELD_SIZE - plane.y) ** 2;
      const db = (b.cx * FIELD_SIZE - plane.x) ** 2 + (b.cy * FIELD_SIZE - plane.y) ** 2;
      return db - da;
    });
    for (const cell of cells) {
      const x0 = cell.cx * FIELD_SIZE;
      const y0 = cell.cy * FIELD_SIZE;
      const corners = [
        project(plane, x0, y0, 0), project(plane, x0 + FIELD_SIZE, y0, 0),
        project(plane, x0 + FIELD_SIZE, y0 + FIELD_SIZE, 0), project(plane, x0, y0 + FIELD_SIZE, 0),
      ];
      if (corners.some((corner) => corner === null)) continue;
      context.fillStyle = fieldColourAt(x0 + FIELD_SIZE / 2, y0 + FIELD_SIZE / 2);
      context.beginPath();
      context.moveTo(corners[0].x, corners[0].groundY);
      for (let i = 1; i < 4; i += 1) context.lineTo(corners[i].x, corners[i].groundY);
      context.closePath();
      context.fill();
    }
    drawRiverAndRoads(plane);
    drawTreesAndHouses(plane);
  }

  function drawRiverAndRoads(plane) {
    // River: a thick polyline down the valley, segment by segment.
    context.strokeStyle = PALETTE.river;
    context.lineCap = 'round';
    for (let y = Math.floor((plane.y + 600) / 200) * 200; y > plane.y - 5200; y -= 200) {
      const a = project(plane, riverXAt(y), y, 0);
      const b = project(plane, riverXAt(y - 200), y - 200, 0);
      if (a === null || b === null) continue;
      context.lineWidth = Math.max(1.5, 150 * a.scale);
      context.beginPath();
      context.moveTo(a.x, a.groundY);
      context.lineTo(b.x, b.groundY);
      context.stroke();
    }
    // One straight road crosses the valley east-west at y = -4200.
    context.strokeStyle = PALETTE.road;
    const roadA = project(plane, -3600, -4200, 0);
    const roadB = project(plane, 3600, -4200, 0);
    if (roadA !== null && roadB !== null) {
      context.lineWidth = Math.max(1.5, 26 * roadA.scale);
      context.beginPath();
      context.moveTo(roadA.x, roadA.groundY);
      context.lineTo(roadB.x, roadB.groundY);
      context.stroke();
    }
  }

  function drawTreesAndHouses(plane) {
    for (const tree of terrain.trees) {
      const point = project(plane, tree.x, tree.y, 0);
      if (point === null || point.forward > 2600) continue;
      const size = tree.size * point.scale;
      if (size < 1.6) continue;
      context.fillStyle = PALETTE.tree;
      context.beginPath();
      context.arc(point.x, point.groundY - size * 0.6, size * 0.62, 0, Math.PI * 2);
      context.fill();
    }
    for (const house of terrain.houses) {
      const point = project(plane, house.x, house.y, 0);
      if (point === null || point.forward > 3200) continue;
      const width = house.width * point.scale;
      const height = width * 0.52;
      if (width < 2) continue;
      context.fillStyle = PALETTE.houseWall;
      context.fillRect(point.x - width / 2, point.groundY - height, width, height);
      context.fillStyle = PALETTE.houseRoof;
      context.beginPath();
      context.moveTo(point.x - width * 0.62, point.groundY - height);
      context.lineTo(point.x, point.groundY - height * 1.5);
      context.lineTo(point.x + width * 0.62, point.groundY - height);
      context.closePath();
      context.fill();
    }
  }

  function drawCourse(plane, state, nextRing) {
    // The runway, drawn whenever it is in front: a grey strip with a dashed
    // centreline and threshold marks, standing out from the fields.
    const rwyCorners = [
      project(plane, RUNWAY.x - RUNWAY.width / 2, RUNWAY.y - RUNWAY.length / 2, 0),
      project(plane, RUNWAY.x + RUNWAY.width / 2, RUNWAY.y - RUNWAY.length / 2, 0),
      project(plane, RUNWAY.x + RUNWAY.width / 2, RUNWAY.y + RUNWAY.length / 2, 0),
      project(plane, RUNWAY.x - RUNWAY.width / 2, RUNWAY.y + RUNWAY.length / 2, 0),
    ];
    if (rwyCorners.every((corner) => corner !== null)) {
      context.fillStyle = '#5c6068';
      context.beginPath();
      context.moveTo(rwyCorners[0].x, rwyCorners[0].groundY);
      for (let i = 1; i < 4; i += 1) context.lineTo(rwyCorners[i].x, rwyCorners[i].groundY);
      context.closePath();
      context.fill();
      context.strokeStyle = '#e8e8e8';
      context.lineWidth = 2;
      for (let t = 0.08; t < 0.95; t += 0.14) {
        const a = project(plane, RUNWAY.x, RUNWAY.y - RUNWAY.length / 2 + RUNWAY.length * t, 0);
        const b = project(plane, RUNWAY.x, RUNWAY.y - RUNWAY.length / 2 + RUNWAY.length * (t + 0.06), 0);
        if (a === null || b === null) continue;
        context.beginPath();
        context.moveTo(a.x, a.groundY);
        context.lineTo(b.x, b.groundY);
        context.stroke();
      }
    }

    // Ground targets: red fuel dumps with a marker diamond; dead ones smoke grey.
    for (const target of state.targets) {
      const point = project(plane, target.x, target.y, 0);
      if (point === null || point.forward > 4200) continue;
      const size = Math.max(3, 34 * point.scale);
      context.fillStyle = target.alive ? PALETTE.target : '#555b63';
      context.fillRect(point.x - size / 2, point.groundY - size * 0.7, size, size * 0.7);
      context.fillStyle = target.alive ? PALETTE.warn : '#3c4148';
      context.beginPath();
      context.moveTo(point.x, point.groundY - size * 1.7);
      context.lineTo(point.x + size * 0.28, point.groundY - size * 1.25);
      context.lineTo(point.x - size * 0.28, point.groundY - size * 1.25);
      context.closePath();
      context.fill();
    }

    // Rings: the next one burns gold and carries the guide arrow; the rest
    // are orange. Each is drawn as a double circle at its true size.
    for (const ring of state.rings) {
      if (ring.passed) continue;
      const point = project(plane, ring.x, ring.y, ring.altitude);
      if (point === null || point.forward > 6000) continue;
      const radius = Math.max(4, 30 * point.scale);
      const isNext = ring === nextRing;
      context.strokeStyle = isNext ? PALETTE.ringNext : PALETTE.ring;
      context.lineWidth = isNext ? 7 : 5;
      context.beginPath();
      context.arc(point.x, point.y, radius, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(255,255,255,0.75)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(point.x, point.y, radius * 0.82, 0, Math.PI * 2);
      context.stroke();
      if (isNext) {
        context.fillStyle = PALETTE.ringNext;
        context.beginPath();
        context.moveTo(point.x, point.y - radius - 26);
        context.lineTo(point.x + 11, point.y - radius - 8);
        context.lineTo(point.x - 11, point.y - radius - 8);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawAircraft(plane, elapsed) {
    const cx = VIEW.width / 2;
    const cy = 452 + Math.sin(elapsed * 2.1) * 3;
    context.save();
    context.translate(cx, cy);
    context.rotate(plane.bank * 0.55);
    // Ground shadow first, an ellipse that grounds the plane in the scene.
    context.fillStyle = 'rgba(20,30,16,0.25)';
    context.beginPath();
    context.ellipse(0, 128, 74, 13, 0, 0, Math.PI * 2);
    context.fill();
    // Wings, then fuselage over them, then the tail: a built little aeroplane.
    context.fillStyle = PALETTE.planeAccent;
    context.beginPath();
    context.moveTo(-118, 16);
    context.lineTo(-16, -4);
    context.lineTo(16, -4);
    context.lineTo(118, 16);
    context.lineTo(112, 30);
    context.lineTo(-112, 30);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.planeBody;
    context.beginPath();
    context.ellipse(0, -6, 27, 66, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.planeAccent;
    context.fillRect(-34, 44, 68, 13);
    context.fillRect(-6, 30, 12, 30);
    // Canopy glass and the spinning propeller's blur disc at the nose.
    context.fillStyle = PALETTE.planeGlass;
    context.beginPath();
    context.ellipse(0, -26, 14, 22, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(230,235,240,0.5)';
    context.beginPath();
    context.ellipse(0, -64, 30, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2b2f36';
    context.beginPath();
    context.arc(0, -64, 5, 0, Math.PI * 2);
    context.fill();
    // Reticle ahead of the nose, where the guns point.
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, -118, 13, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(0, -140); context.lineTo(0, -131);
    context.moveTo(0, -105); context.lineTo(0, -96);
    context.moveTo(-22, -118); context.lineTo(-13, -118);
    context.moveTo(13, -118); context.lineTo(22, -118);
    context.stroke();
    context.restore();
  }

  function drawHud(state, nextRing) {
    const plane = state.plane;
    context.fillStyle = 'rgba(10,16,26,0.82)';
    context.fillRect(0, 0, VIEW.width, 46);
    context.textBaseline = 'middle';
    const altFt = Math.round(plane.altitude * 3.281);
    const spdKt = Math.round(plane.speed * 1.944);
    text(`ALT ${altFt} ft`, 22, 24, 24, PALETTE.text, 'left');
    text(`SPD ${spdKt} kt`, 218, 24, 24, PALETTE.text, 'left');
    text(`HDG ${String(headingDegrees(plane.heading)).padStart(3, '0')}°`, 408, 24, 24, PALETTE.text, 'left');
    text(MISSIONS[state.missionIndex].name, VIEW.width / 2, 24, 22, PALETTE.text, 'center');
    let objective = '';
    if (nextRing !== null) {
      const dist = Math.round(Math.hypot(nextRing.x - plane.x, nextRing.y - plane.y));
      objective = `Rings ${state.ringsPassed}/${state.rings.length} · Next ring ${dist} m`;
    } else if (state.targets.some((target) => target.alive)) {
      const left = state.targets.filter((target) => target.alive).length;
      objective = `Targets left ${left}`;
    } else if (MISSIONS[state.missionIndex].landing) {
      objective = 'LAND on the runway — slow, low, lined up';
    }
    text(`${objective} · SCORE ${state.score}`, VIEW.width - 22, 24, 21, PALETTE.text, 'right');
    if (state.bannerTimer > 0) {
      text(state.banner, VIEW.width / 2, 92, 40, PALETTE.warn, 'center');
      text(state.message, VIEW.width / 2, 128, 20, PALETTE.text, 'center');
    } else if (state.message && state.missionIndex === 2 && nextRing === null) {
      text(state.message, VIEW.width / 2, 84, 19, PALETTE.warn, 'center');
    }
    if (plane.stalled) text('STALL', VIEW.width / 2, 168, 34, PALETTE.bad, 'center');
    else if (state.fuel <= 25 && state.fuel > 0) text('LOW FUEL', VIEW.width / 2, 168, 26, PALETTE.warn, 'center');
    else if (state.fuel <= 0) text('ENGINE OUT — GLIDE', VIEW.width / 2, 168, 26, PALETTE.bad, 'center');
  }

  function gauge(cx, cy, radius, label, valueText, needleAngle) {
    context.fillStyle = PALETTE.gaugeFace;
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    context.strokeStyle = PALETTE.gaugeTick;
    context.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * Math.PI * 2;
      context.beginPath();
      context.moveTo(cx + Math.sin(angle) * (radius - 9), cy - Math.cos(angle) * (radius - 9));
      context.lineTo(cx + Math.sin(angle) * (radius - 3), cy - Math.cos(angle) * (radius - 3));
      context.stroke();
    }
    context.strokeStyle = PALETTE.needle;
    context.lineWidth = 3.5;
    context.beginPath();
    context.moveTo(cx, cy);
    context.lineTo(cx + Math.sin(needleAngle) * (radius - 12), cy - Math.cos(needleAngle) * (radius - 12));
    context.stroke();
    context.fillStyle = PALETTE.text;
    context.beginPath();
    context.arc(cx, cy, 4, 0, Math.PI * 2);
    context.fill();
    text(valueText, cx, cy + radius * 0.52, 17, PALETTE.text, 'center');
    text(label, cx, cy + radius + 15, 12, PALETTE.muted, 'center');
  }

  function drawPanel(state) {
    const plane = state.plane;
    const top = VIEW.height - PANEL_HEIGHT;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, top, VIEW.width, PANEL_HEIGHT);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, top, VIEW.width, 3);
    const cy = top + 62;
    const spdKt = Math.round(plane.speed * 1.944);
    const altFt = Math.round(plane.altitude * 3.281);
    gauge(120, cy, 46, 'AIRSPEED KT', String(spdKt), (spdKt / 240) * Math.PI * 1.5 - Math.PI * 0.75 + Math.PI * 0.25);
    gauge(300, cy, 46, 'ALTITUDE FT', String(altFt), (altFt / 3000) * Math.PI * 2);
    // Attitude indicator: a horizon disc that rolls and pitches with the plane.
    context.save();
    context.beginPath();
    context.arc(480, cy, 46, 0, Math.PI * 2);
    context.clip();
    context.translate(480, cy);
    context.rotate(-plane.bank);
    context.fillStyle = '#3a7bd0';
    context.fillRect(-52, -52 + plane.pitch * 18, 104, 52 - plane.pitch * 18 + 2);
    context.fillStyle = '#7a5a38';
    context.fillRect(-52, plane.pitch * 18, 104, 52);
    context.fillStyle = '#ffffff';
    context.fillRect(-52, plane.pitch * 18 - 1, 104, 2);
    context.restore();
    context.strokeStyle = PALETTE.warn;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(480 - 20, cy); context.lineTo(480 - 6, cy);
    context.moveTo(480 + 6, cy); context.lineTo(480 + 20, cy);
    context.stroke();
    context.strokeStyle = PALETTE.panelEdge;
    context.beginPath();
    context.arc(480, cy, 46, 0, Math.PI * 2);
    context.stroke();
    text('ATTITUDE', 480, cy + 61, 12, PALETTE.muted, 'center');
    gauge(660, cy, 46, 'HEADING', `${headingDegrees(plane.heading)}°`, (headingDegrees(plane.heading) * Math.PI) / 180);
    // Throttle quadrant.
    context.fillStyle = PALETTE.gaugeFace;
    context.fillRect(760, top + 18, 22, 96);
    context.fillStyle = PALETTE.good;
    context.fillRect(760, top + 18 + 96 * (1 - plane.throttle), 22, 96 * plane.throttle);
    text('THROTTLE', 771, top + 129, 12, PALETTE.muted, 'center');
    // Fuel and hull bars, the two numbers that turn a sortie into decisions.
    drawBar(830, top + 30, 'FUEL', state.fuel, state.fuel <= 25 ? PALETTE.bad : PALETTE.warn);
    drawBar(830, top + 74, 'HULL', state.hull, state.hull <= 35 ? PALETTE.bad : PALETTE.good);
    text('A/D bank · W/S pitch · Shift/Ctrl throttle · Space fire', 1055, top + 126, 15, PALETTE.muted, 'center');
  }

  function drawBar(x, y, label, value, color) {
    text(label, x, y + 8, 14, PALETTE.muted, 'left');
    context.fillStyle = PALETTE.gaugeFace;
    context.fillRect(x + 52, y, 300, 17);
    context.fillStyle = color;
    context.fillRect(x + 52, y, 300 * Math.max(0, value) / 100, 17);
    text(`${Math.round(value)}%`, x + 366, y + 9, 14, PALETTE.text, 'left');
  }

  function drawPanelScreen(title, lines, prompt, color) {
    context.fillStyle = 'rgba(10,14,20,0.78)';
    context.fillRect(290, 128, 700, 330);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(290, 128, 700, 330);
    context.textBaseline = 'middle';
    text(title, VIEW.width / 2, 188, 46, color, 'center');
    lines.forEach((line, index) => {
      text(line, VIEW.width / 2, 248 + index * 34, 21, PALETTE.text, 'center');
    });
    text(prompt, VIEW.width / 2, 420, 22, PALETTE.warn, 'center');
  }

  /** Paint one frame of the named screen over the live world. */
  function draw(state, screen, best, nextRing) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0b0e13';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.save();
    // The whole world leans a little with the bank; the aircraft leans more.
    context.translate(VIEW.width / 2, 330);
    context.rotate(-state.plane.bank * 0.12);
    context.translate(-VIEW.width / 2, -330);
    drawSky(state.plane);
    drawGround(state.plane);
    drawCourse(state.plane, state, nextRing);
    context.restore();
    drawAircraft(state.plane, state.elapsed);
    drawHud(state, nextRing);
    drawPanel(state);
    if (screen === SCREEN_TITLE) {
      drawPanelScreen('SKYWARD POST', [
        'The valley mail run, in three sorties.',
        'Rings, strafing runs, a storm — and a landing to finish.',
        `Best score so far: ${best}`,
      ], 'Press Enter or click to take off', PALETTE.text);
    } else if (screen === SCREEN_PAUSED) {
      drawPanelScreen('Paused', ['The post waits with you.'], 'Press P to fly on', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      drawPanelScreen('Crashed', [
        state.crashReason || 'The aeroplane is down.',
        `Score ${state.score} · Best ${best}`,
      ], 'Press R or Enter to fly again', PALETTE.bad);
    } else if (screen === SCREEN_WON) {
      drawPanelScreen('Delivered!', [
        'All three sorties flown and a clean landing.',
        `Final score ${state.score} · Best ${best}`,
      ], 'Press R or Enter to fly again', PALETTE.good);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
