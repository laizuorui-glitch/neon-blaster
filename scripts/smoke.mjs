// Gameplay smoke test: play the real game with synthetic input and assert
// the mechanics work (move, shoot, kill, combo, power-up, hit, wave clear,
// game over, restart). Usage: node scripts/smoke.mjs
import { chromium } from 'playwright-core';
import http from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const gameDir = path.resolve(here, '..', 'game');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
  const fp = path.join(gameDir, p === '' ? 'index.html' : p);
  if (!fp.startsWith(gameDir) || !existsSync(fp)) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(fp)] || 'application/octet-stream' });
  createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const exe = path.join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const state = () => page.evaluate(() => {
  const g = window.__game;
  const s = g.state;
  return {
    mode: g.mode, x: Math.round(s.player.x), y: Math.round(s.player.y),
    score: s.score, lives: s.lives, wave: s.wave, combo: s.combo,
    breather: s.breather, toSpawn: s.toSpawn,
    spread: s.player.spread, shield: s.player.shield,
    enemies: s.enemies.filter((e) => e.active).length,
    stats: { ...s.stats },
  };
});
const check = (name, ok) => console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);

await page.goto(`http://127.0.0.1:${port}/?seed=11`);
await page.waitForTimeout(800);
check('title screen shows', (await state()).mode === 0);
await page.keyboard.press('Space'); // start
await page.waitForTimeout(300);
check('Space starts the game', (await state()).mode === 1);

// Move: hold D for 1s, the ship should travel east.
const s0 = await state();
await page.keyboard.down('KeyD');
await page.waitForTimeout(1000);
await page.keyboard.up('KeyD');
const s1 = await state();
check(`movement (x ${s0.x} -> ${s1.x})`, s1.x > s0.x + 100);

// Shoot: hold Space for 1s; shots should be counted.
await page.keyboard.down('Space');
await page.waitForTimeout(1000);
await page.keyboard.up('Space');
const s2 = await state();
check(`firing (shots ${s2.stats.shots})`, s2.stats.shots > 0);

// Kill: park a drone right in the ship's line of fire and keep shooting.
await page.evaluate(() => {
  const g = window.__game;
  const e = g.state.enemies.find((en) => !en.active);
  e.active = true; e.kind = 0; e.x = g.state.player.x; e.y = g.state.player.y - 200;
  e.hp = 1; e.maxHp = 1; e.speed = 0; e.t = 0; e.radius = 16;
  g.state.player.invulnerable = 0;
});
await page.keyboard.down('Space');
await page.waitForTimeout(1200);
await page.keyboard.up('Space');
const s3 = await state();
check(`kill (kills ${s3.stats.kills}, score ${s3.score}, combo x${s3.combo})`, s3.stats.kills >= 1 && s3.score > 0);

// Power-up: drop a spread shot on the ship; it should be collected.
await page.evaluate(() => {
  const g = window.__game;
  const p = g.state.powerups.find((pu) => !pu.active);
  p.active = true; p.kind = 'S'; p.x = g.state.player.x; p.y = g.state.player.y;
});
await page.waitForTimeout(400);
const s4 = await state();
check(`power-up collected (spread ${s4.spread.toFixed(1)}s, powerups ${s4.stats.powerups})`, s4.spread > 0 && s4.stats.powerups >= 1);

// Hit: put an enemy bullet on the ship; a life should be lost.
const livesBefore = s4.lives;
await page.evaluate(() => {
  const g = window.__game;
  g.state.player.invulnerable = 0;
  g.state.player.shield = false;
  const b = g.state.ebullets.find((eb) => !eb.active);
  b.active = true; b.x = g.state.player.x; b.y = g.state.player.y - 10; b.vx = 0; b.vy = 280;
});
await page.waitForTimeout(400);
const s5 = await state();
check(`hit costs a life (${livesBefore} -> ${s5.lives})`, s5.lives === livesBefore - 1);

// Wave clear: stop spawning, clear the field, the bonus should land.
const scoreBefore = (await state()).score;
await page.evaluate(() => {
  const g = window.__game;
  g.state.toSpawn = 0;
  for (const e of g.state.enemies) e.active = false;
  g.state.player.invulnerable = 2;
});
await page.waitForTimeout(1000);
const s6 = await state();
check(`wave clear bonus (score ${scoreBefore} -> ${s6.score}, breather ${s6.breather.toFixed(1)}s)`, s6.score > scoreBefore && s6.breather > 0);
await page.waitForTimeout(3000);
const s6b = await state();
check(`next wave starts (wave ${s6b.wave})`, s6b.wave === 2);

// Game over: one life left, one bullet on the ship.
await page.evaluate(() => {
  const g = window.__game;
  g.state.lives = 1;
  g.state.player.invulnerable = 0;
  g.state.player.shield = false;
  const b = g.state.ebullets.find((eb) => !eb.active);
  b.active = true; b.x = g.state.player.x; b.y = g.state.player.y - 10; b.vx = 0; b.vy = 280;
});
await page.waitForTimeout(500);
check('last life lost -> game over screen', (await state()).mode === 3);

// Restart with Space into a fresh game.
await page.keyboard.press('Space');
await page.waitForTimeout(300);
const s7 = await state();
check(`Space restarts (mode ${s7.mode}, lives ${s7.lives}, score ${s7.score})`, s7.mode === 1 && s7.lives === 3 && s7.score === 0);

await browser.close();
server.close();
if (errors.length) { console.error('ERRORS:', errors); process.exitCode = 1; }
else console.log('smoke done, no page errors');
