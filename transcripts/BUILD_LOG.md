# Neon Blaster — build log

Entry for the make.fun bounty `best-arcade-game-20261201-2000`
("Make the best arcade game", $100 pool, deadline 2026-12-03 04:00 Beijing).

## What it is

A tiny original arcade space shooter, hand-written canvas, zero external
assets: fly the ship, blast drones, weavers and gun-tanks in waves, chain
kills for a combo multiplier up to x5, grab spread-shot / rapid-fire /
shield power-ups. Three lives, then the run ends and the best score is
kept (localStorage). Synthesized WebAudio sounds, keyboard + mouse
controls, pause, mute.

## Files (all game code written fresh in this session)

- `game/src/config.js` — tuning numbers, enemy table, palette
- `game/src/world.js` — rules and state (ship, bullets, enemies, waves, combo)
- `game/src/render.js` — all drawing (starfield, ships, HUD, panels);
  also sizes the canvas backing store (`resizeCanvas`) and owns the view
- `game/src/input.js` — keyboard + pointer; clicks mapped through the
  renderer's view so they land on the drawn field
- `game/src/audio.js` — synthesized sound effects, mute
- `game/src/main.js` — fixed-step loop, screens, `?seed=` / `?shot=` staging
- `game/src/shots.js` — screenshot scenes with a deterministic autopilot
- `game/src/random.js` — seeded RNG (from the kit starter)
- `game/index.html`, `serve.ts`, `vendor/makefun-game.ts`, `LICENSE` — kit files
- `main.ts` — entry program: copies game/ + screenshots/ to the output dir
  and writes dossier.json (fresh compact version of the kit contract)
- `package.json`, `scripts/smoke.mjs`, `scripts/shots.mjs`, `shots.json`
- `screenshots/1-start.jpg`, `2-play.jpg`, `3-end.jpg` (38/19/26 KiB)

## Verification (2026-12-02, headless Chromium)

- `npm run smoke` — 11/11 PASS: title, start, movement, firing, kill,
  power-up, hit costs a life, wave-clear bonus, next wave, game over,
  Space restart. No page errors.
- `npm run shots` — 3 JPEGs, each under the 256 KiB cap; play frame visually
  checked (HUD, combo, shielded ship, starfield, power-up all render).
- `npm run dossier` — dossier.json builds.
- One real bug found and fixed during verification: the canvas backing
  store was never sized (render drew 1280x720 onto the default 300x150),
  so the first play screenshot showed only a zoomed corner. Fixed by
  adding `resizeCanvas` in render.js (same pattern as the gardening game).

## Run it

```sh
python3 -m http.server 8000 --directory game
```

Open http://localhost:8000. WASD / arrows to fly, hold Space to shoot,
P to pause, M to mute.
