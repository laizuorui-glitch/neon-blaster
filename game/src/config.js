// Neon Blaster — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 440,
  /** Seconds between shots (rapid power-up shortens it). */
  fireInterval: 0.13,
  fireIntervalRapid: 0.07,
  bulletSpeed: 760,
  invulnerable: 1.6,
};

export const LIVES = 3;

/** A wave is this many enemies plus this many per wave number. */
export const WAVE = { base: 6, perWave: 2, breather: 2.5 };

export const ENEMY = {
  drone: { hp: 1, speed: 150, score: 100, radius: 16, shoot: false },
  weaver: { hp: 1, speed: 190, score: 150, radius: 16, shoot: false },
  tank: { hp: 3, speed: 90, score: 300, radius: 24, shoot: true },
  /** Extra speed per wave, and how often a tank fires (seconds). */
  speedPerWave: 12,
  shootInterval: 2.2,
  bulletSpeed: 280,
};

/** Seconds between enemy spawns inside a wave; waves get denser. */
export const SPAWN = { interval: 0.9, minInterval: 0.35, scale: 0.94 };

/** Kills chained inside this window raise the combo multiplier (max x5). */
export const COMBO_WINDOW = 2.5;
export const COMBO_MAX = 5;

/** Chance a kill drops a power-up; each power-up lasts this long. */
export const POWERUP = { dropChance: 0.14, duration: 12, fallSpeed: 110 };

/** How many entities can exist at once; pools are allocated once. */
export const POOL = { enemies: 48, bullets: 64, ebullets: 64, powerups: 12, particles: 160, floats: 24, stars: 90 };

export const PALETTE = {
  backdrop: '#05060f',
  star1: '#ffffff',
  star2: '#9db4ff',
  star3: '#ffd166',
  player: '#4de8ff',
  playerCore: '#e8feff',
  bullet: '#aef3ff',
  ebullet: '#ff5d73',
  drone: '#ff5d73',
  weaver: '#c77dff',
  tank: '#ff9f1c',
  powerSpread: '#4de8ff',
  powerRapid: '#ffd166',
  powerShield: '#7dff8a',
  panel: '#12162b',
  text: '#eef1f5',
  muted: '#8b93a3',
  coin: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-blaster.best';
