export const SPRITE_NAMES = [
  'flash_0', 'flash_1', 'spark', 'slash_0', 'slash_1', 'splash',
  'boom_0', 'boom_1', 'boom_2', 'boom_3', 'boom_4',
  'smoke', 'fire_0', 'fire_1', 'bang', 'puff',
] as const;

export type SpriteName = (typeof SPRITE_NAMES)[number];

const SIZE = 16;
const C = (SIZE - 1) / 2; // the centre lies between pixels 7 and 8

const BIG = 48;
const BC = (BIG - 1) / 2;

const blank = (size = SIZE): string[][] => Array.from({ length: size }, () => Array<string>(size).fill('.'));
const join = (g: string[][]): string[] => g.map((r) => r.join(''));

/** A fixed pseudo-random number in [0, 1) for a pixel, so the ragged shapes are the same every time. */
function noise(x: number, y: number, seed: number): number {
  let h = Math.imul(x * 374761393 + y * 668265263 + seed * 2246822519, 1);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Noise that changes smoothly over about `cell` pixels, so smoke comes out in clumps instead of static. */
function smooth(x: number, y: number, seed: number, cell = 4): number {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const fx = x / cell - gx;
  const fy = y / cell - gy;
  const top = noise(gx, gy, seed) * (1 - fx) + noise(gx + 1, gy, seed) * fx;
  const bottom = noise(gx, gy + 1, seed) * (1 - fx) + noise(gx + 1, gy + 1, seed) * fx;
  return top * (1 - fy) + bottom * fy;
}

/** How far a ragged blob reaches at angle `a`: 1 on average, wobbling by up to `amount`. */
function wobble(a: number, seed: number, amount: number): number {
  return 1 + amount * (0.5 * Math.sin(3 * a + seed) + 0.3 * Math.sin(5 * a + seed * 1.7) + 0.2 * Math.sin(8 * a + seed * 2.3));
}

/** A dark outline `k` around every shape (4 neighbours), as the soldiers have. */
function outlined(grid: string[][]): string[] {
  const out = grid.map((r) => [...r]);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (grid[y][x] !== '.') continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (grid[y + dy]?.[x + dx] ?? '.') !== '.')) out[y][x] = 'k';
    }
  }
  return out.map((r) => r.join(''));
}

/** A muzzle flash, no outline: a white core, a yellow glow and uneven orange spikes; the second frame is smaller and cooler. */
function flashRows(big: boolean): string[] {
  const g = blank();
  const glow = big ? 2.6 : 1.8;
  const reach = big ? 7 : 4.5;
  const seed = big ? 1 : 2;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const r = Math.hypot(x - C, y - C);
      const a = Math.atan2(y - C, x - C);
      // eight spikes of uneven length, a little off the axes
      const spike = Math.max(0, Math.cos(4 * (a + 0.2 * seed))) ** 8 * (0.55 + 0.45 * noise(Math.round(a * 4), seed, 7));
      const edge = glow * wobble(a, seed, 0.35) + (reach - glow) * spike;
      const t = r / edge;
      if (t > 1) continue;
      if (big) g[y][x] = t < 0.35 ? 'f' : t < 0.7 ? 'y' : 'o';
      else g[y][x] = t < 0.3 ? 'f' : t < 0.6 ? 'y' : 'o';
    }
  }
  return join(g);
}

/** A hit spark, no outline: a white-hot centre and five short streaks flying off at uneven angles. */
function sparkRows(): string[] {
  const g = blank();
  for (const [x, y] of [[7, 7], [8, 7], [7, 8], [8, 8]]) g[y][x] = 'f';
  [0.3, 1.5, 2.6, 3.9, 5.1].forEach((a, i) => {
    const length = 4 + Math.round(noise(i, 3, 11) * 3);
    for (let d = 1; d <= length; d++) {
      const x = Math.round(C + Math.cos(a) * d);
      const y = Math.round(C + Math.sin(a) * d);
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
      g[y][x] = d <= 1 ? 'f' : d < length - 1 ? 'y' : 'o';
    }
  });
  return join(g);
}

function slashRows(frame: number): string[] {
  const g = blank();
  const length = frame === 0 ? 8 : 11;
  for (let i = 0; i < length; i++) {
    const x = 13 - i;
    const y = 2 + i;
    g[y][x] = 'f';
    g[y][x + 1] = frame === 0 ? 'f' : 'C';
  }
  return outlined(g);
}

/** Blood: a dark red blob with bright red flecks. */
const SPLASH_BODY = [
  '................',
  '................',
  '................',
  '......uuuu......',
  '....uuuuuuuu....',
  '...uuuRuuuuuu...',
  '..uuuuuuuuRuuu..',
  '..uRuuuuuuuuuu..',
  '..uuuuuRuuuuuu..',
  '...uuuuuuuuuu...',
  '....uuuuuuuu....',
  '......uuuu......',
  '................',
  '................',
  '................',
  '................',
];

/**
 * An explosion frame at 1:1 pixels on 48x48 (three tiles), no outline: a white flash, a ragged fireball with flying
 * debris, the fire going dark inside smoke, then smoke rising and thinning.
 */
function boomRows(frame: number): string[] {
  const g = blank(BIG);
  const radius = [8, 15, 18, 19, 20][frame];
  const rise = [0, 0, 2, 5, 9][frame]; // the cloud drifts up
  for (let y = 0; y < BIG; y++) {
    for (let x = 0; x < BIG; x++) {
      const dx = x - BC;
      const dy = y - BC + rise;
      const a = Math.atan2(dy, dx);
      const t = Math.hypot(dx, dy) / (radius * wobble(a, frame + 3, 0.3)) + (noise(x, y, frame) - 0.5) * 0.16;
      if (t > 1) continue;
      const n = smooth(x, y, frame + 20);
      if (frame === 0) g[y][x] = t < 0.5 ? 'f' : t < 0.85 ? 'y' : 'o';
      else if (frame === 1) g[y][x] = t < 0.28 ? 'f' : t < 0.55 ? 'y' : t < 0.8 ? 'o' : 'R';
      else if (frame === 2) g[y][x] = t < 0.2 ? 'y' : t < 0.45 ? 'o' : t < 0.65 ? 'R' : t < 0.82 ? 'M' : n < 0.5 ? 'K' : 'v';
      else if (frame === 3) g[y][x] = t < 0.25 && n < 0.35 ? 'o' : n < 0.04 ? 'R' : t > 0.75 ? (n < 0.6 ? 'K' : 'v') : n < 0.45 ? 'v' : 'K';
      else if (n < 0.75 - t * 0.6) g[y][x] = n < 0.25 ? 'w' : n < 0.5 ? 'v' : 'K'; // thinning wisps
    }
  }
  if (frame === 1 || frame === 2) {
    // debris flung past the fireball
    for (let i = 0; i < 18; i++) {
      const a = noise(i, frame, 31) * Math.PI * 2;
      const d = radius + 2 + noise(i, frame, 37) * (BC - radius - 2);
      const x = Math.round(BC + Math.cos(a) * d);
      const y = Math.round(BC + Math.sin(a) * d - rise);
      if (x >= 0 && y >= 0 && x < BIG && y < BIG) g[y][x] = frame === 1 ? (i % 3 === 0 ? 'y' : 'o') : i % 2 ? 'o' : 'M';
    }
  }
  return join(g);
}

/** A smoke grenade bursting, 48x48 at 1:1, no outline: overlapping grey puffs, lighter on top. */
function puffRows(): string[] {
  const g = blank(BIG);
  const puffs = Array.from({ length: 7 }, (_, i) => ({
    x: BC + (noise(i, 1, 41) - 0.5) * 22,
    y: BC + (noise(i, 2, 43) - 0.5) * 18,
    r: 7 + noise(i, 3, 47) * 6,
  }));
  for (let y = 0; y < BIG; y++) {
    for (let x = 0; x < BIG; x++) {
      const inside = puffs.some((p) => Math.hypot(x - p.x, y - p.y) / p.r + (noise(x, y, 50) - 0.5) * 0.2 <= 1);
      if (!inside) continue;
      const lit = puffs.some((p) => Math.hypot(x - p.x + 2, y - p.y + 3) / p.r < 0.55); // the upper-left of each puff
      g[y][x] = lit ? 'W' : smooth(x, y, 51) < 0.55 ? 'w' : 'v';
    }
  }
  return join(g);
}

/** A puff of smoke: grey blobs, light on top. */
function smokeRows(): string[] {
  const g = blank();
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const t = Math.hypot(x - C, y - C) + Math.sin(x * 1.7 + y * 0.9) * 1.6;
    if (t < 7.2) g[y][x] = t < 4 && (x + y) % 3 === 0 ? 'W' : t < 5.5 ? 'w' : 'v';
  }
  return g.map((r) => r.join(''));
}

/** Flames: a yellow core, orange body and red tips; the second frame leans the other way. */
function fireRows(frame: number): string[] {
  const g = blank();
  for (let x = 2; x < 14; x++) {
    const top = 5 + Math.round(3 * Math.abs(Math.sin(x * 0.9 + frame * 1.6)));
    for (let y = top; y < 15; y++) g[y][x] = y < top + 2 ? 'R' : y < top + 5 ? 'o' : 'y';
  }
  return g.map((r) => r.join(''));
}

/** A flashbang burst, 48x48 at 1:1, no outline: a white core in a pale blue glow, with thin uneven rays. */
function bangRows(): string[] {
  const g = blank(BIG);
  for (let y = 0; y < BIG; y++) {
    for (let x = 0; x < BIG; x++) {
      const r = Math.hypot(x - BC, y - BC);
      const a = Math.atan2(y - BC, x - BC);
      const ray = Math.max(0, Math.cos(6 * (a + 0.15))) ** 24 * (0.6 + 0.4 * noise(Math.round(a * 6), 0, 61));
      const glow = 9 * wobble(a, 5, 0.25);
      if (r < 4.5 * wobble(a, 6, 0.2)) g[y][x] = 'f';
      else if (r < glow) g[y][x] = noise(x, y, 62) < 0.15 ? 'f' : 'C';
      else if (r < glow + 14 * ray) g[y][x] = r < glow + 6 ? 'f' : 'C';
    }
  }
  return join(g);
}

export const SPRITE_ROWS: Record<SpriteName, string[]> = {
  flash_0: flashRows(true),
  flash_1: flashRows(false),
  spark: sparkRows(),
  slash_0: slashRows(0),
  slash_1: slashRows(1),
  splash: outlined(SPLASH_BODY.map((r) => [...r])),
  boom_0: boomRows(0),
  boom_1: boomRows(1),
  boom_2: boomRows(2),
  boom_3: boomRows(3),
  boom_4: boomRows(4),
  smoke: smokeRows(),
  fire_0: fireRows(0),
  fire_1: fireRows(1),
  bang: bangRows(),
  puff: puffRows(),
};
