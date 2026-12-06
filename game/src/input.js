// HELIOS DRIFT — input.js
// Keyboard + mouse into a small, testable shape: a Set of held keys, a queue
// of one-shot actions (returned as bit flags), a list of canvas clicks, and
// the mouse position. Uses event.code, never key. Arrow keys and Space are
// preventDefault-ed so the page never scrolls.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DOCK = 4;
export const ACTION_REFUEL = 8;
export const ACTION_REPAIR = 16;
export const ACTION_MUTE = 32;
export const ACTION_ESCAPE = 1024;
export const ACTION_UPGRADE_1 = 64;
export const ACTION_UPGRADE_2 = 128;
export const ACTION_UPGRADE_3 = 256;
export const ACTION_UPGRADE_4 = 512;

const KEYMAP = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_ESCAPE,
  KeyE: ACTION_DOCK,
  KeyR: ACTION_REFUEL,
  KeyF: ACTION_REPAIR,
  KeyM: ACTION_MUTE,
  Digit1: ACTION_UPGRADE_1,
  Digit2: ACTION_UPGRADE_2,
  Digit3: ACTION_UPGRADE_3,
  Digit4: ACTION_UPGRADE_4,
  Numpad1: ACTION_UPGRADE_1,
  Numpad2: ACTION_UPGRADE_2,
  Numpad3: ACTION_UPGRADE_3,
  Numpad4: ACTION_UPGRADE_4,
};

const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    queue: [],
    clicks: [],
    mouse: { x: 640, y: 360, down: false, moved: false, movedDist: 0 },
  };

  window.addEventListener('keydown', (e) => {
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    const action = KEYMAP[e.code];
    if (action !== undefined) input.queue.push(action);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    const dx = p.x - input.mouse.x;
    const dy = p.y - input.mouse.y;
    input.mouse.movedDist += Math.hypot(dx, dy);
    if (input.mouse.movedDist > 6) input.mouse.moved = true;
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.clicks.push({ x: p.x, y: p.y });
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

// Held-key driving state. rotate is -1/0/1 from A/D/arrows; main.js turns
// it (or the mouse aim) into a rad/s turn rate.
export function driveFromKeys(input) {
  const k = input.keys;
  const left = k.has('KeyA') || k.has('ArrowLeft');
  const right = k.has('KeyD') || k.has('ArrowRight');
  return {
    thrust: k.has('KeyW') || k.has('ArrowUp'),
    brake: k.has('KeyS') || k.has('ArrowDown'),
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    scan: k.has('Space') || input.mouse.down,
  };
}

export function takeActions(input) {
  const actions = input.queue.splice(0);
  let bits = 0;
  for (const a of actions) bits |= a;
  return bits;
}

export function takeClicks(input) {
  return input.clicks.splice(0);
}

export function anyDriveKey(input) {
  for (const code of input.keys) {
    if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyS' || code === 'ArrowDown'
      || code === 'KeyA' || code === 'KeyD' || code === 'ArrowLeft' || code === 'ArrowRight'
      || code === 'Space') return true;
  }
  return input.mouse.down;
}
