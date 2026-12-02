// Neon Blaster's loop: the screens, the fixed-step simulation, and the
// keyboard shortcut for mute, with no rules in it — the world owns those.
// `?seed=` replays a run exactly (same seed, same enemies); `?shot=start`
// shows the title over a drifting starfield, `?shot=play` shows a game
// already being played, and `?shot=end` shows the game over screen.
// window.__game is the handle the smoke test steers with.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_KILL, EVENT_OVER, EVENT_POWER, EVENT_WAVE } from './world.js';
import { render, resizeCanvas, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { ACTION_CONFIRM, ACTION_PAUSE, attach, isFiring, move, takeActions, takeClicks } from './input.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const context = canvas.getContext('2d');
const status = document.getElementById('status');

const search = new URLSearchParams(window.location.search);
const random = createRandom(search.get('seed') || 'neon');
const world = createWorld(random);
const state = world.state;
const shot = search.get('shot');
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY)) || 0;
} catch {
  best = 0;
}
let mode = SCREEN_TITLE;

attach(canvas);
resizeCanvas(canvas);
window.addEventListener('resize', () => resizeCanvas(canvas));

if (shot) {
  const staged = stageShot(shot, world);
  mode = staged.screen;
  best = Math.max(best, staged.best);
}

let last = performance.now();
let accumulator = 0;

function announce(message) {
  status.textContent = message;
}

function startGame() {
  world.reset();
  mode = SCREEN_PLAY;
  takeClicks();
  announce('Wave 1. Hold Space to shoot.');
}

function gameOver() {
  mode = SCREEN_OVER;
  if (state.score > best) {
    best = state.score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Best score is nice to have; losing it must not break the game.
    }
  }
  announce(`Game over. Score ${state.score}, best ${best}.`);
  sfx.over();
}

function handleEvents(events) {
  if (events & EVENT_KILL) sfx.kill();
  if (events & EVENT_HIT) sfx.hit();
  if (events & EVENT_POWER) sfx.power();
  if (events & EVENT_WAVE) {
    announce(`Wave ${state.wave}.`);
    sfx.wave();
  }
  if (events & EVENT_OVER) gameOver();
}

function handleActions() {
  const actions = takeActions();
  if (actions & ACTION_PAUSE) {
    if (mode === SCREEN_PLAY) {
      mode = SCREEN_PAUSED;
      announce('Paused.');
    } else if (mode === SCREEN_PAUSED) {
      mode = SCREEN_PLAY;
      announce('Resumed.');
    }
    return;
  }
  if (!(actions & ACTION_CONFIRM) && takeClicks().length === 0) return;
  if (mode === SCREEN_TITLE || mode === SCREEN_OVER) startGame();
  else if (mode === SCREEN_PAUSED) mode = SCREEN_PLAY;
}

function step() {
  if (mode === SCREEN_TITLE) {
    // The title floats over a drifting starfield; no enemies spawn.
    world.step(STEP, 0, 0, false, true);
    return;
  }
  if (mode !== SCREEN_PLAY) return;
  const dir = move();
  handleEvents(world.step(STEP, dir.x, dir.y, isFiring(), false));
}

function loop(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  handleActions();
  while (accumulator >= STEP) {
    step();
    accumulator -= STEP;
  }
  render(context, mode, state, best, null, announce, now);
  window.__game = { mode, state, world };
  if (shot) window.__shotReady = true;
  requestAnimationFrame(loop);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === SCREEN_PLAY) {
    mode = SCREEN_PAUSED;
    announce('Paused.');
  }
});

window.addEventListener('keydown', (event) => {
  if (event.repeat || event.code !== 'KeyM') return;
  const muted = sfx.toggleMute();
  announce(muted ? 'Sound off.' : 'Sound on.');
});

requestAnimationFrame(loop);
