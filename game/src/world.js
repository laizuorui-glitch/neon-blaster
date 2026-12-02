// Neon Blaster rules and state, with no drawing and no browser in it:
// the ship, its bullets, three kinds of enemy, their bullets, power-ups,
// waves, the combo multiplier, score and lives. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.
import { COMBO_MAX, COMBO_WINDOW, ENEMY, FIELD, LIVES, PLAYER, POOL, POWERUP, SPAWN, WAVE } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_WAVE = 4;
export const EVENT_OVER = 8;
export const EVENT_POWER = 16;

export const KIND_DRONE = 0;
export const KIND_WEAVER = 1;
export const KIND_TANK = 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height - 90, radius: PLAYER.radius,
    invulnerable: 0, fireTimer: 0, spread: 0, rapid: 0, shield: false,
  };
  const enemies = [];
  for (let i = 0; i < POOL.enemies; i += 1) {
    enemies.push({ active: false, kind: KIND_DRONE, x: 0, y: 0, hp: 1, maxHp: 1, speed: 0, t: 0, shootTimer: 0, radius: 16 });
  }
  const bullets = [];
  for (let i = 0; i < POOL.bullets; i += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0 });
  const ebullets = [];
  for (let i = 0; i < POOL.ebullets; i += 1) ebullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0 });
  const powerups = [];
  for (let i = 0; i < POOL.powerups; i += 1) powerups.push({ active: false, kind: 'S', x: 0, y: 0 });
  const particles = [];
  for (let i = 0; i < POOL.particles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, color: '#fff', size: 3 });
  }
  const floats = [];
  for (let i = 0; i < POOL.floats; i += 1) floats.push({ active: false, x: 0, y: 0, text: '', life: 0, max: 1, color: '#fff' });
  const stars = [];
  for (let i = 0; i < POOL.stars; i += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, layer: 1 + Math.floor(random() * 3), size: 1 + random() * 2 });
  }
  const state = {
    player, enemies, bullets, ebullets, powerups, particles, floats, stars,
    score: 0, lives: LIVES, wave: 1, combo: 1, comboTimer: 0,
    kills: 0, toSpawn: 0, spawnTimer: 0, breather: 0, shake: 0,
    stats: { kills: 0, shots: 0, powerups: 0 },
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height - 90;
    player.invulnerable = 0;
    player.fireTimer = 0;
    player.spread = 0;
    player.rapid = 0;
    player.shield = false;
    for (const e of enemies) e.active = false;
    for (const b of bullets) b.active = false;
    for (const b of ebullets) b.active = false;
    for (const p of powerups) p.active = false;
    for (const p of particles) p.active = false;
    for (const f of floats) f.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.kills = 0;
    state.toSpawn = WAVE.base + WAVE.perWave;
    state.spawnTimer = 0.6;
    state.breather = 0;
    state.shake = 0;
    state.stats.kills = 0;
    state.stats.shots = 0;
    state.stats.powerups = 0;
  }

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      const a = random() * Math.PI * 2;
      const sp = (speed || 120) * (0.4 + random() * 0.8);
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp;
      p.max = 0.35 + random() * 0.4;
      p.life = p.max;
      p.color = color;
      p.size = 2 + random() * 3;
      made += 1;
    }
  }

  function floatText(x, y, text, color) {
    for (const f of floats) {
      if (f.active) continue;
      f.active = true;
      f.x = x;
      f.y = y;
      f.text = text;
      f.max = 1.0;
      f.life = f.max;
      f.color = color;
      return;
    }
  }

  function pickKind() {
    const roll = random();
    if (state.wave >= 3 && roll < 0.2) return KIND_TANK;
    if (state.wave >= 2 && roll < 0.55) return KIND_WEAVER;
    return KIND_DRONE;
  }

  function spawnEnemy() {
    const e = free(enemies);
    if (!e) return;
    const kind = pickKind();
    const cfg = kind === KIND_TANK ? ENEMY.tank : kind === KIND_WEAVER ? ENEMY.weaver : ENEMY.drone;
    e.active = true;
    e.kind = kind;
    e.x = 40 + random() * (FIELD.width - 80);
    e.y = -40;
    e.hp = cfg.hp;
    e.maxHp = cfg.hp;
    e.speed = cfg.speed + ENEMY.speedPerWave * (state.wave - 1) + random() * 30;
    e.t = random() * 10;
    e.shootTimer = 1 + random() * 1.5;
    e.radius = cfg.radius;
  }

  function fireBullet() {
    const spread = player.spread > 0;
    const angles = spread ? [-0.16, 0, 0.16] : [0];
    for (const a of angles) {
      const b = free(bullets);
      if (!b) return;
      b.active = true;
      b.x = player.x;
      b.y = player.y - 20;
      b.vx = Math.sin(a) * PLAYER.bulletSpeed;
      b.vy = -Math.cos(a) * PLAYER.bulletSpeed;
    }
    state.stats.shots += angles.length;
  }

  function dropPowerup(x, y) {
    if (random() > POWERUP.dropChance) return;
    const p = free(powerups);
    if (!p) return;
    p.active = true;
    p.kind = ['S', 'R', 'H'][Math.floor(random() * 3)];
    p.x = x;
    p.y = y;
  }

  function killEnemy(e, events) {
    e.active = false;
    const cfg = e.kind === KIND_TANK ? ENEMY.tank : e.kind === KIND_WEAVER ? ENEMY.weaver : ENEMY.drone;
    const gained = cfg.score * state.combo;
    state.score += gained;
    state.kills += 1;
    state.stats.kills += 1;
    state.combo = Math.min(COMBO_MAX, state.combo + 1);
    state.comboTimer = COMBO_WINDOW;
    const color = e.kind === KIND_TANK ? ENEMY.tank : e.kind === KIND_WEAVER ? '#c77dff' : '#ff5d73';
    burst(e.x, e.y, color, e.kind === KIND_TANK ? 22 : 12, 180);
    floatText(e.x, e.y - 10, `+${gained}`, '#f2c94c');
    dropPowerup(e.x, e.y);
    return events | EVENT_KILL;
  }

  function hitPlayer(events) {
    if (player.invulnerable > 0) return events;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = 1.0;
      burst(player.x, player.y, '#7dff8a', 14, 160);
      return events | EVENT_HIT;
    }
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    player.spread = 0;
    player.rapid = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.shake = 0.35;
    burst(player.x, player.y, '#4de8ff', 26, 220);
    if (state.lives <= 0) return events | EVENT_OVER;
    return events | EVENT_HIT;
  }

  function step(dt, mx, my, firing, harmless) {
    let events = 0;
    // The ship.
    player.x = clamp(player.x + mx * PLAYER.speed * dt, 24, FIELD.width - 24);
    player.y = clamp(player.y + my * PLAYER.speed * dt, FIELD.height * 0.45, FIELD.height - 30);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.spread > 0) player.spread = Math.max(0, player.spread - dt);
    if (player.rapid > 0) player.rapid = Math.max(0, player.rapid - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // Firing.
    player.fireTimer -= dt;
    if (firing && player.fireTimer <= 0 && !harmless) {
      fireBullet();
      player.fireTimer = player.rapid > 0 ? PLAYER.fireIntervalRapid : PLAYER.fireInterval;
    }

    // Starfield drift.
    for (const s of stars) {
      s.y += (14 + s.layer * 22) * dt;
      if (s.y > FIELD.height) {
        s.y = -4;
        s.x = random() * FIELD.width;
      }
    }

    // Waves and spawning.
    if (!harmless) {
      if (state.breather > 0) {
        state.breather -= dt;
        if (state.breather <= 0) {
          state.wave += 1;
          state.toSpawn = WAVE.base + WAVE.perWave * state.wave;
          state.spawnTimer = 0.5;
          events |= EVENT_WAVE;
        }
      } else if (state.toSpawn > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnEnemy();
          state.toSpawn -= 1;
          const interval = Math.max(SPAWN.minInterval, SPAWN.interval * SPAWN.scale ** (state.wave - 1));
          state.spawnTimer = interval + random() * 0.3;
        }
      } else if (!enemies.some((e) => e.active)) {
        // Wave cleared: bonus and a breather before the next.
        state.score += 100 * state.wave;
        floatText(player.x, player.y - 60, `WAVE ${state.wave} CLEAR +${100 * state.wave}`, '#7dff8a');
        state.breather = WAVE.breather;
      }
    }

    // Enemies.
    for (const e of enemies) {
      if (!e.active) continue;
      e.t += dt;
      if (e.kind === KIND_WEAVER) {
        e.y += e.speed * dt;
        e.x += Math.sin(e.t * 3.2) * 170 * dt;
      } else {
        e.y += e.speed * dt;
      }
      if (e.y > FIELD.height + 50) { e.active = false; continue; }
      const cfg = e.kind === KIND_TANK ? ENEMY.tank : null;
      if (cfg && cfg.shoot && !harmless) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = ENEMY.shootInterval + random() * 0.8;
          const b = free(ebullets);
          if (b) {
            const dx = player.x - e.x;
            const dy = player.y - e.y;
            const len = Math.hypot(dx, dy) || 1;
            b.active = true;
            b.x = e.x;
            b.y = e.y + e.radius;
            b.vx = (dx / len) * ENEMY.bulletSpeed;
            b.vy = (dy / len) * ENEMY.bulletSpeed;
          }
        }
      }
      // Ram the player.
      if (!harmless && player.invulnerable === 0) {
        const dx = e.x - player.x;
        const dy = e.y - player.y;
        if (dx * dx + dy * dy < (e.radius + player.radius) * (e.radius + player.radius)) {
          events = killEnemy(e, events);
          events = hitPlayer(events);
          if (events & EVENT_OVER) return events;
          continue;
        }
      }
    }

    // Player bullets.
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) { b.active = false; continue; }
      for (const e of enemies) {
        if (!e.active) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        if (dx * dx + dy * dy < (e.radius + 6) * (e.radius + 6)) {
          b.active = false;
          e.hp -= 1;
          burst(b.x, b.y, '#aef3ff', 3, 80);
          if (e.hp <= 0) events = killEnemy(e, events);
          break;
        }
      }
    }

    // Enemy bullets.
    for (const b of ebullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.y > FIELD.height + 20 || b.x < -20 || b.x > FIELD.width + 20) { b.active = false; continue; }
      if (!harmless && player.invulnerable === 0) {
        const dx = b.x - player.x;
        const dy = b.y - player.y;
        if (dx * dx + dy * dy < (player.radius + 5) * (player.radius + 5)) {
          b.active = false;
          events = hitPlayer(events);
          if (events & EVENT_OVER) return events;
        }
      }
    }

    // Power-ups.
    for (const p of powerups) {
      if (!p.active) continue;
      p.y += POWERUP.fallSpeed * dt;
      if (p.y > FIELD.height + 20) { p.active = false; continue; }
      const dx = p.x - player.x;
      const dy = p.y - player.y;
      if (dx * dx + dy * dy < (player.radius + 16) * (player.radius + 16)) {
        p.active = false;
        state.stats.powerups += 1;
        if (p.kind === 'S') player.spread = POWERUP.duration;
        else if (p.kind === 'R') player.rapid = POWERUP.duration;
        else player.shield = true;
        floatText(player.x, player.y - 40, p.kind === 'S' ? 'SPREAD!' : p.kind === 'R' ? 'RAPID!' : 'SHIELD!', '#7dff8a');
        events |= EVENT_POWER;
      }
    }

    // Particles and floats.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    for (const f of floats) {
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) f.active = false;
      else f.y -= 30 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
