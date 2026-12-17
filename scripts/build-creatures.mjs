// Cuts the riftstalker, the broodwarden, the portal and the egg out of their PNGs, and writes
// src/art/creatures.generated.ts. Run: node scripts/build-creatures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng } from './figures-lib.mjs';

const W = 16;
const H = 32;
const CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&()*+,-/:;<=>?@[]^_{|}~';

// --- the hybrids: five views each, shrunk to 32 x 32 ---

const RIFT_W = 32;

// the riftstalker: a PixelLab character, five views on a 40 x 40 canvas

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

// the broodwarden: one Gemini picture of five views side by side on flat green, front, front-right, side, back-right, back

const SHEET = decodePng(readFileSync(new URL('../art-src/pixellab/broodwarden-gemini.png', import.meta.url)));
const BW_VIEWS = { s: 0, se: 1, e: 2, ne: 3, n: 4 };
const quant = (v) => Math.min(255, Math.round(v / 20) * 20);
const isGreen = (i) => SHEET.rgba[i + 1] > SHEET.rgba[i] + 25 && SHEET.rgba[i + 1] > SHEET.rgba[i + 2] + 25;

/** The five views' column runs and the shrink that fits the widest into 32 pixels. */
const BW_BOXES = (() => {
  const { width, height } = SHEET;
  const used = (x, y0 = 0, y1 = height) => { for (let y = y0; y < y1; y++) if (!isGreen((y * width + x) * 4)) return true; return false; };
  const runs = [];
  let from = -1;
  for (let x = 0; x <= width; x++) {
    const on = x < width && used(x);
    if (on && from < 0) from = x;
    if (!on && from >= 0) { if (x - from > 5) runs.push([from, x - 1]); from = -1; }
  }
  if (runs.length !== 5) throw new Error(`broodwarden sheet: ${runs.length} views`);
  const boxes = runs.map(([x0, x1]) => {
    let y0 = height, y1 = -1;
    for (let y = 0; y < height; y++) for (let x = x0; x <= x1; x++) if (!isGreen((y * width + x) * 4)) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { x0, x1, y0, y1 };
  });
  return { boxes, k: Math.max(...boxes.map((b) => b.x1 - b.x0 + 1)) / RIFT_W };
})();

/** One view of the broodwarden: the views share one shrink, are centred, and stand on the last row. Dark edge pixels
 *  become the outline colour; pale ones (the claws) stay. */
function bwFrame(view) {
  const { width, rgba } = SHEET;
  const { k } = BW_BOXES;
  const { x0, x1, y1 } = BW_BOXES.boxes[BW_VIEWS[view]];
  const left = Math.round((RIFT_W - (x1 - x0 + 1) / k) / 2);
  const out = Array.from({ length: H }, (_, y) => Array.from({ length: RIFT_W }, (_, x) => {
    const votes = new Map();
    let solid = 0;
    const sx0 = x0 + (x - left) * k, sy0 = y1 + 1 - (H - y) * k;
    for (let sy = Math.max(0, Math.floor(sy0)); sy < Math.ceil(sy0 + k); sy++) {
      for (let sx = Math.max(0, Math.floor(sx0)); sx < Math.min(width, Math.ceil(sx0 + k)); sx++) {
        const i = (sy * width + sx) * 4;
        if (isGreen(i)) continue;
        solid++;
        const c = '#' + [0, 1, 2].map((j) => quant(rgba[i + j]).toString(16).padStart(2, '0')).join('');
        votes.set(c, (votes.get(c) ?? 0) + 1);
      }
    }
    return solid < 0.5 * k * k ? null : [...votes].sort((a, b) => b[1] - a[1])[0][0];
  }));
  const edge = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !out[y + dy]?.[x + dx]);
  const dark = (p) => parseInt(p.slice(1, 3), 16) * 0.3 + parseInt(p.slice(3, 5), 16) * 0.6 + parseInt(p.slice(5, 7), 16) * 0.1 < 70;
  return out.map((row, y) => row.map((p, x) => (p && edge(x, y) && dark(p) ? '#0d0704' : p)));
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
  // side, facing right: the legs stride in turn; to attack the front lunges forward and up, the hind feet stay planted
  e(src, pose) {
    if (pose === 'fire') return warp(src, (x, y) => [2 * fade(x, 8, 26), -3 * fade(x, 10, 26) * (1 - fade(y, 26, 31))]);
    const way = pose === 'step0' ? 1 : -1;
    return warp(src, (x, y) => {
      const front = x < 16 ? -1 : 1;
      const lift = way * front > 0 ? 1 : 0;
      return [way * front * 2 * fade(y, 20, 28), -1.5 * lift * fade(y, 22, 28)];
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
  const src = name === 'riftstalker' ? riftFrame(view) : bwFrame(view);
  if (pose === 'stand') return src.flat();
  if (name === 'riftstalker') return (view === 's' || view === 'n' ? STALKER.face(src, pose) : STALKER.side(src, pose)).flat();
  return WARDEN[view === 's' || view === 'n' ? view : 'e'](src, pose).flat();
}

// --- the portal (a PixelLab edit, 32 x 32) and the egg (one Gemini picture, shrunk to 32 x 32) ---

/** The portal PNG as a flat list of colours, moved down so it stands on the last row. */
function portalStill() {
  const { width, height, rgba } = decodePng(readFileSync(new URL('../art-src/pixellab/spawners/portal.png', import.meta.url)));
  if (width !== 2 * W || height !== H) throw new Error(`portal: ${width} x ${height}`);
  const rows = Array.from({ length: H }, (_, y) => Array.from({ length: width }, (_, x) => {
    const [r, g, b, a] = rgba.slice((y * width + x) * 4, (y * width + x) * 4 + 4);
    return a < 128 ? null : '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  }));
  while (rows[H - 1].every((p) => p === null)) rows.unshift(rows.pop());
  return rows.flat();
}

const SPAWNERS = decodePng(readFileSync(new URL('../art-src/pixellab/spawners/gemini-sheet.png', import.meta.url)));
const isWhite = (i) => SPAWNERS.rgba[i] > 244 && SPAWNERS.rgba[i + 1] > 244 && SPAWNERS.rgba[i + 2] > 244;

/** The two sprites' boxes (portal left, egg right, split at the widest white gap) and the one shrink for both. */
const SPAWNER_BOXES = (() => {
  const { width, height } = SPAWNERS;
  const used = Array.from({ length: width }, (_, x) => { for (let y = 0; y < height; y++) if (!isWhiteAt(x, y)) return true; return false; });
  function isWhiteAt(x, y) { return isWhite((y * width + x) * 4); }
  let best = [0, 0];
  for (let x = 0, from = -1; x <= width; x++) {
    const gap = x < width && !used[x] && used.slice(0, x).some(Boolean);
    if (gap && from < 0) from = x;
    if (!gap && from >= 0) { if (x - from > best[1] - best[0]) best = [from, x - 1]; from = -1; }
  }
  const box = (x0, x1) => {
    let y0 = height, y1 = -1, l = width, r = -1;
    for (let y = 0; y < height; y++) for (let x = x0; x <= x1; x++) if (!isWhiteAt(x, y)) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); l = Math.min(l, x); r = Math.max(r, x); }
    return { x0: l, x1: r, y0, y1 };
  };
  const boxes = { portal: box(0, best[0] - 1), egg: box(best[1] + 1, width - 1) };
  const k = Math.max(...Object.values(boxes).map((b) => Math.max(b.x1 - b.x0 + 1, b.y1 - b.y0 + 1))) / 32;
  return { boxes, k };
})();

/** One sprite as a flat list of colours in a 32 x 32 grid: the commonest colour of the picture pixels each cell covers,
 *  centred, standing on the last row, lone specks dropped, dark edge pixels set to the outline colour. */
function still(name) {
  if (name === 'portal') return portalStill();
  const { width, rgba } = SPAWNERS;
  const { k } = SPAWNER_BOXES;
  const { x0, x1, y1 } = SPAWNER_BOXES.boxes[name];
  const left = Math.round((2 * W - (x1 - x0 + 1) / k) / 2);
  const q = (v) => Math.min(255, Math.round(v / 24) * 24);
  const out = Array.from({ length: H }, (_, y) => Array.from({ length: 2 * W }, (_, x) => {
    const votes = new Map();
    let solid = 0;
    const sx0 = x0 + (x - left) * k, sy0 = y1 + 1 - (H - y) * k;
    for (let sy = Math.max(0, Math.floor(sy0)); sy < Math.ceil(sy0 + k); sy++) {
      for (let sx = Math.max(0, Math.floor(sx0)); sx < Math.min(width, Math.ceil(sx0 + k)); sx++) {
        const i = (sy * width + sx) * 4;
        if (isWhite(i)) continue;
        solid++;
        const c = '#' + [0, 1, 2].map((j) => q(rgba[i + j]).toString(16).padStart(2, '0')).join('');
        votes.set(c, (votes.get(c) ?? 0) + 1);
      }
    }
    return solid < 0.5 * k * k ? null : [...votes].sort((a, b) => b[1] - a[1])[0][0];
  }));
  const edge = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !out[y + dy]?.[x + dx]);
  const dark = (p) => parseInt(p.slice(1, 3), 16) * 0.3 + parseInt(p.slice(3, 5), 16) * 0.6 + parseInt(p.slice(5, 7), 16) * 0.1 < 60;
  const lone = (x, y) => ![-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => (dx || dy) && out[y + dy]?.[x + dx]));
  return out.map((row, y) => row.map((p, x) => (p && lone(x, y) ? null : p && edge(x, y) && dark(p) ? '#000000' : p))).flat();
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
  for (const view of ['n', 'ne', 'e', 'se', 's']) for (const pose of ['stand', 'step0', 'step1', 'fire']) art[`${name}_${view}_${pose}`] = encode(hybrid(name, view, pose), RIFT_W);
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
