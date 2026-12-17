// Cuts the broodwarden out of creature-sheets.json, the riftstalker, the portal and the egg out of their PNGs, and writes
// src/art/creatures.generated.ts. Run: node scripts/build-creatures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng } from './figures-lib.mjs';

const W = 16;
const H = 32;
const CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&()*+,-/:;<=>?@[]^_{|}~';

// --- the hybrids: four-direction sheets generated on spritelab.dev, saved as palette rows ---

const SHEETS = JSON.parse(readFileSync(new URL('./creature-sheets.json', import.meta.url), 'utf8'));
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** The frame each view takes: the sheet holds front, one side, back, other side. There are no diagonals. */
const FRAME = { s: 0, se: 1, e: 1, ne: 1, n: 2 };

/** One frame as rows of colours, moved down so the feet are on the last row. */
function frame(name, view) {
  const { w, pal, rows } = SHEETS[name];
  const colours = pal.split(' ');
  const out = rows.map((row) => [...row.slice(FRAME[view] * w, (FRAME[view] + 1) * w)].map((c) => (c === '.' ? null : '#' + colours[DIGITS.indexOf(c)])));
  while (out[H - 1].every((p) => p === null)) out.unshift(out.pop());
  return out;
}

// --- the riftstalker: a PixelLab character, five views on a 40 x 40 canvas, shrunk to 32 x 32 ---

const RIFT_W = 32;

/** One view as rows of colours: each 32 x 32 cell takes the commonest colour of the source pixels it covers, and every
 *  edge pixel gets the outline colour back, so the shrink never breaks the outline. */
function riftFrame(view) {
  const { width, height, rgba } = decodePng(readFileSync(new URL(`../art-src/pixellab/riftstalker/${view}.png`, import.meta.url)));
  if (width !== 40 || height !== 40) throw new Error(`riftstalker ${view}: ${width} x ${height}`);
  const k = 40 / RIFT_W;
  const at = (x, y) => (rgba[(y * width + x) * 4 + 3] < 128 ? null : '#' + [0, 1, 2].map((i) => rgba[(y * width + x) * 4 + i].toString(16).padStart(2, '0')).join(''));
  const out = Array.from({ length: RIFT_W }, (_, y) => Array.from({ length: RIFT_W }, (_, x) => {
    const votes = new Map();
    let solid = 0;
    for (let sy = Math.floor(y * k); sy < Math.min(40, Math.ceil((y + 1) * k)); sy++) {
      for (let sx = Math.floor(x * k); sx < Math.min(40, Math.ceil((x + 1) * k)); sx++) {
        const w = (Math.min(sx + 1, (x + 1) * k) - Math.max(sx, x * k)) * (Math.min(sy + 1, (y + 1) * k) - Math.max(sy, y * k));
        const c = at(sx, sy);
        if (c) { solid += w; votes.set(c, (votes.get(c) ?? 0) + w); }
      }
    }
    return solid < 0.5 * k * k ? null : [...votes].sort((a, b) => b[1] - a[1])[0][0];
  }));
  const edge = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !out[y + dy]?.[x + dx]);
  const shaped = out.map((row, y) => row.map((p, x) => (p && edge(x, y) ? '#000205' : p)));
  while (shaped[H - 1].every((p) => p === null)) shaped.unshift(shaped.pop());
  return shaped;
}

// Walk and attack frames are made from the standing one: each pixel is told how far to move.

/** Each pixel looks `by(x, y)` back for its colour, so a move never tears the shape apart. */
function warp(src, by) {
  return src.map((row, y) => row.map((_, x) => {
    const [dx, dy] = by(x, y);
    return src[y - Math.round(dy)]?.[x - Math.round(dx)] ?? null;
  }));
}

/** 0 up to `from`, 1 from `to` on, sliding between: moves fade in across a joint. */
const fade = (v, from, to) => Math.max(0, Math.min(1, (v - from) / (to - from)));

/** Draws `over` on top of `under`. */
const layer = (under, over) => under.map((row, y) => row.map((p, x) => over[y][x] ?? p));
/** Only the pixels `keep` picks. */
const only = (g, keep) => g.map((row, y) => row.map((p, x) => (keep(x, y) ? p : null)));
const darker = (g) => g.map((row) => row.map((p) => p && '#' + [1, 3, 5].map((i) => Math.round(parseInt(p.slice(i, i + 2), 16) * 0.6).toString(16).padStart(2, '0')).join('')));
function put(g, colour, ...at) {
  for (const [x, y] of at) if (g[y]?.[x] !== undefined) g[y][x] = colour;
  return g;
}

/** The caster's flash: a white core in a violet star. */
function flash(g, x, y) {
  put(g, '#8e00f2', [x - 2, y], [x + 2, y], [x, y - 2], [x, y + 2], [x - 1, y - 1], [x + 1, y + 1], [x + 1, y - 1], [x - 1, y + 1]);
  put(g, '#be58f4', [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
  return put(g, '#f8f7f4', [x, y]);
}

const STALKER = {
  // front and back: a knee comes up and the arm on the other side swings
  face(src, pose) {
    if (pose === 'fire') {
      const raised = warp(src, (x, y) => (x >= 22 && y >= 12 && y <= 24 ? [0, -4] : [0, 0]));
      return flash(raised, 26, 5);
    }
    const left = pose === 'step0';
    return warp(src, (x, y) => {
      const mine = (x < 16) === left;
      if (y >= 23) return [mine ? (left ? -1 : 1) : 0, mine ? -2 : 0];
      if ((x < 6 || x > 25) && y >= 14) return [0, mine ? 1 : -1];
      return [0, 1];
    });
  },
  // side and diagonals: the legs of the view become two, the far one darker, striding apart from the hip
  side(src, pose) {
    const HIP = 22;
    const body = only(src, (x, y) => y <= HIP);
    const leg = only(src, (x, y) => y > HIP);
    const stride = (g, way, lift) => warp(g, (x, y) => [way * fade(y, HIP, 30) * 5, lift * fade(y, 24, 29) * -1]);
    if (pose === 'fire') {
      const g = layer(layer(darker(stride(leg, -1, 0)), stride(leg, 1, 0)), warp(body, () => [1, 0]));
      // the wrist blade thrust out in front
      const run = (y) => [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29].map((x) => [x, y]);
      put(g, '#000000', ...run(19), ...run(22));
      put(g, '#d3cdac', ...run(20));
      put(g, '#9b997b', ...run(21));
      return flash(g, 27, 7);
    }
    const way = pose === 'step0' ? 1 : -1;
    return layer(layer(darker(stride(leg, -way, way < 0 ? 0 : 2)), stride(leg, way, way < 0 ? 2 : 0)), warp(body, () => [0, way < 0 ? 0 : 1]));
  },
};

const WARDEN = {
  // front: the claw limbs step in turn under a bobbing head; to attack they rear up and spread
  s(src, pose) {
    if (pose === 'fire') {
      return warp(src, (x, y) => {
        const out = x < 16 ? -1 : 1;
        const limb = fade(Math.abs(x - 15.5), 5, 10);
        return [out * 3 * limb, 1 - 5 * limb * fade(y, 16, 24)];
      });
    }
    const left = pose === 'step0';
    return warp(src, (x, y) => {
      const mine = (x < 16) === left;
      const leg = fade(y, 19, 25);
      return [mine ? (left ? -2 : 2) * leg : 0, mine ? -3 * leg : 1 - leg];
    });
  },
  // side, facing right: hind leg and claw reach and gather in turn; to attack it rears and lunges
  e(src, pose) {
    if (pose === 'fire') {
      // the front of the body rears and thrusts forward, the claws highest; the hind feet stay planted
      return warp(src, (x, y) => {
        const front = fade(x, 6, 24);
        return [3 * front, -4 * front * (1 - fade(y, 27, 31) * (1 - fade(x, 17, 21)))];
      });
    }
    const way = pose === 'step0' ? 1 : -1;
    return warp(src, (x, y) => {
      const leg = fade(y, 19, 26);
      const side = 1 - 2 * fade(x, 13, 19);
      return [way * 2.5 * leg * side, -2 * leg * (way * side > 0 ? 1 : 0) + (way > 0 ? 1 - leg : 0)];
    });
  },
  // back: legs on alternate sides lift and the tail swings; to attack the spine heaves up
  n(src, pose) {
    if (pose === 'fire') return warp(src, (x, y) => [(x < 16 ? -2 : 2) * fade(Math.abs(x - 15.5), 3, 8), -4 * (1 - fade(y, 18, 28))]);
    const way = pose === 'step0' ? 1 : -1;
    return warp(src, (x, y) => {
      const limb = fade(Math.abs(x - 15.5), 3, 7) * (1 - fade(y, 23, 26));
      const mine = (x < 16) === (way > 0);
      return [way * 3 * fade(y, 22, 29), mine ? -2 * limb : limb];
    });
  },
};

/** One view and pose of a hybrid, as a flat row-major list of colours. */
function hybrid(name, view, pose) {
  const src = name === 'riftstalker' ? riftFrame(view) : frame(name, view);
  if (pose === 'stand') return src.flat();
  if (name === 'riftstalker') return (view === 's' || view === 'n' ? STALKER.face(src, pose) : STALKER.side(src, pose)).flat();
  return WARDEN[FRAME[view] === 1 ? 'e' : view](src, pose).flat();
}

// --- the portal and the egg: one 32 x 32 image each, generated on pixellab.ai ---

/** The PNG as rows of colours, moved down so it stands on the last row. */
function still(name) {
  const { width, height, rgba } = decodePng(readFileSync(new URL(`../art-src/pixellab/spawners/${name}.png`, import.meta.url)));
  if (width !== 2 * W || height !== H) throw new Error(`${name}: ${width} x ${height}`);
  const rows = Array.from({ length: H }, (_, y) => Array.from({ length: width }, (_, x) => {
    const [r, g, b, a] = rgba.slice((y * width + x) * 4, (y * width + x) * 4 + 4);
    return a < 128 ? null : '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  }));
  while (rows[H - 1].every((p) => p === null)) rows.unshift(rows.pop());
  return rows.flat();
}

// Their idle loop, four frames made from the still.

const rgb = (p) => [1, 3, 5].map((i) => parseInt(p.slice(i, i + 2), 16));
const scaled = (p, k) => '#' + rgb(p).map((v) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0')).join('');
const grid = (pixels) => Array.from({ length: H }, (_, y) => pixels.slice(y * 2 * W, (y + 1) * 2 * W));

/** Two arms of light turning round the void, a quarter of the way to the next arm each frame. */
function swirl(pixels, f) {
  const hole = pixels.flatMap((p, i) => (p === '#000000' ? [[i % (2 * W), Math.floor(i / (2 * W))]] : [])).filter(([x, y]) => x > 8 && x < 22 && y > 10 && y < 24);
  const [cx, cy] = [0, 1].map((k) => hole.reduce((sum, p) => sum + p[k], 0) / hole.length);
  return pixels.map((p, i) => {
    if (!p || Math.max(...rgb(p)) < 40) return p; // the outline and the void stay
    const [dx, dy] = [(i % (2 * W)) - cx, Math.floor(i / (2 * W)) - cy];
    const wave = Math.sin(2 * Math.atan2(dy, dx) + Math.hypot(dx, dy) * 0.6 - (f * Math.PI) / 2);
    return wave > 0.5 ? scaled(p, 1.35) : wave < -0.5 ? scaled(p, 0.7) : p;
  });
}

/** It swells and settles like something breathing inside, the green light brightest when fullest. */
function throb(pixels, f) {
  const full = [0, 1, 2, 1][f];
  const g = warp(grid(pixels), (x, y) => [full === 0 ? 0 : (x < 16 ? -1 : 1) * fade(y, 6, 14) * (1 - fade(y, 24, 28)) * fade(Math.abs(x - 15.5), 2, 9) * full, 0]);
  return g.flat().map((p) => {
    if (!p) return p;
    const [r, green, b] = rgb(p);
    return green > 120 && green > r * 1.2 && green > b * 1.5 ? scaled(p, [0.75, 1, 1.3][full]) : p;
  });
}

function encode(pixels, w = W) {
  const palette = [...new Set(pixels.filter(Boolean))];
  if (palette.length > CHARS.length) throw new Error(`${palette.length} colours, ${CHARS.length} symbols`);
  const rows = [];
  for (let y = 0; y < H; y++) rows.push(pixels.slice(y * w, (y + 1) * w).map((p) => (p ? CHARS[palette.indexOf(p)] : '.')).join(''));
  return { palette, rows };
}

const art = {};
for (const name of ['riftstalker', 'broodwarden']) {
  for (const view of ['n', 'ne', 'e', 'se', 's']) for (const pose of ['stand', 'step0', 'step1', 'fire']) art[`${name}_${view}_${pose}`] = encode(hybrid(name, view, pose), name === 'riftstalker' ? RIFT_W : SHEETS[name].w);
}
for (const [name, move] of [['portal', swirl], ['egg', throb]]) {
  const pixels = still(name);
  for (let f = 0; f < 4; f++) art[`${name}_${f}`] = encode(move(pixels, f), 2 * W);
}

const body = Object.entries(art)
  .map(([k, a]) => `  ${k}: { palette: ${JSON.stringify(a.palette)}, rows: ${JSON.stringify(a.rows)} },`)
  .join('\n');
writeFileSync(
  new URL('../src/art/creatures.generated.ts', import.meta.url),
  `// Written by scripts/build-creatures.mjs; do not edit.\nexport const CREATURE_ART: Record<string, { palette: string[]; rows: string[] }> = {\n${body}\n};\n`,
);
