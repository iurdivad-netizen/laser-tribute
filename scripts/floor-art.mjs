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

export const FLOOR_IMAGES = {
  floor_timber: { palette: GREYS, rows: TIMBER },
  floor_steel: { palette: GREYS, rows: STEEL },
  floor_cave: { palette: GREYS, rows: CAVE },
  floor_stone: { palette: GREYS, rows: STONE },
};
