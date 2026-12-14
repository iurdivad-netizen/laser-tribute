// Draws the hybrid creatures, the portal and the egg from shapes, shades and outlines them, and writes
// src/art/creatures.generated.ts. Run: node scripts/build-creatures.mjs
import { writeFileSync } from 'node:fs';

const W = 16;
const H = 32;
const CHARS = '0123456789abcdefghijklmnopqrstuvwxyz';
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

// --- the Riftstalker: a lean, crested hunter in teal plate, a shoulder caster and forearm blades ---

const STALKER = {
  plate: ['#123c45', '#1f6b72', '#46b3ab'],
  skin: ['#0f2a2e', '#1a4248', '#2b5f63'],
  steel: ['#6f7f86', '#aebcc0', '#eef6f6'],
  visor: ['#e05bff'],
  core: ['#ffd9ff'],
  crest: ['#5b2a7a', '#8a3fb0', '#c56bff'],
};

/** Legs per pose: [left knee/foot, right knee/foot]; bent back at the shin like a runner's. */
function legs(c, view, pose) {
  const step = pose === 'step0' ? 1 : pose === 'step1' ? -1 : 0;
  if (view === 'e') {
    const a = 3 * step;
    c.limb('skin', [[7, 21], [8 + a, 25], [6 + a, 28], [7 + a, 30]]);
    c.limb('plate', [[7, 21], [9 - a, 25], [7 - a, 28], [8 - a, 30]]);
    c.part('steel', [[31, 7 + a, 9 + a]]);
    c.part('steel', [[31, 8 - a, 10 - a]]);
    return;
  }
  const up = [step > 0 ? 2 : 0, step < 0 ? 2 : 0];
  c.limb('plate', [[5, 21], [4, 25 - up[0]], [5, 28 - up[0]], [4, 30 - up[0]]]);
  c.limb('plate', [[9, 21], [10, 25 - up[1]], [9, 28 - up[1]], [10, 30 - up[1]]]);
  c.part('steel', [[31 - up[0], 3, 5]]);
  c.part('steel', [[31 - up[1], 10, 12]]);
}

function stalker(view, pose) {
  const c = canvas();
  const fire = pose === 'fire';
  if (view === 'e') {
    legs(c, view, pose);
    c.limb('skin', [[6, 13], [5, 17], [7, 20]]);
    c.part('skin', [[17, 6, 9], [18, 6, 9], [19, 7, 9], [20, 6, 9], [21, 6, 9]]);
    c.part('plate', [[11, 5, 10], [12, 5, 11], [13, 5, 11], [14, 6, 10], [15, 6, 10], [16, 7, 9]]);
    c.part('crest', [[2, 5, 6], [3, 4, 7], [4, 4, 6], [5, 3, 5], [6, 3, 4], [7, 2, 3]]);
    c.part('plate', [[4, 7, 10], [5, 6, 11], [6, 6, 11], [7, 6, 11], [8, 6, 10], [9, 7, 9], [10, 7, 8]]);
    c.dots('visor', [9, 6], [10, 6], [11, 6]);
    c.part('steel', [[9, 3, 5], [10, 3, 6]]);
    c.dots('visor', [6, 9]);
    c.limb('plate', [[8, 13], [9, 17], [11, 19]]);
    c.limb('steel', [[11, 19], [13, 21], [14, 23]], 1);
    if (fire) {
      c.dots('core', [7, 9], [8, 9], [9, 8]);
      c.dots('visor', [8, 10], [8, 8], [10, 9]);
    }
  } else if (view === 'n' || view === 's') {
    legs(c, view, pose);
    c.limb('skin', [[2, 13], [2, 17], [2, 19]]);
    c.limb('skin', [[12, 13], [12, 17], [12, 19]]);
    c.part('skin', [[17, 5, 10], [18, 5, 10], [19, 6, 9]]);
    c.part('plate', [[20, 5, 10], [21, 4, 11]]);
    c.part('plate', [[11, 4, 11], [12, 4, 11], [13, 4, 11], [14, 5, 10], [15, 5, 10], [16, 6, 9]]);
    c.part('plate', [[10, 2, 4], [11, 1, 4], [12, 1, 3]]);
    c.part('plate', [[10, 11, 13], [11, 11, 14], [12, 12, 14]]);
    c.part('crest', [[1, 7, 8], [2, 6, 9], [3, 5, 10], [4, 4, 11], [5, 4, 5], [6, 4, 4], [5, 10, 11], [6, 11, 11]]);
    c.part('plate', [[4, 6, 9], [5, 5, 10], [6, 5, 10], [7, 5, 10], [8, 5, 10], [9, 6, 9], [10, 7, 8]]);
    c.part('steel', [[16, 2, 3], [17, 2, 3]]);
    c.part('steel', [[16, 12, 13], [17, 12, 13]]);
    c.limb('steel', [[2, 19], [2, 23]], 1);
    c.limb('steel', [[13, 19], [13, 23]], 1);
    if (view === 's') {
      c.dots('visor', [6, 6], [7, 7], [8, 7], [9, 6]);
      c.dots('core', [7, 13], [8, 13]);
      c.dots('visor', [7, 14], [8, 14]);
      c.part('steel', [[8, 12, 13], [9, 12, 13]]);
      c.dots('visor', [12, 8]);
      if (fire) {
        c.dots('core', [12, 7], [13, 7], [12, 8], [13, 8]);
        c.dots('visor', [11, 7], [14, 8], [12, 6], [13, 9]);
      }
    } else {
      c.dots('visor', [7, 11], [8, 13], [7, 15], [8, 17]);
      c.dots('core', [7, 5], [8, 7]);
      c.part('steel', [[8, 2, 3], [9, 2, 3]]);
      if (fire) c.dots('core', [2, 6], [3, 6], [2, 7], [3, 7]);
    }
  } else {
    const front = view === 'se';
    legs(c, view, pose);
    c.limb('skin', [[3, 13], [3, 17], [3, 19]]);
    c.part('skin', [[17, 5, 10], [18, 5, 10], [19, 6, 10]]);
    c.part('plate', [[20, 5, 10], [21, 5, 11]]);
    c.part('plate', [[11, 4, 11], [12, 4, 12], [13, 5, 12], [14, 5, 11], [15, 5, 10], [16, 6, 10]]);
    c.part('plate', [[10, 2, 4], [11, 2, 4], [12, 2, 3]]);
    c.part('crest', [[1, 6, 7], [2, 5, 8], [3, 4, 8], [4, 3, 6], [5, 3, 4], [6, 2, 3], [7, 2, 2]]);
    c.part('plate', [[4, 7, 10], [5, 6, 11], [6, 6, 11], [7, 6, 11], [8, 6, 11], [9, 7, 10], [10, 8, 9]]);
    c.part('steel', front ? [[9, 2, 4], [10, 2, 4]] : [[9, 12, 13], [10, 12, 13]]);
    c.limb('plate', [[11, 12], [12, 16], [12, 19]]);
    c.limb('steel', [[13, 19], [14, 23]], 1);
    if (front) {
      c.dots('visor', [8, 6], [9, 7], [10, 7], [11, 6]);
      c.dots('core', [8, 13], [9, 13]);
      c.dots('visor', [3, 9]);
      if (fire) c.dots('core', [2, 8], [3, 8], [3, 7], [2, 9]);
    } else {
      c.dots('visor', [11, 6], [7, 12], [8, 14], [9, 16]);
      if (fire) c.dots('core', [12, 8], [13, 8], [13, 7], [14, 9]);
    }
  }
  return render(c, STALKER);
}

// --- the Broodwarden: a squat, broad beast in amber carapace, spined back, mandibles and long claws ---

const WARDEN = {
  shell: ['#6b3a0c', '#b36c17', '#f0ab3c'],
  flesh: ['#47200c', '#6e3414', '#964c20'],
  bone: ['#a8946a', '#dccfa6', '#fff6d8'],
  eye: ['#b6ff3d'],
  acid: ['#5fae2a'],
};

function beastLegs(c, view, pose) {
  const step = pose === 'step0' ? 1 : pose === 'step1' ? -1 : 0;
  if (view === 'e') {
    const a = 2 * step;
    c.limb('flesh', [[5, 22], [4 + a, 26], [6 + a, 29], [6 + a, 30]]);
    c.limb('shell', [[8, 22], [9 - a, 26], [8 - a, 29], [9 - a, 30]]);
    c.part('bone', [[31, 6 + a, 8 + a]]);
    c.part('bone', [[31, 9 - a, 11 - a]]);
    return;
  }
  const up = [step > 0 ? 2 : 0, step < 0 ? 2 : 0];
  c.limb('flesh', [[4, 21], [2, 25 - up[0]], [3, 28 - up[0]], [3, 30 - up[0]]], 3);
  c.limb('flesh', [[9, 21], [11, 25 - up[1]], [10, 28 - up[1]], [10, 30 - up[1]]], 3);
  c.part('bone', [[31 - up[0], 2, 5]]);
  c.part('bone', [[31 - up[1], 10, 13]]);
}

function warden(view, pose) {
  const c = canvas();
  const bite = pose === 'fire';
  if (view === 'e') {
    // the tail first, behind the legs
    c.limb('flesh', [[3, 20], [1, 23], [1, 27], [3, 29]], 2);
    c.dots('bone', [4, 29], [5, 28]);
    beastLegs(c, view, pose);
    c.part('flesh', [[19, 4, 10], [20, 4, 10], [21, 4, 9], [22, 5, 9]]);
    c.part('shell', [[10, 4, 8], [11, 3, 10], [12, 2, 11], [13, 1, 11], [14, 1, 11], [15, 2, 11], [16, 2, 10], [17, 3, 10], [18, 4, 9]]);
    c.dots('bone', [3, 10], [2, 9], [6, 9], [6, 8], [9, 10], [10, 9], [1, 12], [0, 11]);
    c.part('shell', [[13, 10, 13], [14, 9, 14], [15, 9, 15], [16, 9, 15], [17, 10, 14]]);
    c.dots('eye', [12, 15], [14, 15]);
    c.part('bone', [[18, 13, 14], [19, 14, 14]]);
    if (bite) c.dots('bone', [15, 18], [15, 19], [13, 19]);
    c.limb('shell', [[8, 17], [10, 21], [11, 24]], 2);
    c.limb('bone', [[12, 24], [14, 25], [14, 28]], 1);
    c.dots('bone', [12, 26], [11, 27]);
    c.dots('acid', [5, 14], [7, 13]);
    return render(c, WARDEN);
  }
  beastLegs(c, view, pose);
  const side = view === 'se' || view === 'ne' ? 1 : 0;
  c.part('flesh', [[19, 4, 11], [20, 4, 11], [21, 5, 10], [22, 6, 9]]);
  c.part('shell', [[9, 5, 10], [10, 4, 11], [11, 3, 12], [12, 2, 13], [13, 2, 13], [14, 2, 13], [15, 3, 12], [16, 3, 12], [17, 4, 11], [18, 4, 11]]);
  c.dots('bone', [4, 9], [3, 8], [11, 9], [12, 8], [7, 8], [8, 8], [8, 7], [1, 12], [14, 12]);
  const reach = bite ? -3 : 0;
  c.limb('shell', [[1, 14], [0, 18], [1, 22 + reach]], 2);
  c.limb('shell', [[13, 14], [14, 18], [13, 22 + reach]], 2);
  c.dots('bone', [0, 23 + reach], [1, 24 + reach], [2, 23 + reach], [0, 24 + reach], [13, 23 + reach], [14, 24 + reach], [15, 23 + reach], [15, 24 + reach]);
  if (view === 'n' || view === 'ne') {
    // from behind: the ridge of the spine and the acid sacs
    c.part('flesh', [[11, 7 + side, 8 + side], [12, 7 + side, 8 + side], [13, 7 + side, 8 + side], [14, 7 + side, 8 + side], [15, 7 + side, 8 + side], [16, 7 + side, 8 + side]]);
    c.dots('bone', [7 + side, 11], [8 + side, 13], [7 + side, 15], [8 + side, 17]);
    c.dots('acid', [4 + side, 13], [11 + side, 13], [4 + side, 14], [11 + side, 14]);
    if (view === 'ne') c.dots('eye', [12, 9]);
  } else {
    const x = side * 2;
    c.part('shell', [[13, 6 + x, 9 + x], [14, 5 + x, 10 + x], [15, 4 + x, 11 + x], [16, 4 + x, 11 + x], [17, 5 + x, 10 + x], [18, 6 + x, 9 + x]]);
    c.dots('eye', [5 + x, 15], [6 + x, 16], [10 + x, 15], [9 + x, 16]);
    c.part('flesh', [[19, 6 + x, 9 + x]]);
    c.dots('bone', [5 + x, 18], [5 + x, 19], [6 + x, 20], [10 + x, 18], [10 + x, 19], [9 + x, 20]);
    if (bite) c.dots('eye', [7 + x, 19], [8 + x, 19]);
    c.dots('acid', [4, 11], [11, 11]);
  }
  return render(c, WARDEN);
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

function encode(pixels) {
  const palette = [...new Set(pixels.filter(Boolean))];
  const rows = [];
  for (let y = 0; y < H; y++) rows.push(pixels.slice(y * W, (y + 1) * W).map((p) => (p ? CHARS[palette.indexOf(p)] : '.')).join(''));
  return { palette, rows };
}

const art = {};
for (const [name, draw] of [['riftstalker', stalker], ['broodwarden', warden]]) {
  for (const view of ['n', 'ne', 'e', 'se', 's']) for (const pose of ['stand', 'step0', 'step1', 'fire']) art[`${name}_${view}_${pose}`] = encode(draw(view, pose));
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
