import { CREATURE_ART } from './creatures.generated';
import type { Figure, FigureView, Pose } from './figure';
import type { EnemyRole } from '../core/types';

// The hybrid creatures and what they come from: original art built by scripts/build-creatures.mjs.
const CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&()*+,-/:;<=>?@[]^_{|}~';
const REMAINS = {
  palette: ['#14120f', '#3c5a1e', '#6fbf3a'],
  rows: [
    '................',
    '..0.......00....',
    '.01000..00110...',
    '..0112001220....',
    '.0012210122100..',
    '..012222222100..',
    '...00111110.....',
    '................',
  ],
};

/** A story mission's generator, and the wreck it leaves. */
const GENERATOR = {
  palette: ['#14120f', '#4a525c', '#8b95a1', '#ffd24d', '#ff5a5a'],
  rows: [
    ...Array<string>(16).fill('................'), // a figure is two tiles tall; the machine fills the lower one
    '................',
    '.....000000.....',
    '....02222220....',
    '....02433420....',
    '....02222220....',
    '..000111111000..',
    '.02220133102220.',
    '.02120133102120.',
    '.02220133102220.',
    '.02120111102120.',
    '.02220133102220.',
    '.01110111101110.',
    '00000000000000..',
    '.0111111111110..',
    '.0000000000000..',
    '................',
  ],
};
const WRECK = {
  palette: ['#14120f', '#4a525c', '#8b95a1', '#ff8a2e'],
  rows: [
    '................',
    '................',
    '.......3........',
    '..0...030...0...',
    '.020.0110..0210.',
    '.01120111001120.',
    '0112111111121110',
    '.00000000000000.',
  ],
};

const made = new Map<string, Figure>();

/** A figure from palette rows, as wide as they are; its name keys the atlas cache. */
function figure(name: string, art: { palette: string[]; rows: string[] }): Figure {
  let f = made.get(name);
  if (!f) {
    const pixels = art.rows.flatMap((row) => [...row].map((c) => (c === '.' ? null : art.palette[CHARS.indexOf(c)])));
    made.set(name, (f = { name: `creature_${name}`, width: art.rows[0].length, height: art.rows.length, pixels }));
  }
  return f;
}

/** How long each of the four frames of a portal's and an egg's idle loop shows. */
export const SPAWNER_FRAME_MS = 250;

/** The figure of a hybrid, portal or egg; null for everyone else. A hybrid has no throwing pose: it stands.
 *  A portal and an egg take `frame`, which wraps round their loop. */
export function creatureFigure(role?: EnemyRole, view: FigureView = 's', pose: Pose = 'stand', frame = 0): Figure | null {
  if (role === 'portal' || role === 'egg') {
    const still = `${role}_${frame % 4}`;
    return figure(still, CREATURE_ART[still]);
  }
  if (role === 'generator') return figure('generator', GENERATOR);
  if (role !== 'riftstalker' && role !== 'broodwarden') return null;
  const name = `${role}_${view}_${pose === 'throw' ? 'stand' : pose}`;
  return figure(name, CREATURE_ART[name]);
}

/** What any of them leaves on the floor. */
export const creatureRemains = (role?: EnemyRole): Figure => (role === 'generator' ? figure('wreck', WRECK) : figure('remains', REMAINS));
