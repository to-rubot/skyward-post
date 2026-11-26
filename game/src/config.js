// Every tuning number and colour for SKYWARD POST in one place. The view is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule depends on
// the screen size. Distances are metres, speeds metres per second, altitude metres.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLANE = {
  minSpeed: 0,
  maxSpeed: 95,
  startSpeed: 52,
  startAltitude: 260,
  throttleAccel: 14,
  drag: 0.0016,
  bankRate: 1.9,
  maxBank: 1.05,
  pitchRate: 1.15,
  maxPitch: 0.42,
  stallSpeed: 27,
  idleSink: 1.1,
  groundClearance: 6,
};

export const FUEL = {
  start: 100,
  burnBase: 0.16,
  burnThrottle: 0.62,
  ringBonus: 4,
  lowWarning: 22,
};

export const HULL = { start: 100, flakPerSecond: 26 };

export const GUN = { cooldown: 0.14, range: 950, targetRadius: 36, points: 150 };

export const RING = { radius: 85, points: 100 };

export const RUNWAY = { x: 200, y: -14000, width: 70, length: 950, heading: 0 };

export const LANDING = {
  maxSpeed: 42,
  minSpeed: 17,
  maxAltitude: 30,
  maxDescent: 8,
  maxHeadingError: 0.34,
  maxLateralOffset: 58,
};

export const WORLD = {
  viewDistance: 2600,
  mountainElevation: 430,
  mountainX: -2600,
  mountainNorthY: -11800,
};

export const PALETTE = {
  skyTop: '#2e6db4',
  skyMid: '#7db3dd',
  skyHorizon: '#dcebf2',
  sun: '#fff3c4',
  cloud: 'rgba(255,255,255,0.88)',
  fieldA: '#79a84b',
  fieldB: '#a9bd62',
  fieldC: '#c9b458',
  fieldD: '#6f9a52',
  fieldE: '#8fae6b',
  meadow: '#86b364',
  river: '#3f7fbf',
  road: '#8d8578',
  roadLine: '#e8e2cf',
  villageWall: '#e6ddcb',
  villageRoof: '#b4552f',
  tree: '#3e7031',
  mountain: '#7d8aa0',
  mountainSnow: '#eef3f7',
  runway: '#4b4f55',
  runwayMark: '#f2f2ea',
  ring: '#ffb02e',
  ringNext: '#ff7847',
  target: '#c23b2e',
  panel: '#171a1f',
  panelEdge: '#3a4048',
  gaugeFace: '#10151c',
  gaugeTick: '#d7e6ef',
  gaugeNeedle: '#ffb02e',
  gaugeGlow: '#7ee2a0',
  text: '#f2f6f9',
  muted: '#9fb2c1',
  warn: '#ff5a47',
  good: '#7ee2a0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'skyward-post.best';
