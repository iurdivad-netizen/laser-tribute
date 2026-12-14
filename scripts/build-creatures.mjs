// Cuts the hybrid creatures out of creature-sheets.json, draws the portal and the egg from shapes, and writes
// src/art/creatures.generated.ts. Run: node scripts/build-creatures.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const W = 16;
const H = 32;
const CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const OUTLINE = '#0b0c10';

/** A canvas of [material, part] cells; a part's edge against another part is what gets lit and shaded. */
function canvas() {
  const cells = Array(W * H).fill(null);
  let part = 0;
  const set = (x, y, m) => {
    if (x >= 0 && x < W && y >= 0 && y < H) cells[y * W + x] = { m, part };
  };
  return {
    cells,
    /** A new body part: `rows` of [y, first x, last x]. */
    part(m, rows) {
      part += 1;
      for (const [y, a, b] of rows) for (let x = a; x <= b; x++) set(x, y, m);
    },
    /** A limb: a line of squares `w` wide through the points. */
    limb(m, points, w = 2) {
      part += 1;
      for (let i = 0; i + 1 < points.length; i++) {
        const [x0, y0] = points[i];
        const [x1, y1] = points[i + 1];
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let k = 0; k <= n; k++) {
          const x = Math.round(x0 + ((x1 - x0) * k) / n);
          const y = Math.round(y0 + ((y1 - y0) * k) / n);
          for (let d = 0; d < w; d++) set(x + d, y, m);
        }
      }
    },
    /** Single pixels that are never shaded: eyes, lights, claw tips. */
    dots(m, ...at) {
      part += 1;
      for (const [x, y] of at) set(x, y, m);
    },
  };
}

/** Lit from the upper left; a dark rim round the whole shape. Materials that are one colour stay flat. */
function render(c, ramps) {
  const at = (x, y) => (x < 0 || x >= W || y < 0 || y >= H ? null : c.cells[y * W + x]);
  const out = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const here = at(x, y);
      if (!here) {
        out.push([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy)) ? OUTLINE : null);
        continue;
      }
      const ramp = ramps[here.m];
      const other = (dx, dy) => at(x + dx, y + dy)?.part !== here.part;
      const tone = ramp.length === 1 ? 0 : other(0, 1) || other(1, 0) ? 0 : other(0, -1) || other(-1, 0) ? 2 : 1;
      out.push(ramp[tone]);
    }
  }
  return out;
}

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

/** Walking lifts one half (or, seen from the side, strides the feet); attacking lunges the body over the legs. */
function hybrid(name, view, pose) {
  const src = frame(name, view);
  const w = src[0].length;
  const side = FRAME[view] === 1;
  const at = (x, y) => src[y]?.[x] ?? null;
  const out = src.map((row, y) => row.map((here, x) => {
    if (pose === 'step0' || pose === 'step1') {
      const step = pose === 'step0' ? 0 : 1;
      if (side) return y >= H - 4 ? at(x - (step ? -1 : 1), y) : here;
      return y >= H - 6 && (x < w / 2) === (step === 0) ? at(x, y + 1) : here;
    }
    if (pose === 'fire' && y < H - 6) return side ? at(x - 2, y) : at(x, y + (view === 'n' ? 1 : -1));
    return here;
  }));
  return out.flat();
}

// --- the portal and the egg ---

const RIFT = { glow: ['#4a1c94'], ring: ['#7b35dd'], edge: ['#b978ff'], light: ['#f1dcff'], void: ['#12052a'], stone: ['#2c2f3d', '#454a5e', '#686f88'] };

function portal() {
  const c = canvas();
  const ellipse = (m, rx, ry) => {
    const rows = [];
    for (let y = 0; y < H; y++) {
      const dy = (y + 0.5 - 21) / ry;
      if (Math.abs(dy) >= 1) continue;
      const half = rx * Math.sqrt(1 - dy * dy);
      rows.push([y, Math.round(8 - half), Math.round(8 + half) - 1]);
    }
    c.part(m, rows);
  };
  ellipse('glow', 7, 10);
  ellipse('ring', 6, 9);
  ellipse('edge', 5, 7.5);
  ellipse('void', 3.8, 6);
  // the swirl
  c.dots('ring', [6, 17], [7, 16], [8, 16], [10, 18], [10, 19], [9, 25], [8, 26], [7, 25], [5, 23], [5, 22]);
  c.dots('light', [7, 20], [8, 20], [8, 21], [7, 22], [3, 15], [12, 27], [13, 16], [2, 24]);
  c.part('stone', [[31, 2, 5], [30, 3, 4]]);
  c.part('stone', [[31, 10, 13], [30, 11, 12]]);
  return render(c, RIFT);
}

const EGG = { shell: ['#8a5410', '#c98a26', '#f5c45a'], vein: ['#6b3a0c'], glow: ['#c6ff5a'], slime: ['#3c6a1c', '#5fae2a', '#93dc4a'] };

function egg() {
  const c = canvas();
  c.part('slime', [[30, 3, 12], [31, 1, 14]]);
  c.part('shell', [[16, 7, 8], [17, 6, 9], [18, 5, 10], [19, 5, 10], [20, 4, 11], [21, 4, 11], [22, 3, 12], [23, 3, 12], [24, 3, 12], [25, 3, 12], [26, 3, 12], [27, 4, 11], [28, 4, 11], [29, 5, 10]]);
  c.dots('vein', [5, 27], [5, 26], [4, 25], [10, 28], [11, 26], [11, 25], [10, 24], [6, 29]);
  // the crack it will open along
  c.dots('glow', [7, 17], [8, 18], [7, 19], [8, 20], [9, 21], [8, 22], [6, 20], [10, 22]);
  c.dots('slime', [2, 29], [13, 29], [4, 29]);
  return render(c, EGG);
}

function encode(pixels, w = W) {
  const palette = [...new Set(pixels.filter(Boolean))];
  const rows = [];
  for (let y = 0; y < H; y++) rows.push(pixels.slice(y * w, (y + 1) * w).map((p) => (p ? CHARS[palette.indexOf(p)] : '.')).join(''));
  return { palette, rows };
}

const art = {};
for (const name of ['riftstalker', 'broodwarden']) {
  for (const view of ['n', 'ne', 'e', 'se', 's']) for (const pose of ['stand', 'step0', 'step1', 'fire']) art[`${name}_${view}_${pose}`] = encode(hybrid(name, view, pose), SHEETS[name].w);
}
art.portal = encode(portal());
art.egg = encode(egg());

const body = Object.entries(art)
  .map(([k, a]) => `  ${k}: { palette: ${JSON.stringify(a.palette)}, rows: ${JSON.stringify(a.rows)} },`)
  .join('\n');
writeFileSync(
  new URL('../src/art/creatures.generated.ts', import.meta.url),
  `// Written by scripts/build-creatures.mjs; do not edit.\nexport const CREATURE_ART: Record<string, { palette: string[]; rows: string[] }> = {\n${body}\n};\n`,
);
