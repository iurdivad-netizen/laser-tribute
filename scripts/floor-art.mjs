/**
 * One floor per theme, drawn by code in seven grey tones: the theme's gradient map (src/art/theme.ts) turns the greys into
 * its colours. Nothing here depends on which way the light falls, because the converter mirrors and turns each floor for
 * two more variants. Every pattern repeats at the tile edge, so neighbouring tiles join without a seam.
 */
const build = (fn) => Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => fn(x, y)).join(''));
const GREYS = { 0: '#0f0f0f', 1: '#1b1b1b', 2: '#2a2a2a', 3: '#3a3a3a', 4: '#4c4c4c', 5: '#626262', 6: '#7c7c7c' };
const noise = (x, y, n) => ((Math.imul(x + 3, 73856093) ^ Math.imul(y + 5, 19349663)) >>> 0) % n;

// Planks in four courses, two boards to a course with the joints staggered, a nail at each end and a few lines of grain.
const JOINT = [3, 11, 7, 15];
const TIMBER = build((x, y) => {
  const course = y >> 2;
  const row = y & 3;
  if (row === 3) return '0';
  const from = (x - JOINT[course] + 16) % 16;
  if (from === 0 || from === 8) return '1';
  const board = from < 8 ? 0 : 1;
  if (row === 1 && (from === 1 || from === 7 || from === 9 || from === 15)) return '5'; // a nail at each end of a board
  if (row === 1 && (x + course * 5 + board * 3) % 6 < 2) return '2';
  if (row === 2 && (x * 3 + course * 7 + board * 5) % 11 === 0) return '2';
  return ['3', '4', '3', '2'][(course + board * 2) % 4];
});

// Diamond-plate: four 8 x 8 panels per tile, a dark seam round each, a rivet in each corner and short diagonal treads
// that turn the other way in every 4 x 4 block.
const STEEL = build((x, y) => {
  const cx = x & 7;
  const cy = y & 7;
  if (cx === 7 || cy === 7) return '0';
  if ((cx === 0 || cx === 6) && (cy === 0 || cy === 6)) return '5';
  const u = x & 3;
  const v = y & 3;
  const turn = ((x >> 2) + (y >> 2)) & 1;
  if (turn === 0 ? u === v : u + v === 3) return '5';
  if (turn === 0 ? (u + 1) % 4 === v : (u + v) % 4 === 0) return '2';
  return '3';
});

// Cracked rock: seven plates of three tones, found as the nearest of seven points on the wrapped tile, a dark crack where two
// plates meet, and a few specks.
const PLATES = [[2, 3], [9, 1], [13, 7], [5, 10], [11, 13], [1, 14], [7, 6]];
const CAVE = build((x, y) => {
  const d = PLATES.map(([px, py]) => Math.hypot(Math.min(Math.abs(x - px), 16 - Math.abs(x - px)), Math.min(Math.abs(y - py), 16 - Math.abs(y - py))));
  const near = Math.min(...d);
  const second = [...d].sort((p, q) => p - q)[1];
  if (second - near < 1.1) return '0';
  const n = noise(x, y, 11);
  if (n === 0) return '1';
  if (n === 1) return '5';
  return ['3', '2', '4'][d.indexOf(near) % 3];
});

// Flagstones: a course of long slabs with a joint at x 6 and one of shorter slabs with a joint at x 13, laid so the joints do
// not line up, with a chip or two and some speckle. No raised edge: the walls are the brick, the floor should not look like it.
const STONE = build((x, y) => {
  const course = y < 10 ? 0 : 1;
  if (y === 9 || y === 15) return '0';
  if (x === (course === 0 ? 6 : 13)) return '0';
  const n = noise(x, y, 9);
  if (n === 0) return '2';
  if (n === 1) return '4';
  if (course === 0 && x > 6 && (x - 6) + (y - 3) === 9) return '1'; // a crack across the long slab
  return course === 0 ? '3' : (x < 13 ? '2' : '3');
});

// The concrete theme's two other floors, in its own colours (it has no gradient map): long plates with a staggered joint, and
// a worn plate with two rivets gone, a pale scuffed patch and gouges.
const CONCRETE = { a: '#33353c', b: '#1c1d22', c: '#434550', d: '#2a2b33', e: '#3d3f49', f: '#646774', g: '#16171b', h: '#232429' };
const PLATE = build((x, y) => {
  const row = y >> 3;
  const joint = row === 0 ? 4 : 12;
  if (y === 7 || y === 15 || x === joint) return 'b';
  if (y === 0 || y === 8 || x === (joint + 1) % 16) return 'e';
  if (x === (joint + 5) % 16 && (y & 7) === 3) return 'f';
  if (x === (joint + 6) % 16 && (y & 7) === 4) return 'g';
  if (noise(x, y, 11) === 0) return 'c';
  if (noise(x + 9, y, 13) === 0) return 'd';
  return 'a';
});
const GOUGES = [[3, 4], [4, 5], [5, 5], [6, 6], [11, 9], [12, 10], [12, 11], [13, 12], [8, 2], [9, 3]];
const WORN = build((x, y) => {
  if (x === 15 || y === 15) return 'b';
  if (GOUGES.some(([gx, gy]) => gx === x && gy === y)) return 'h';
  if ((x === 2 && y === 2) || (x === 12 && y === 12)) return 'f';
  if ((x === 3 && y === 3) || (x === 13 && y === 13)) return 'g';
  if (x === 0 || y === 0) return 'e';
  if (Math.hypot(x - 7.5, y - 6.5) < 4.5 && noise(x, y, 3) !== 0) return 'c';
  if (noise(x, y, 9) === 0) return 'd';
  return 'a';
});

export const FLOOR_IMAGES = {
  floor_plate: { palette: CONCRETE, rows: PLATE },
  floor_worn: { palette: CONCRETE, rows: WORN },
  floor_timber: { palette: GREYS, rows: TIMBER },
  floor_steel: { palette: GREYS, rows: STEEL },
  floor_cave: { palette: GREYS, rows: CAVE },
  floor_stone: { palette: GREYS, rows: STONE },
};
