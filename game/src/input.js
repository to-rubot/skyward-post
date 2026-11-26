// Keyboard and mouse flight controls. Keys and the pointer both feed one control
// object the world understands: bank and pitch in -1..1, a throttle delta, and fire.
// One-shot actions (start, pause, mute, restart) are handed out as a bit mask.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const BANK_KEYS = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 };
const PITCH_KEYS = { KeyW: 1, ArrowUp: 1, KeyS: -1, ArrowDown: -1 };

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let mouse = null; // {x: -1..1, y: -1..1} while the pointer is over the canvas
  let mouseFire = false;

  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => { held.clear(); mouseFire = false; });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
    };
  });
  canvas.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    if (event.button === 0) mouseFire = true;
  });
  window.addEventListener('pointerup', () => { mouseFire = false; });
  canvas.addEventListener('pointerleave', () => { mouse = null; });

  return {
    control() {
      let bank = 0;
      let pitch = 0;
      for (const code of held) {
        bank += BANK_KEYS[code] ?? 0;
        pitch += PITCH_KEYS[code] ?? 0;
      }
      let throttleDelta = 0;
      if (held.has('ShiftLeft') || held.has('ShiftRight') || held.has('KeyE')) throttleDelta += 1;
      if (held.has('ControlLeft') || held.has('KeyQ')) throttleDelta -= 1;
      if (mouse && (bank === 0 && pitch === 0)) {
        bank = Math.max(-1, Math.min(1, mouse.x * 1.15));
        pitch = Math.max(-1, Math.min(1, -mouse.y * 0.9));
      } else if (mouse && bank === 0) {
        bank = Math.max(-1, Math.min(1, mouse.x * 1.15));
      }
      return {
        bankInput: Math.max(-1, Math.min(1, bank)),
        pitchInput: Math.max(-1, Math.min(1, pitch)),
        throttleDelta,
        fire: held.has('Space') || mouseFire,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
