// Neon Blaster drawing: starfield, neon ships, bullets, particles and the
// HUD and panels. Only drawing: it reads state, moves nothing.
import { COMBO_MAX, FIELD, FONT, LIVES, PALETTE } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

/** The view the scene is drawn with: scale and offset in backing-store pixels. */
export const view = { scale: 1, x: 0, y: 0 };

/** Size the canvas backing store to the window and fit the field inside it. */
export function resizeCanvas(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(window.innerWidth * ratio);
  const height = Math.round(window.innerHeight * ratio);
  canvas.width = width;
  canvas.height = height;
  view.scale = Math.min(width / FIELD.width, height / FIELD.height);
  view.x = (width - FIELD.width * view.scale) / 2;
  view.y = (height - FIELD.height * view.scale) / 2;
}

function text(context, s, x, y, size, color, align, weight) {
  context.font = `${weight || 400} ${size}px ${FONT}`;
  context.textAlign = align || 'left';
  context.textBaseline = 'alphabetic';
  context.fillStyle = color;
  context.fillText(s, x, y);
}

function circle(context, x, y, r, color) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.fill();
}

function ship(context, x, y, blink) {
  // A small arrow-shaped fighter, cyan hull with a white core.
  context.save();
  context.translate(x, y);
  if (blink) context.globalAlpha = 0.35 + 0.3 * Math.sin(Date.now() / 70);
  context.fillStyle = PALETTE.player;
  context.beginPath();
  context.moveTo(0, -20);
  context.lineTo(13, 12);
  context.lineTo(5, 8);
  context.lineTo(0, 14);
  context.lineTo(-5, 8);
  context.lineTo(-13, 12);
  context.closePath();
  context.fill();
  context.fillStyle = PALETTE.playerCore;
  context.beginPath();
  context.moveTo(0, -12);
  context.lineTo(4, 6);
  context.lineTo(-4, 6);
  context.closePath();
  context.fill();
  // Engine flame.
  const flame = 8 + 4 * Math.sin(Date.now() / 40);
  context.fillStyle = '#ffb703';
  context.beginPath();
  context.moveTo(-4, 14);
  context.lineTo(0, 14 + flame);
  context.lineTo(4, 14);
  context.closePath();
  context.fill();
  context.restore();
}

function drone(context, e) {
  context.save();
  context.translate(e.x, e.y);
  context.rotate(Math.sin(e.t * 2) * 0.15);
  context.fillStyle = PALETTE.drone;
  context.beginPath();
  context.moveTo(0, 16);
  context.lineTo(14, -8);
  context.lineTo(0, -16);
  context.lineTo(-14, -8);
  context.closePath();
  context.fill();
  circle(context, 0, 0, 5, '#2b0a12');
  context.restore();
}

function weaver(context, e) {
  context.save();
  context.translate(e.x, e.y);
  context.rotate(Math.sin(e.t * 3) * 0.4);
  context.fillStyle = PALETTE.weaver;
  context.beginPath();
  context.moveTo(0, -16);
  context.lineTo(12, 0);
  context.lineTo(0, 16);
  context.lineTo(-12, 0);
  context.closePath();
  context.fill();
  circle(context, 0, 0, 4, '#1d0a2b');
  context.restore();
}

function tank(context, e) {
  context.save();
  context.translate(e.x, e.y);
  context.fillStyle = PALETTE.tank;
  context.fillRect(-22, -16, 44, 32);
  context.fillStyle = '#7a3e00';
  context.fillRect(-14, -10, 28, 20);
  circle(context, 0, 0, 7, '#3d1e00');
  // Health pips.
  for (let i = 0; i < e.maxHp; i += 1) {
    circle(context, -12 + i * 12, -24, 3, i < e.hp ? '#ff5d73' : 'rgba(255,255,255,.25)');
  }
  context.restore();
}

export function render(context, mode, state, best, pausedBy, announce, t) {
  context.save();
  context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  context.clearRect(0, 0, FIELD.width, FIELD.height);
  context.fillStyle = PALETTE.backdrop;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  // Screen shake while the ship is taking hits.
  if (state.shake > 0) {
    const s = state.shake * 18;
    context.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  // Starfield: three layers drifting at different speeds.
  for (const star of state.stars) {
    const color = star.layer === 1 ? PALETTE.star2 : star.layer === 2 ? PALETTE.star1 : PALETTE.star3;
    context.globalAlpha = 0.35 + star.layer * 0.2;
    circle(context, star.x, star.y, star.size, color);
  }
  context.globalAlpha = 1;

  if (mode === SCREEN_TITLE) {
    drawTitle(context, best, t);
    context.restore();
    return;
  }
  drawPowerups(context, state);
  drawEnemies(context, state);
  drawBullets(context, state);
  drawPlayer(context, state);
  drawParticles(context, state);
  drawFloats(context, state);
  drawHud(context, state, best);
  if (mode === SCREEN_PAUSED) drawPanel(context, 'PAUSED', 'Press P or click to resume', best);
  if (mode === SCREEN_OVER) drawGameOver(context, state, best);
  context.restore();
}

function drawTitle(context, best, t) {
  const bob = Math.sin(t / 500) * 8;
  text(context, 'NEON BLASTER', FIELD.width / 2, 250, 84, PALETTE.player, 'center', 800);
  text(context, 'A tiny arcade space shooter', FIELD.width / 2, 300, 24, PALETTE.muted, 'center');
  // A hero ship hovering above the instructions.
  context.save();
  context.translate(FIELD.width / 2, 400 + bob);
  context.scale(2.2, 2.2);
  ship(context, 0, 0, false);
  context.restore();
  text(context, 'WASD / arrows to fly · hold SPACE to shoot · P to pause', FIELD.width / 2, 500, 22, PALETTE.text, 'center');
  text(context, 'Chain kills to raise the combo up to x5. Grab S for spread, R for rapid fire, H for a shield.', FIELD.width / 2, 534, 18, PALETTE.muted, 'center');
  text(context, 'Click or press Space to start', FIELD.width / 2, 590, 24, PALETTE.coin, 'center');
  if (best > 0) text(context, `Best score: ${best}`, FIELD.width / 2, 640, 22, PALETTE.muted, 'center');
}

function drawPlayer(context, state) {
  const p = state.player;
  if (p.shield) {
    context.strokeStyle = 'rgba(125,255,138,.8)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.x, p.y, p.radius + 8, 0, Math.PI * 2);
    context.stroke();
  }
  ship(context, p.x, p.y, p.invulnerable > 0);
}

function drawEnemies(context, state) {
  for (const e of state.enemies) {
    if (!e.active) continue;
    if (e.kind === 0) drone(context, e);
    else if (e.kind === 1) weaver(context, e);
    else tank(context, e);
  }
}

function drawBullets(context, state) {
  context.fillStyle = PALETTE.bullet;
  for (const b of state.bullets) {
    if (!b.active) continue;
    context.fillRect(b.x - 2, b.y - 10, 4, 16);
  }
  for (const b of state.ebullets) {
    if (!b.active) continue;
    circle(context, b.x, b.y, 5, PALETTE.ebullet);
  }
}

function drawPowerups(context, state) {
  for (const p of state.powerups) {
    if (!p.active) continue;
    const color = p.kind === 'S' ? PALETTE.powerSpread : p.kind === 'R' ? PALETTE.powerRapid : PALETTE.powerShield;
    context.save();
    context.translate(p.x, p.y);
    context.rotate(Math.sin(Date.now() / 300 + p.x) * 0.15);
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.strokeRect(-13, -13, 26, 26);
    context.fillStyle = color;
    context.font = `800 18px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(p.kind, 0, 1);
    context.restore();
  }
}

function drawParticles(context, state) {
  for (const p of state.particles) {
    if (!p.active) continue;
    context.globalAlpha = Math.max(0, p.life / p.max);
    circle(context, p.x, p.y, p.size, p.color);
  }
  context.globalAlpha = 1;
}

function drawFloats(context, state) {
  for (const f of state.floats) {
    if (!f.active) continue;
    context.globalAlpha = Math.max(0, f.life / f.max);
    text(context, f.text, f.x, f.y, 20, f.color, 'center', 700);
  }
  context.globalAlpha = 1;
}

function drawHud(context, state, best) {
  context.fillStyle = 'rgba(5,6,15,.55)';
  context.fillRect(0, 0, FIELD.width, 56);
  text(context, `SCORE ${state.score}`, 24, 36, 26, PALETTE.text, 'left', 700);
  if (state.combo > 1) text(context, `COMBO x${state.combo}`, 300, 36, 26, PALETTE.coin, 'left', 800);
  text(context, `WAVE ${state.wave}`, FIELD.width / 2, 36, 26, PALETTE.text, 'center', 700);
  // Lives as little ships.
  for (let i = 0; i < LIVES; i += 1) {
    context.save();
    context.translate(FIELD.width - 220 + i * 30, 28);
    context.scale(0.7, 0.7);
    context.globalAlpha = i < state.lives ? 1 : 0.25;
    ship(context, 0, 0, false);
    context.restore();
  }
  text(context, `BEST ${Math.max(best, state.score)}`, FIELD.width - 24, 36, 20, PALETTE.muted, 'right');
  // Active power-up timers.
  let y = 76;
  if (state.player.spread > 0) { text(context, `SPREAD ${Math.ceil(state.player.spread)}s`, 24, y, 18, PALETTE.powerSpread, 'left', 700); y += 24; }
  if (state.player.rapid > 0) { text(context, `RAPID ${Math.ceil(state.player.rapid)}s`, 24, y, 18, PALETTE.powerRapid, 'left', 700); y += 24; }
  if (state.player.shield) text(context, 'SHIELD', 24, y, 18, PALETTE.powerShield, 'left', 700);
}

function drawPanel(context, title, sub, best) {
  context.fillStyle = 'rgba(5,6,15,.72)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  text(context, title, FIELD.width / 2, FIELD.height / 2 - 20, 64, PALETTE.text, 'center', 800);
  text(context, sub, FIELD.width / 2, FIELD.height / 2 + 30, 24, PALETTE.muted, 'center');
  if (best > 0) text(context, `Best score: ${best}`, FIELD.width / 2, FIELD.height / 2 + 70, 22, PALETTE.muted, 'center');
}

function drawGameOver(context, state, best) {
  context.fillStyle = 'rgba(5,6,15,.72)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  text(context, 'GAME OVER', FIELD.width / 2, 300, 72, PALETTE.drone, 'center', 800);
  text(context, `Score ${state.score} · Wave ${state.wave} · ${state.stats.kills} kills`, FIELD.width / 2, 360, 26, PALETTE.text, 'center');
  const isBest = state.score > 0 && state.score >= best;
  text(context, isBest ? 'New best score!' : `Best score: ${best}`, FIELD.width / 2, 404, 24, isBest ? PALETTE.coin : PALETTE.muted, 'center');
  text(context, 'Press Space or click to fly again', FIELD.width / 2, 470, 24, PALETTE.coin, 'center');
}
