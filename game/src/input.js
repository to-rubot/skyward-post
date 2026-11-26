// Keyboard and mouse flight controls. Held inputs are read as continuous
// stick and throttle values each step; one-shot presses (start, pause, mute,
// restart) are queued as flags and taken once, so a press between frames is
// never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const BANK_LEFT = new Set(['ArrowLeft', 'KeyA']);
const BANK_RIGHT = new Set(['ArrowRight', 'KeyD']);
const PITCH_UP = new Set(['ArrowUp', 'KeyW']);
const PITCH_DOWN = new Set(['ArrowDown', 'KeyS']);
const THROTTLE_UP = new Set(['ShiftLeft', 'ShiftRight', 'KeyE']);
const THROTTLE_DOWN = new Set(['ControlLeft', 'ControlRight', 'KeyQ']);
const FIRE = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

const ALL_CODES = new Set([
  ...BANK_LEFT, ...BANK_RIGHT, ...PITCH_UP, ...PITCH_DOWN,
  ...THROTTLE_UP, ...THROTTLE_DOWN, ...FIRE, ...CONFIRM, ...PAUSE, ...MUTE, ...RESTART,
]);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let mouseBank = 0;
  let mousePitch = 0;
  let firing = false;

  window.addEventListener('keydown', (event) => {
    if (!ALL_CODES.has(event.code)) return;
    held.add(event.code);
    if (!event.repeat) {
      if (CONFIRM.has(event.code) || FIRE.has(event.code)) actions |= ACTION_CONFIRM;
      if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
      if (MUTE.has(event.code)) actions |= ACTION_MUTE;
      if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    firing = false;
  });

  // The mouse is a second stick: lean it left or right of centre to bank,
  // push it up or down to pitch. Pressing the button fires and confirms.
  canvas.addEventListener('pointermove', (event) => {
    mouseBank = Math.max(-1, Math.min(1, (event.clientX / window.innerWidth - 0.5) * 2.4));
    mousePitch = Math.max(-1, Math.min(1, (0.5 - event.clientY / window.innerHeight) * 2.2));
  });
  canvas.addEventListener('pointerdown', () => {
    firing = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    firing = false;
  });

  function anyPressed(set) {
    for (const code of set) if (held.has(code)) return true;
    return false;
  }

  return {
    /** Continuous controls for one step: bank/pitch in [-1, 1], throttle keys, fire. */
    controls() {
      const keyBank = (anyPressed(BANK_RIGHT) ? 1 : 0) - (anyPressed(BANK_LEFT) ? 1 : 0);
      const keyPitch = (anyPressed(PITCH_UP) ? 1 : 0) - (anyPressed(PITCH_DOWN) ? 1 : 0);
      return {
        bank: keyBank !== 0 ? keyBank : mouseBank,
        pitch: keyPitch !== 0 ? keyPitch : mousePitch,
        throttleUp: anyPressed(THROTTLE_UP),
        throttleDown: anyPressed(THROTTLE_DOWN),
        fire: firing || anyPressed(FIRE),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
