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
      const raised = warp(src, (x, y) => (x >= 14 && y >= 13 && y <= 23 ? [0, -4] : [0, 0]));
      return flash(raised, 14, 6);
    }
    const left = pose === 'step0';
    return warp(src, (x, y) => {
      const mine = (x < 9) === left;
      if (y >= 23) return [mine ? (left ? -1 : 1) : 0, mine ? -2 : 0];
      if ((x < 4 || x > 14) && y >= 14) return [0, mine ? 1 : -1];
      return [0, 1];
    });
  },
  // side: the one leg of the sheet becomes two, the far one darker, striding apart from the hip
  side(src, pose) {
    const HIP = 21;
    const body = only(src, (x, y) => y <= HIP);
    const leg = only(src, (x, y) => y > HIP);
    const stride = (g, way, lift) => warp(g, (x, y) => [way * fade(y, HIP, 30) * 5, lift * fade(y, 24, 29) * -1]);
    if (pose === 'fire') {
      const g = layer(layer(darker(stride(leg, -1, 0)), stride(leg, 1, 0)), warp(body, () => [1, 0]));
      // the wrist blade thrust out in front
      put(g, '#000000', [12, 13], [13, 13], [14, 13], [15, 13], [12, 16], [13, 16], [14, 16], [15, 16], [16, 16], [17, 15], [18, 14]);
      put(g, '#0d8e75', [11, 14], [12, 14], [11, 15], [12, 15]);
      put(g, '#d3cdac', [13, 14], [14, 14], [15, 14], [16, 14], [17, 14]);
      put(g, '#9b997b', [13, 15], [14, 15], [15, 15], [16, 15]);
      return flash(g, 14, 6);
    }
    const way = pose === 'step0' ? 1 : -1;
    return layer(layer(darker(stride(leg, -way, way < 0 ? 0 : 2)), stride(leg, way, way < 0 ? 2 : 0)), warp(body, () => [0, way < 0 ? 0 : 1]));
  },
};

const WARDEN = {
  // front: the claw limbs step in turn under a bobbing head; to attack they rear up and spread, fangs bared
  s(src, pose) {
    if (pose === 'fire') {
      const g = warp(src, (x, y) => {
        const out = x < 16 ? -1 : 1;
        const limb = fade(Math.abs(x - 15.5), 3, 7);
        return [out * 3 * limb, -1 - 4 * limb * fade(y, 18, 24)];
      });
      put(g, '#000000', [13, 22], [14, 21], [15, 21], [16, 21], [17, 21], [18, 22], [13, 25], [14, 26], [15, 26], [16, 26], [17, 26], [18, 25], [12, 23], [12, 24], [19, 23], [19, 24]);
      put(g, '#48130c', [13, 23], [14, 22], [15, 22], [16, 22], [17, 22], [18, 23], [13, 24], [14, 23], [15, 23], [16, 23], [17, 23], [18, 24], [14, 24], [15, 24], [16, 24], [17, 24], [14, 25], [15, 25], [16, 25], [17, 25]);
      return put(g, '#f9f1d6', [14, 22], [17, 22], [13, 23], [18, 23], [15, 25], [16, 25], [13, 24], [18, 24]);
    }
    const left = pose === 'step0';
    return warp(src, (x, y) => {
      const mine = (x < 16) === left;
      const leg = fade(y, 19, 25);
      return [mine ? (left ? -2 : 2) * leg : 0, mine ? -3 * leg : 1 - leg];
    });
  },
  // side, facing right: hind leg and claw reach and gather in turn, the tail swings; to attack it rears and lunges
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
      const tail = (1 - fade(x, 6, 10)) * (1 - fade(y, 12, 20));
      return [way * (2.5 * leg * side + 2 * tail), -2 * leg * (way * side > 0 ? 1 : 0) + (way > 0 ? 1 - leg : 0)];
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
  const src = frame(name, view);
  if (pose === 'stand') return src.flat();
  if (name === 'riftstalker') return (FRAME[view] === 1 ? STALKER.side(src, pose) : STALKER.face(src, pose)).flat();
  return WARDEN[FRAME[view] === 1 ? 'e' : view](src, pose).flat();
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
