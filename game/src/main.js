// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, audio follows the plane, and the renderer paints what is there.
// Screens: title, play, paused, crashed (over) and delivered (won).
//
// ?seed=N fixes the world. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BOUNCE, EVENT_CRASH, EVENT_LANDED, EVENT_RING, EVENT_SHOT, EVENT_TARGET,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private window: best lasts this visit */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.nextObjective());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }
  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Airborne. Mission 1: Ring Run.');
  }
  function finish(won) {
    screen = won ? SCREEN_WON : SCREEN_OVER;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    if (won) audio.landed(); else audio.crash();
    announce(world.state.endReason + ` Score ${world.state.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Muted.' : 'Sound on.');
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_WON)) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WON)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Flying.'); }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title idles over a gentle autopilot circuit behind the menu.
      world.step(STEP, { bankInput: Math.sin(world.state.time * 0.24) * 0.35, pitchInput: 0.04, throttleDelta: 0, fire: false });
      if (world.state.over) world.reset();
      return;
    }
    const events = world.step(STEP, input.control());
    if (events & EVENT_SHOT) audio.shot();
    if (events & EVENT_RING) audio.ring();
    if (events & EVENT_TARGET) audio.target();
    if (events & EVENT_BOUNCE) audio.bounce();
    if (events & EVENT_CRASH) finish(false);
    else if (events & EVENT_LANDED) finish(true);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.update(world.state.plane, screen === SCREEN_PLAY);
    renderer.draw(world.state, screen, best, world.nextObjective());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Skyward Post. Press Enter to take off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
