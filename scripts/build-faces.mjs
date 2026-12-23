// Cleans the six face portraits and the hire faces and bakes them into src/art/faces.generated.ts, so the game needs no files.
// usage: node scripts/build-faces.mjs   (after changing a portrait, its measurements or a hire face)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BACKGROUND, DIGITS, FACES, canvas, get, isSkin, set, tone } from '../src/art/facemix.ts';
import { decodePng } from './figures-lib.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OLD = 'art-src/archive/pixellab-faces';
const NEW = 'art-src/faces';
const flat = (bg) => (c) => c.reduce((sum, v, i) => sum + Math.abs(v - bg[i]), 0) <= 8;

// Per portrait: the background test, the rows of its eyes and mouth, and its jaw as [column, lowest head row] points.
// maxY is the last background row.
// `pockets` are source pixels inside background that the border does not reach. A new portrait needs these measured by hand.
const SOURCES = {
  chen: {
    file: `${NEW}/face_chen.png`, eyes: 29, mouth: 43.5,
    locks: 56, // loose strands hang beside the neck down to this row
    // shaded background: three flat grey-greens
    isBg: (c) => [[42, 49, 48], [49, 58, 56], [57, 68, 64]].some((bg) => flat(bg)(c)),
    pockets: [[12, 33], [13, 40], [45, 44], [20, 52], [11, 53]], // background the loose strands close off
    jaw: [[18, 40], [19, 42], [21, 45], [24, 48], [28, 51], [34, 51], [37, 49], [39, 47], [42, 43], [44, 40]],
  },
  dubois: {
    file: `${OLD}/face_dubois.png`, maxY: 55, eyes: 29, mouth: 41.5,
    isBg: ([r, g, b]) => g >= r - 2 && r + g + b > 30,
    jaw: [[19, 40], [21, 45], [23, 48], [26, 50], [29, 52], [35, 52], [38, 50], [41, 48], [43, 45], [45, 40]],
  },
  woman: {
    file: `${NEW}/face_woman.png`, eyes: 28, mouth: 44, isBg: flat([38, 41, 34]),
    jaw: [[20, 40], [22, 45], [25, 49], [28, 51], [35, 51], [38, 49], [41, 46], [43, 42], [44, 40]],
  },
  veteran: {
    file: `${NEW}/face_veteran.png`, eyes: 27.5, mouth: 43.5, isBg: flat([34, 40, 43]),
    jaw: [[16, 40], [17, 45], [19, 48], [22, 50], [25, 52], [28, 53], [35, 53], [39, 52], [42, 50], [45, 46], [46, 40]],
  },
  man: {
    file: `${NEW}/face_man.png`, eyes: 25.5, mouth: 41, isBg: flat([55, 57, 47]),
    jaw: [[18, 40], [20, 43], [22, 46], [25, 48], [28, 50], [35, 50], [38, 49], [41, 46], [43, 42], [44, 40]],
  },
  blonde: {
    file: `${NEW}/face_blonde.png`, eyes: 28.5, mouth: 42,
    locks: 47, // loose hair hangs beside the neck down to this row
    // shaded background: dark grey-teal, but not the black outline or the navy collar
    isBg: ([r, g, b]) => r <= 52 && g <= 60 && r + g + b >= 60 && g >= r - 2 && b >= r - 3 && b - r <= 14,
    jaw: [[18, 40], [20, 43], [22, 46], [25, 48], [28, 50], [35, 50], [38, 48], [41, 44], [43, 40]],
  },
};

/** The mean colour over the nose bridge and cheeks. */
function meanSkin(img, file) {
  const skin = [0, 0, 0];
  for (let y = 31; y <= 38; y++) for (let x = 26; x <= 38; x++) get(img, x, y).forEach((v, i) => { skin[i] += v / (8 * 13); });
  // tone() divides by these and takes their logarithm
  if (skin.some((v) => v < 1 || v > 254)) throw new Error(`no usable skin colour in ${file}`);
  return skin;
}

/** The portrait on the shared background, with its mean skin colour. */
function prepare({ file, maxY = 63, isBg, pockets = [], ...rest }) {
  const src = decodePng(readFileSync(join(ROOT, file)));
  const outside = new Set();
  const todo = [...pockets];
  for (let i = 0; i < 64; i++) todo.push([i, 0], [0, i], [63, i]);
  while (todo.length) {
    const [x, y] = todo.pop();
    if (x < 0 || x > 63 || y < 0 || y > maxY || outside.has(y * 64 + x) || !isBg(get(src, x, y))) continue;
    outside.add(y * 64 + x);
    todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const img = canvas(64, 64, BACKGROUND);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (!outside.has(y * 64 + x)) set(img, x, y, get(src, x, y));

  // drop background specks: connected groups under 20 pixels
  const left = new Set();
  for (let i = 0; i < 4096; i++) if (String(get(img, i % 64, i >> 6)) !== String(BACKGROUND)) left.add(i);
  for (const start of left) {
    const group = [start];
    left.delete(start);
    for (const i of group) {
      for (const d of [-65, -64, -63, -1, 1, 63, 64, 65]) {
        if (Math.abs(((i + d) % 64) - (i % 64)) <= 1 && left.delete(i + d)) group.push(i + d);
      }
    }
    if (group.length < 20) for (const i of group) set(img, i % 64, i >> 6, BACKGROUND);
  }

  return { ...rest, rgba: img.rgba, skin: meanSkin(img, file) };
}

export const preparePortraits = () => Object.fromEntries(FACES.map((name) => [name, prepare(SOURCES[name])]));

const HIRE_COUNT = 48;
const FIRST_SHEET = 16; // hire_01 to hire_16: their sheet left a dark strip below row 60
const ORANGE = { face: 30, like: 21 }; // hire_30 came out orange; it takes the skin tone of hire_21

/** The picture cut to `limit` colours by median cut. The background keeps its exact colour. */
export function reduceColours({ w, h, rgba }, limit) {
  const keys = Array.from({ length: w * h }, (_, i) => (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2]);
  const counts = new Map();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  if (counts.size <= limit) return { w, h, rgba: new Uint8ClampedArray(rgba) };
  const bg = (BACKGROUND[0] << 16) | (BACKGROUND[1] << 8) | BACKGROUND[2];
  const channel = (key, c) => (key >> (16 - 8 * c)) & 255;
  const measure = (entries) => {
    const total = entries.reduce((sum, [, n]) => sum + n, 0);
    const mean = [0, 1, 2].map((c) => entries.reduce((sum, [key, n]) => sum + channel(key, c) * n, 0) / total);
    const error = [0, 1, 2].map((c) => entries.reduce((sum, [key, n]) => sum + (channel(key, c) - mean[c]) ** 2 * n, 0));
    return { entries, total, mean, error, worst: error[0] + error[1] + error[2] };
  };
  const boxes = [measure([...counts].filter(([key]) => key !== bg))];
  const room = limit - (counts.has(bg) ? 1 : 0);
  while (boxes.length < room) {
    // split the box that is furthest from its mean, along its widest channel, at the pixel median
    const box = boxes.filter((b) => b.entries.length > 1).sort((a, b) => b.worst - a.worst)[0];
    const c = box.error.indexOf(Math.max(...box.error));
    const sorted = [...box.entries].sort((a, b) => channel(a[0], c) - channel(b[0], c) || a[0] - b[0]);
    let cut = 0;
    for (let seen = 0; cut < sorted.length - 1 && seen < box.total / 2; cut++) seen += sorted[cut][1];
    boxes.splice(boxes.indexOf(box), 1, measure(sorted.slice(0, cut)), measure(sorted.slice(cut)));
  }
  const to = new Map([[bg, [...BACKGROUND]]]);
  for (const box of boxes) for (const [key] of box.entries) to.set(key, box.mean.map(Math.round));
  const out = { w, h, rgba: new Uint8ClampedArray(w * h * 4) };
  keys.forEach((key, i) => out.rgba.set([...to.get(key), 255], i * 4));
  return out;
}

const hireFile = (n) => `${NEW}/hires/hire_${String(n).padStart(2, '0')}.png`;

const readHire = (n) => readFace(hireFile(n));

function readFace(file) {
  const { width: w, height: h, rgba } = decodePng(readFileSync(join(ROOT, file)));
  if (w !== 64 || h !== 64) throw new Error(`${file} is ${w} x ${h}, not 64 x 64`);
  return { w, h, rgba: new Uint8ClampedArray(rgba) };
}

/** The painted hire faces, repaired and cut to the colours the format holds. */
export const prepareHires = () => Array.from({ length: HIRE_COUNT }, (_, i) => {
  const face = readHire(i + 1);
  if (i < FIRST_SHEET) for (const y of [61, 62, 63]) face.rgba.copyWithin(y * 256, 60 * 256, 61 * 256);
  if (i + 1 === ORANGE.face) {
    const like = { skin: meanSkin(readHire(ORANGE.like), hireFile(ORANGE.like)) };
    const mine = { skin: meanSkin(face, hireFile(ORANGE.face)) };
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const c = get(face, x, y);
      if (isSkin(c)) set(face, x, y, tone(c, like, mine));
    }
  }
  return reduceColours(face, DIGITS.length);
});

/** The enemy commander, as painted: the game scrambles the picture itself. */
export const prepareCommander = () => reduceColours(readFace(`${NEW}/face_krail.png`), DIGITS.length);

/** Colours as 'rrggbb', and 64 rows of 64 indexes into them. */
function bake(rgba, label) {
  const palette = [];
  const rows = Array.from({ length: 64 }, (_, y) => Array.from({ length: 64 }, (_, x) => {
    const hex = get({ rgba }, x, y).map((v) => v.toString(16).padStart(2, '0')).join('');
    if (!palette.includes(hex)) palette.push(hex);
    return palette.indexOf(hex);
  }));
  if (palette.length > DIGITS.length) throw new Error(`${label} has ${palette.length} colours; the format holds ${DIGITS.length}`);
  return { palette, rows: rows.map((row) => row.map((i) => DIGITS[i]).join('')) };
}

const entry = (fields, { palette, rows }) => [
  ...Object.entries(fields).map(([key, value]) => `    ${key}: ${JSON.stringify(value)},`),
  `    palette: ${JSON.stringify(palette)},`,
  '    rows: [',
  ...rows.map((row) => `      '${row}',`),
  '    ],',
].join('\n');

export function renderFacesModule(portraits, hires, commander) {
  const mixing = Object.entries(portraits).map(([name, { rgba, ...measures }]) =>
    `  ${name}: {\n${entry(measures, bake(rgba, `portrait ${name}`))}\n  },`);
  const painted = hires.map(({ rgba }, i) => `  {\n${entry({}, bake(rgba, `hire face ${i + 1}`))}\n  },`);
  return `// Generated by scripts/build-faces.mjs from the pictures in art-src. Do not edit.
import type { BakedFace, BakedPortrait, FaceName } from './facemix';

export const FACE_DATA: Record<FaceName, BakedPortrait> = {
${mixing.join('\n')}
};

export const HIRE_DATA: BakedFace[] = [
${painted.join('\n')}
];

export const COMMANDER_DATA: BakedFace = {
${entry({}, bake(commander.rgba, 'the commander'))}
};
`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const portraits = preparePortraits();
  const hires = prepareHires();
  writeFileSync(join(ROOT, 'src/art/faces.generated.ts'), renderFacesModule(portraits, hires, prepareCommander()));
  console.log(`wrote src/art/faces.generated.ts: ${Object.keys(portraits).length} portraits, ${hires.length} hire faces`);
}
