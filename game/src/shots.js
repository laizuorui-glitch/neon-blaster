// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (chase the nearest enemy, dodge incoming
// fire, hold the trigger), so the frame is what a short game really looks
// like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 35;
const END_LIMIT_SECONDS = 400;

function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (!e.active) continue;
    const d = Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function nearestBullet(state) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.ebullets) {
    if (!b.active) continue;
    if (b.y > state.player.y) continue;
    const d = state.player.y - b.y;
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

/** Chase the nearest enemy and sidestep incoming fire. */
function playPilot(state) {
  const p = state.player;
  let mx = 0;
  let my = 0;
  const bullet = nearestBullet(state);
  if (bullet && state.player.y - bullet.y < 140 && Math.abs(bullet.x - p.x) < 70) {
    mx = bullet.x < p.x ? 1 : -1;
  } else {
    const e = nearestEnemy(state);
    if (e) {
      mx = e.x > p.x + 8 ? 1 : e.x < p.x - 8 ? -1 : 0;
      if (e.y > FIELD.height * 0.55) my = -0.5;
    }
  }
  if (p.y > FIELD.height - 80) my = Math.min(my, 0);
  return { mx, my };
}

/** The end scene's pilot flies into danger on purpose, so the run ends. */
function endPilot(state) {
  const p = state.player;
  const e = nearestEnemy(state);
  if (!e) return { mx: 0, my: 0 };
  return {
    mx: e.x > p.x + 8 ? 1 : e.x < p.x - 8 ? -1 : 0,
    my: e.y > p.y + 8 ? 1 : e.y < p.y - 8 ? -1 : 0,
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, 0, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const pilot = name === 'end' ? endPilot : playPilot;
  let over = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    const { mx, my } = pilot(world.state);
    const events = world.step(STEP, mx, my, name === 'play', false);
    if (events & EVENT_OVER) { over = true; break; }
  }
  if (over) return { screen: SCREEN_OVER, best: world.state.score };
  return { screen: SCREEN_PLAY, best: world.state.score };
}
