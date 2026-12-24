// Reads the riftstalker's and the broodwarden's sheets and the portal and the egg, and writes
// src/art/creatures.generated.ts. Run: node scripts/build-creatures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng } from './figures-lib.mjs';

const W = 16;
const H = 32;
const CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&()*+,-/:;<=>?@[]^_{|}~';

// --- the hybrids: one finished sheet each, a row per view and a last row for the death ---

const CELL = { w: 80, h: 48 };
const VIEWS = ['s', 'se', 'e', 'ne', 'n'];
const FRAMES = ['stand', 'walk0', 'walk1', 'walk2', 'walk3', 'fire0', 'fire1', 'fire2', 'fire3'];
const DEATH = ['fall0', 'fall1', 'fall2', 'fall3', 'fall4', 'fall5', 'dead'];

/** One cell as rows of colours, cut down to its picture: the empty rows above it go, and as many columns from the left
 *  as from the right, so it stays centred over its feet. */
function cell(sheet, col, row) {
  const rows = Array.from({ length: CELL.h }, (_, y) => Array.from({ length: CELL.w }, (_, x) => {
    const i = ((row * CELL.h + y) * sheet.width + col * CELL.w + x) * 4;
    return sheet.rgba[i + 3] < 128 ? null : '#' + [0, 1, 2].map((k) => sheet.rgba[i + k].toString(16).padStart(2, '0')).join('');
  }));
  while (rows.length && rows[0].every((p) => p === null)) rows.shift();
  if (!rows.length) throw new Error(`empty cell ${col}, ${row}`);
  let side = 0;
  while (rows.every((r) => r[side] === null && r[CELL.w - 1 - side] === null)) side++;
  return rows.map((r) => r.slice(side, CELL.w - side));
}

function hybrid(name) {
  const sheet = decodePng(readFileSync(new URL(`../art-src/pixellab/${name}.png`, import.meta.url)));
  if (sheet.width !== 9 * CELL.w || sheet.height !== 6 * CELL.h) throw new Error(`${name}: ${sheet.width} x ${sheet.height}`);
  VIEWS.forEach((view, r) => FRAMES.forEach((frame, c) => { art[`${name}_${view}_${frame}`] = encode(cell(sheet, c, r)); }));
  DEATH.forEach((frame, c) => { art[`${name}_${frame}`] = encode(cell(sheet, c, 5)); });
}

/** Each pixel looks `by(x, y)` back for its colour, so a move never tears the shape apart. */
function warp(src, by) {
  return src.map((row, y) => row.map((_, x) => {
    const [dx, dy] = by(x, y);
    return src[y - Math.round(dy)]?.[x - Math.round(dx)] ?? null;
  }));
}

/** 0 up to `from`, 1 from `to` on, sliding between: moves fade in across a joint. */
const fade = (v, from, to) => Math.max(0, Math.min(1, (v - from) / (to - from)));

// --- the portal and the egg: each a PixelLab edit, 32 x 32 ---

/** One 32 x 32 PNG as a flat list of colours, moved down so it stands on the last row. */
function still(name) {
  const { width, height, rgba } = decodePng(readFileSync(new URL(`../art-src/pixellab/${name}.png`, import.meta.url)));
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

function encode(grid) {
  const palette = [...new Set(grid.flat().filter(Boolean))];
  if (palette.length > CHARS.length) throw new Error(`${palette.length} colours, ${CHARS.length} symbols`);
  return { palette, rows: grid.map((row) => row.map((p) => (p ? CHARS[palette.indexOf(p)] : '.')).join('')) };
}

const art = {};
hybrid('riftstalker');
hybrid('broodwarden');
for (const [name, move] of [['portal', swirl], ['egg', throb]]) {
  const pixels = still(`spawners/${name}`);
  for (let f = 0; f < 4; f++) art[`${name}_${f}`] = encode(grid(move(pixels, f)));
}

const body = Object.entries(art)
  .map(([k, a]) => `  ${k}: { palette: ${JSON.stringify(a.palette)}, rows: ${JSON.stringify(a.rows)} },`)
  .join('\n');
writeFileSync(
  new URL('../src/art/creatures.generated.ts', import.meta.url),
  `// Written by scripts/build-creatures.mjs; do not edit.\nexport const CREATURE_ART: Record<string, { palette: string[]; rows: string[] }> = {\n${body}\n};\n`,
);
