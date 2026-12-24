import { CREATURE_ART } from './creatures.generated';
import type { Figure, FigureView } from './figure';
import type { CreatureRole, EnemyRole, Facing } from '../core/types';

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

/** The two that walk and fight, drawn in every view. */
export const isHybrid = (role?: EnemyRole): role is CreatureRole => role === 'riftstalker' || role === 'broodwarden';

/** How far a hybrid's head stands above its tile, for the marks that float over it. */
export const HYBRID_RISE = { riftstalker: 24, broodwarden: 18 } as const;

/** When each of the four attack frames starts, in ms: the riftstalker's shot has left at once and its arm comes down
 *  after it, the broodwarden winds up first and strikes on its third frame. */
export const STAB_LANDS_MS = 110;
const ATTACK_AT = { riftstalker: [0, 90, 180, 270], broodwarden: [0, 50, STAB_LANDS_MS, 240] } as const;
export const ATTACK_MS = 350;
export const FALL_MS = 420;
const FALL_FRAMES = 6;
const BREATH_MS = 600;
/** The rows that sink a pixel, from the top, as it breathes out: none, down to the shoulders, down to the waist. */
const BREATH = [0, 14, 22, 14];

/** What a unit is doing, and for how many ms; a step tells which leg it is on, and a blow which way it goes. Only soldiers aim, throw, stab, flinch, reload and heal. */
export interface UnitAct { pose: 'stand' | 'step0' | 'step1' | 'aim' | 'fire' | 'throw' | 'stab' | 'flinch' | 'reload' | 'heal' | 'fall'; age: number; dur: number; facing?: Facing }

/** The upper `rows` of a figure a pixel lower, over the row below them. */
function sunk(f: Figure, name: string, rows: number): Figure {
  const at = made.get(name);
  if (at) return at;
  const w = f.width;
  const pixels = [...Array<null>(w).fill(null), ...f.pixels.slice(0, rows * w), ...f.pixels.slice((rows + 1) * w)];
  const out = { ...f, name: `creature_${name}`, pixels };
  made.set(name, out);
  return out;
}

/** A figure flashed nearly white, for the moment it is hit; the outline stays. */
export function flashed(f: Figure): Figure {
  const key = `${f.name}_hit`;
  let out = made.get(key);
  if (!out) {
    const pale = (p: string): string => '#' + [1, 3, 5].map((i) => Math.round(parseInt(p.slice(i, i + 2), 16) * 0.3 + 178).toString(16)).join('');
    out = { ...f, name: key, pixels: f.pixels.map((p) => (p && parseInt(p.slice(1), 16) & 0xe0e0e0 ? pale(p) : p)) };
    made.set(key, out);
  }
  return out;
}

/** The soft shadow a unit stands on, drawn see-through. */
const shadow = (name: string, width: number, height: number): Figure => {
  const inside = (x: number, y: number) => ((x - (width - 1) / 2) / (width / 2)) ** 2 + ((y - (height - 1) / 2) / (height / 2)) ** 2 <= 1;
  return { name, width, height, pixels: Array.from({ length: width * height }, (_, i) => (inside(i % width, Math.floor(i / width)) ? '#000000' : null)) };
};
export const HYBRID_SHADOW = shadow('creature_shadow', 36, 9);
export const SOLDIER_SHADOW = shadow('soldier_shadow', 20, 7);

/** The figure of a hybrid in the middle of what it is doing. */
export function hybridFigure(role: CreatureRole, view: FigureView, { pose, age, dur }: UnitAct): Figure {
  const part = Math.max(0, Math.min(0.999, age / dur));
  if (pose === 'fall') return hybridFrame(role, `fall${Math.floor(part * FALL_FRAMES)}`);
  if (pose === 'fire') return hybridFrame(role, `${view}_fire${ATTACK_AT[role].filter((t) => age >= t).length - 1}`);
  if (pose === 'step0' || pose === 'step1') return hybridFrame(role, `${view}_walk${(pose === 'step0' ? 0 : 2) + Math.floor(part * 2)}`);
  const still = hybridFrame(role, `${view}_stand`);
  const rows = BREATH[Math.floor(age / BREATH_MS) % BREATH.length];
  return rows ? sunk(still, `${role}_${view}_breath${rows}`, rows) : still;
}

function hybridFrame(role: CreatureRole, frame: string): Figure {
  const name = `${role}_${frame}`;
  return figure(name, CREATURE_ART[name]);
}

/** The figure of a standing hybrid, a portal, an egg or a generator; null for everyone else.
 *  A portal and an egg take `frame`, which wraps round their loop. */
export function creatureFigure(role?: EnemyRole, view: FigureView = 's', frame = 0): Figure | null {
  if (role === 'portal' || role === 'egg') {
    const still = `${role}_${frame % 4}`;
    return figure(still, CREATURE_ART[still]);
  }
  if (role === 'generator') return figure('generator', GENERATOR);
  return isHybrid(role) ? hybridFrame(role, `${view}_stand`) : null;
}

/** What any of them leaves on the floor: a hybrid its body, drawn like a figure; the rest a tile of remains. */
export const creatureRemains = (role?: EnemyRole): Figure =>
  isHybrid(role) ? hybridFrame(role, 'dead') : role === 'generator' ? figure('wreck', WRECK) : figure('remains', REMAINS);
