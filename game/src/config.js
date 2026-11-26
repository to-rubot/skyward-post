// SKYWARD POST tuning: every number the flight model, the missions and the
// renderer share lives here, so the feel of the aeroplane can be adjusted in
// one place without touching the simulation or the drawing code.

/** Logical canvas size; the renderer scales it to the window. */
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

/** Local storage key for the best score between visits. */
export const BEST_KEY = 'skyward-post.best';

export const PLANE = {
  // Speeds are metres per second in the simulation; the HUD shows knots.
  minSpeed: 26,
  cruiseSpeed: 62,
  maxSpeed: 118,
  throttleAccel: 14, // how fast speed chases the throttle's target speed
  baseSink: 1.2, // gentle idle descent, metres per second
  climbRate: 13, // full-pitch climb at cruise, metres per second
  maxBank: 1.05, // radians of bank at full stick
  bankRate: 2.6, // how fast the bank follows the stick, per second
  turnFactor: 0.011, // heading change per metre travelled at full bank
  stallSpeed: 37, // below this the nose drops and the warning sounds
  startAltitude: 305,
  startSpeed: 58,
};

export const FUEL = {
  start: 100,
  burnBase: 0.18, // per second, engine idling
  burnThrottle: 0.7, // extra per second at full throttle
  ringBonus: 4, // a ring is also a fuel cache in the sky
  lowWarning: 25,
};

export const HULL = {
  start: 100,
  flakDamage: 7, // one flak burst this close costs this much hull
  bounceDamage: 12, // a too-fast runway contact
  repairPerMission: 25,
};

export const GUNS = {
  range: 460, // metres ahead the guns can reach a ground target
  cone: 46, // lateral metres the aim may be off by at full range
  cooldown: 0.16,
  hitsToKill: 3,
};

export const RING = {
  radius: 30, // metres; passing this close to the centre counts
  score: 100,
  targetScore: 150,
};

export const RUNWAY = {
  x: 0,
  y: -10200,
  length: 700,
  width: 52,
  maxLandingSpeed: 54, // metres per second (about 105 kt)
  maxSink: 6.5, // metres per second of descent on touchdown
  score: 500,
};

export const PALETTE = {
  skyTop: '#2f6db3',
  skyHorizon: '#a8cbe8',
  sun: '#f7e08b',
  cloud: '#ffffff',
  mountain: '#7787a0',
  mountainSnow: '#eef3f8',
  river: '#3d7dc2',
  road: '#8d8578',
  fieldA: '#79a84b',
  fieldB: '#9cbf5e',
  fieldC: '#c9b458',
  fieldD: '#6f9a44',
  tree: '#3e6b2f',
  houseWall: '#e8ddc8',
  houseRoof: '#b0563a',
  planeBody: '#e8e4da',
  planeAccent: '#d84f35',
  planeGlass: '#274b63',
  ring: '#ff7a1a',
  ringNext: '#ffd23e',
  target: '#c23b2e',
  panel: '#14181f',
  panelEdge: '#2c3442',
  gaugeFace: '#1d242f',
  gaugeTick: '#cfd8e3',
  needle: '#ffb03a',
  text: '#f2f5f8',
  muted: '#9fb0c0',
  good: '#7dd87d',
  bad: '#ff6b5e',
  warn: '#ffd23e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
