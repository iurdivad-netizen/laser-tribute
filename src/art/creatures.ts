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
  if (role !== 'riftstalker' && role !== 'broodwarden') return null;
  const name = `${role}_${view}_${pose === 'throw' ? 'stand' : pose}`;
  return figure(name, CREATURE_ART[name]);
}

/** What any of them leaves on the floor. */
export const creatureRemains = (): Figure => figure('remains', REMAINS);
