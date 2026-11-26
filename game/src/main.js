// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused, crashed and delivered screens, and the audio
// follows the plane. ?seed=N fixes the terrain scatter; ?shot=start|play|end
// (with &seed=N) stages that scene, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BOUNCE, EVENT_CRASH, EVENT_FLAK, EVENT_LANDED,
  EVENT_MISSION, EVENT_RING, EVENT_SHOOT, EVENT_TARGET_DOWN, EVENT_WARN,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { createAudio } from './audio.js';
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
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.nextRing());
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

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Take off. Mission 1: Ring Run.');
  }

  function finishScreen() {
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) startGame();
    else if ((screen === SCREEN_OVER || screen === SCREEN_WON) && (actions & (ACTION_CONFIRM | ACTION_RESTART))) startGame();
    else if (screen === SCREEN_PLAY && (actions & ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) {
      screen = SCREEN_PLAY;
      announce('Flying.');
    } else if (screen === SCREEN_PLAY && (actions & ACTION_RESTART)) startGame();
  }

  function react(events) {
    if (events & EVENT_RING) audio.ring();
    if (events & EVENT_SHOOT) audio.shoot();
    if (events & EVENT_TARGET_DOWN) audio.targetDown();
    if (events & EVENT_FLAK) audio.flak();
    if (events & EVENT_WARN) audio.warn();
    if (events & EVENT_BOUNCE) audio.bounce();
    if (events & EVENT_LANDED) {
      audio.landed();
      screen = SCREEN_WON;
      finishScreen();
      announce(`Delivered. Score ${world.state.score}.`);
    }
    if (events & EVENT_CRASH) {
      audio.crash();
      screen = SCREEN_OVER;
      finishScreen();
      announce(`Crashed. ${world.state.crashReason}`);
    }
    if (events & EVENT_MISSION) announce(world.state.banner);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      const controls = screen === SCREEN_TITLE
        ? { bank: 0.12, pitch: 0.05, throttleUp: false, throttleDown: false, fire: false }
        : input.controls();
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const events = world.step(STEP, controls, screen === SCREEN_TITLE);
        accumulator -= STEP;
        if (screen === SCREEN_PLAY) react(events);
        if (world.state.crashed || world.state.finished) break;
      }
    } else {
      accumulator = 0;
    }
    audio.update(world.state.plane.throttle, world.state.plane.speed / 118, screen === SCREEN_PLAY);
    renderer.draw(world.state, screen, best, world.nextRing());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('SKYWARD POST. Press Enter or click to take off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
