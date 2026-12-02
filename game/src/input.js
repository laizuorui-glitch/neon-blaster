// Neon Blaster input: the keys and pointer, reduced to what the rules need
// (a direction, a fire flag, and one-shot actions). Nothing here knows
// about screens; the game loop reads and clears these every frame.
// Pointer hits are mapped through the renderer's view, so clicks land on
// the same field coordinates the scene is drawn with.
import { view } from './render.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const DOWN = new Set();
const PRESSED = new Set();
let clickQueue = [];
let firing = false;
let canvas = null;

export function attach(inputCanvas) {
  canvas = inputCanvas;
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    DOWN.add(event.code);
    PRESSED.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    DOWN.delete(event.code);
  });
  window.addEventListener('blur', () => {
    DOWN.clear();
    firing = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    firing = true;
    clickQueue.push([(event.clientX * (window.devicePixelRatio || 1) - view.x) / view.scale, (event.clientY * (window.devicePixelRatio || 1) - view.y) / view.scale]);
    event.preventDefault();
  });
  window.addEventListener('pointerup', () => {
    firing = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function move() {
  let x = 0;
  let y = 0;
  if (DOWN.has('ArrowLeft') || DOWN.has('KeyA')) x -= 1;
  if (DOWN.has('ArrowRight') || DOWN.has('KeyD')) x += 1;
  if (DOWN.has('ArrowUp') || DOWN.has('KeyW')) y -= 1;
  if (DOWN.has('ArrowDown') || DOWN.has('KeyS')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

/** Whether the fire button is held right now (Space or the pointer). */
export function isFiring() {
  return firing || DOWN.has('Space');
}

/** Every key pressed since the last call, as one-shot actions. */
export function takeActions() {
  let actions = 0;
  if (PRESSED.has('Space') || PRESSED.has('Enter')) actions |= ACTION_CONFIRM;
  if (PRESSED.has('KeyP') || PRESSED.has('Escape')) actions |= ACTION_PAUSE;
  PRESSED.clear();
  return actions;
}

/** Every click since the last call, in playfield coordinates. */
export function takeClicks() {
  const clicks = clickQueue;
  clickQueue = [];
  return clicks;
}
