import type { ThemeId } from '../core/themes';
import { E, N, NE, NW, S, SE, SW, W } from '../render/wallmask';
import type { Figure } from './figure';

/** The dark the soldier sprites use for their outline. */
export const OUTLINE = '#0b0c12';
/** Rows of the wall's top that show above its front, where the front is in sight. */
export const CAP_ROWS = 5;

/** Five tones each, dark to light: the top of the wall, and its front. Concrete has two more for its painted band. */
interface Stuff { cap: readonly string[]; face: readonly string[] }

const STUFF: Record<ThemeId, Stuff> = {
  base: { cap: ['#2e323a', '#434853', '#515763', '#626977', '#8b93a1'], face: ['#393c42', '#5a5e64', '#74787c', '#8b8f90', '#aeb1ab', '#56664a', '#46543d'] },
  timber: { cap: ['#2d2014', '#46331f', '#55402a', '#694f33', '#94724a'], face: ['#3a2616', '#6a4829', '#86603a', '#a1794b', '#c79c63'] },
  steel: { cap: ['#1f2a36', '#31404f', '#3d4f61', '#4c6277', '#7e98b0'], face: ['#273542', '#44586b', '#5b7389', '#7690a7', '#a9c0d3'] },
  cave: { cap: ['#1d2622', '#2d3a33', '#38473f', '#47594e', '#6b8272'], face: ['#1f2925', '#3b4a41', '#516357', '#697e6e', '#91a893'] },
  stone: { cap: ['#2f3037', '#474952', '#565963', '#696d78', '#989da9'], face: ['#393a41', '#62656e', '#7e828b', '#999da6', '#c3c7cd'] },
};

/** A steady number from 0 to 1 for a pixel of a picture. */
function speck(x: number, y: number, salt: number): number {
  let h = Math.imul(x + 11, 374761393) ^ Math.imul(y + 29, 668265263) ^ Math.imul(salt + 5, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The tone of the front of a wall at column x and row y (0 under the top, 10 at the floor); `v` is the variant. */
const FACES: Record<ThemeId, (x: number, y: number, v: number) => number> = {
  // poured panels: a seam, the holes of the form ties, streaks of damp
  base: (x, y, v) => {
    if (x === 0) return 0;
    if (x === 1) return 3;
    if (y === 3 && (x === 4 || x === 12)) return 0;
    if (y > 7) return y === 8 ? 0 : 1;
    if (y > 4) return speck(x, y, v) < 0.08 ? 2 : y === 7 ? 6 : 5; // a band of worn paint
    if (v === 1 && x > 6 && x < 9 && y < 7 - (x % 2)) return 1;
    if (v === 2 && (x + y === 13 || x + y === 14 && y > 4)) return 0;
    return speck(x, y, v) < 0.12 ? 1 : speck(x >> 2, y >> 1, v + 7) > 0.6 ? 3 : 2;
  },
  // long level boards between posts
  timber: (x, y, v) => {
    if (x < 3) return x === 2 ? 0 : y === 2 || y === 8 ? 0 : 4 - x;
    const board = Math.floor(y / 3);
    if (y % 3 === 2) return 0;
    if ((x === 4 || x === 14) && y % 3 === 0) return 4;
    if (x === 5 + ((board * 5 + v * 3) % 8)) return 1;
    return y % 3 === 0 ? 3 : speck(x >> 1, y, v) < 0.25 ? 1 : 2;
  },
  // bolted plates over a dark kick plate
  steel: (x, y, v) => {
    if (x % 8 === 7) return 0;
    if (y > 7) return y === 8 ? 0 : (x + y) % 4 < 2 ? 1 : 0;
    if ((x % 8 === 1 || x % 8 === 5) && (y === 1 || y === 6)) return 4;
    if (v % 2 === 1 && x > 8 && y > 1 && y < 6) return y % 2 === 0 ? 0 : 2; // a vent
    if (y === 0) return 4;
    return x % 8 === 0 ? 3 : 2;
  },
  // broken rock: boulders of uneven size, each lit from above left, darker towards the floor
  cave: (x, y, v) => {
    let [near, next, tone, dx, dy] = [99, 99, 0, 0, 0];
    for (let i = 0; i < 6; i++) {
      const [px, py] = [i * 3 + speck(i, 0, v) * 2, (i % 2) * 5 + 1 + speck(i, 1, v) * 4];
      const ddx = ((x - px + 24) % 16) - 8; // the rocks go on over the tile edge
      const d = Math.hypot(ddx, (y - py) * 1.2);
      if (d < near) [next, near, tone, dx, dy] = [near, d, speck(i, 2, v), ddx, y - py];
      else if (d < next) next = d;
    }
    if (next - near < 0.8) return 0;
    const lit = dx + dy * 1.5 < -1.5 ? 1 : dx + dy * 1.5 > 2.5 ? -1 : 0;
    return Math.max(0, Math.min(4, 2 + lit + (tone > 0.75 ? 1 : 0) - (y > 7 ? 1 : 0)));
  },
  // dressed blocks under a moulding
  stone: (x, y, v) => {
    if (y === 0) return 4;
    if (y === 1) return 0;
    const course = y < 6 ? 0 : 1;
    const joint = course === 0 ? 5 : 12;
    if (y === 6 || y === 10) return 0;
    if (x === joint) return 0;
    if (y === 2 || y === 7) return 4;
    if (x === (joint + 1) % 16) return 3;
    return speck(x, y, v) < 0.1 ? 1 : speck(course + v * 2, x < joint ? 0 : 1, 2) > 0.5 ? 3 : 2;
  },
};

/** The tone of the top of a wall. */
const CAPS: Record<ThemeId, (x: number, y: number, v: number) => number> = {
  base: (x, y, v) => (x === 0 || y === 0 ? 1 : (x === 3 || x === 12) && (y === 3 || y === 12) ? 3 : speck(x, y, v) < 0.1 ? 1 : speck(x, y, v) > 0.94 ? 3 : 2),
  timber: (x, y, v) => (x === 7 || x === 8 ? 1 : speck(x, y >> 2, v) < 0.25 ? 1 : 2),
  steel: (x, y) => (x % 8 === 0 || y % 8 === 0 ? 1 : x % 8 === 4 && y % 8 === 4 ? 3 : 2),
  cave: (x, y, v) => (speck(x >> 1, y >> 1, v) < 0.25 ? 1 : speck(x >> 2, y >> 2, v + 3) > 0.7 ? 3 : 2),
  stone: (x, y, v) => (y % 8 === 0 || x === (y < 8 ? 4 : 12) ? 1 : speck(x, y, v) < 0.08 ? 3 : 2),
};

/** How far natural rock steps back from the open side at place i along it, 0 to 2 pixels. */
const ragged = (i: number, side: number, v: number): number => Math.floor(speck(i >> 1, side, v + 40) * 2.99);

/**
 * A wall tile seen a little from the front: the top of the wall, and below it the front where the tile to the south is
 * open. Open sides of `mask` get an outline with a lit rim inside. Rock has a ragged edge: its missing pixels are null.
 */
export function buildWall(theme: ThemeId, mask: number, v: number): Figure {
  const { cap, face } = STUFF[theme];
  const pixels: (string | null)[] = [];
  const front = (mask & S) !== 0;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      let c: string | null = front && y >= CAP_ROWS ? face[FACES[theme](x, y - CAP_ROWS, v)] : cap[CAPS[theme](x, y, v)];
      const rock = theme === 'cave';
      const n = mask & N ? y - (rock ? ragged(x, 0, v) : 0) : 99;
      const w = mask & W ? x - (rock ? ragged(y, 1, v) : 0) : 99;
      const e = mask & E ? 15 - x - (rock ? ragged(y, 2, v) : 0) : 99;
      const depth = Math.min(n, w, e);
      if (depth < 0) c = null;
      else if (depth === 0) c = OUTLINE;
      else if (depth === 1 && !(front && y >= CAP_ROWS)) c = e === 1 && n > 1 && w > 1 ? cap[3] : cap[4];
      else if (front && y === CAP_ROWS - 1) c = cap[4]; // the lip over the front
      else if (front && y === CAP_ROWS) c = face[0];
      else if (front && y === 15) c = OUTLINE;
      else if ((mask & NE && x === 15 && y === 0) || (mask & SE && x === 15 && y === 15) || (mask & SW && x === 0 && y === 15) || (mask & NW && x === 0 && y === 0)) c = OUTLINE;
      pixels.push(c);
    }
  }
  return { name: `wall@${theme}#${mask}.${v}`, width: 16, height: 16, pixels };
}

/** The leaf of a door, dark to light, and its bright part (a handle, a lamp). */
const LEAF: Record<ThemeId, readonly [string, string, string, string]> = {
  base: ['#4a2d12', '#a8662a', '#d08a3c', '#ffd98a'],
  timber: ['#17352f', '#357565', '#58a08b', '#ffe0a0'], // painted: bare wood would vanish in a wooden wall
  steel: ['#4a260f', '#b8661f', '#e8923a', '#9ff0ff'],
  cave: ['#4a3016', '#9a6a2c', '#c8903f', '#f0d090'],
  stone: ['#3a2013', '#8a4f26', '#b9783c', '#f2d9a8'],
};

/**
 * A door tile. `side` is a door in a wall that runs up and down: seen from above, a thin leaf across the way. Otherwise it
 * stands in the front of a wall, under the wall's top. The pixels round the leaf are null: the floor shows there.
 */
export function buildDoor(theme: ThemeId, side: boolean, open: boolean): Figure {
  const { cap, face } = STUFF[theme];
  const [dark, mid, light, bright] = LEAF[theme];
  const pixels: (string | null)[] = Array(256).fill(null);
  const box = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pixels[y * 16 + x] = c;
  };
  if (side) {
    box(3, 0, 12, 2, OUTLINE); // the two posts, where the wall ends
    box(4, 0, 11, 1, face[3]);
    box(3, 13, 12, 15, OUTLINE);
    box(4, 14, 11, 15, cap[4]);
    if (open) { // folded back against the upper post
      box(0, 3, 12, 6, OUTLINE);
      box(1, 3, 11, 4, light);
      box(1, 5, 11, 5, mid);
      return { name: `door@${theme}:side:open`, width: 16, height: 16, pixels };
    }
    box(5, 2, 10, 14, OUTLINE);
    box(6, 2, 9, 13, mid);
    box(6, 2, 7, 13, light);
    box(6, 5, 9, 5, dark);
    box(6, 10, 9, 10, dark);
    box(8, 7, 9, 8, bright);
    return { name: `door@${theme}:side:closed`, width: 16, height: 16, pixels };
  }
  box(0, 0, 15, 0, OUTLINE);
  box(0, 1, 15, CAP_ROWS - 2, cap[2]);
  box(0, 1, 15, 1, cap[4]);
  box(0, CAP_ROWS - 1, 15, CAP_ROWS - 1, cap[4]);
  box(0, CAP_ROWS, 1, 15, face[3]);
  box(14, CAP_ROWS, 15, 15, face[1]);
  box(2, CAP_ROWS, 13, CAP_ROWS, OUTLINE);
  box(2, CAP_ROWS, 2, 15, OUTLINE);
  box(13, CAP_ROWS, 13, 15, OUTLINE);
  if (open) {
    box(3, CAP_ROWS + 1, 4, 15, light); // the leaf, folded in
    box(4, CAP_ROWS + 1, 4, 15, dark);
    return { name: `door@${theme}:front:open`, width: 16, height: 16, pixels };
  }
  box(3, 6, 12, 15, mid);
  box(3, 6, 12, 6, light);
  box(3, 15, 12, 15, dark);
  if (theme === 'steel') {
    box(7, 6, 8, 15, dark); // two sliding halves with a lit panel
    box(4, 9, 5, 9, bright);
    box(10, 9, 11, 9, bright);
    box(3, 12, 12, 12, dark);
  } else {
    for (const x of [6, 9]) box(x, 7, x, 14, dark);
    box(3, 8, 12, 8, face[0]);
    box(3, 13, 12, 13, face[0]);
    box(11, 10, 11, 11, bright);
  }
  return { name: `door@${theme}:front:closed`, width: 16, height: 16, pixels };
}
