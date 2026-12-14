import type { Figure } from './figure';
import type { EnemyRole } from '../core/types';

// The hybrid creatures and what they come from: original code-drawn placeholders, one view each ('.' is clear, a digit
// picks the colour). Sprites from a generator can replace them.
type Art = { palette: string[]; rows: string[]; height: number };
const ART: Record<'riftstalker' | 'broodwarden' | 'portal' | 'egg' | 'remains', Art> = {
  riftstalker: { height: 32, palette: ['#0d1416', '#1f5c63', '#3aa6a0', '#c56bff', '#f0d0ff', '#cfd8d8'], rows: [
    '......0000......',
    '.....022220.....',
    '....02222220....',
    '....02111120....',
    '....01344310....',
    '....01133110....',
    '.....011110.....',
    '...0001221000...',
    '..022212212220..',
    '.02220122102220.',
    '.02100111100120.',
    '.02100222200120.',
    '.05100111100150.',
    '.05501222210550.',
    '.05001122110050.',
    '.05001222210050.',
    '..00.012210.00..',
    '.....011110.....',
    '....01100110....',
    '....01200210....',
    '...0120..0210...',
    '...010....010...',
    '..0550....0550..',
    '..000......000..',
  ] },
  broodwarden: { height: 32, palette: ['#1c0f06', '#7a4410', '#c97d1e', '#ffc24d', '#9be03a', '#e8dcc0'], rows: [
    '..50........05..',
    '..050......050..',
    '...0500000050...',
    '..002222222200..',
    '.02233222233220.',
    '.02342222224320.',
    '0222442222442220',
    '0122222222222210',
    '0111222332221110',
    '.01112222221110.',
    '0500111111110050',
    '050.01222210.050',
    '050.00111100.050',
    '00.0120000210.00',
    '...012....210...',
    '..012......210..',
    '.010........010.',
    '.050........050.',
  ] },
  portal: { height: 32, palette: ['#14062b', '#5a1fa8', '#9a4dff', '#d9b3ff', '#ffffff'], rows: [
    '.....000000.....',
    '...0022222200...',
    '..022333333220..',
    '..023311113320..',
    '.02311000011320.',
    '.02310000001320.',
    '0231000440001320',
    '0231004334001320',
    '0231004334001320',
    '0231000440001320',
    '.02310000001320.',
    '.02311000011320.',
    '..023311113320..',
    '..022333333220..',
    '...0022222200...',
    '.....000000.....',
  ] },
  egg: { height: 32, palette: ['#2a1a05', '#8a5a12', '#d99a2b', '#ffd873', '#6fbf3a'], rows: [
    '.....0000.......',
    '....023320......',
    '...02333320.....',
    '..0233342220....',
    '..0234222420....',
    '.023222222220...',
    '.022224222220...',
    '.022222222421...',
    '.012422222221...',
    '.012222242211...',
    '..01222222110...',
    '..00111111100...',
    '0440000000004400',
    '0000000000000000',
  ] },
  remains: { height: 16, palette: ['#14120f', '#3c5a1e', '#6fbf3a'], rows: [
    '................',
    '..0.......00....',
    '.01000..00110...',
    '..0112001220....',
    '.0012210122100..',
    '..012222222100..',
    '...00111110.....',
    '................',
  ] },
};

const made = new Map<keyof typeof ART, Figure>();

function figure(name: keyof typeof ART): Figure {
  let f = made.get(name);
  if (!f) {
    const { palette, rows, height } = ART[name];
    const all = [...Array<string>(height - rows.length).fill('.'.repeat(16)), ...rows];
    const pixels = all.flatMap((row) => [...row].map((c) => (c === '.' ? null : palette[Number(c)])));
    made.set(name, (f = { name: `creature_${name}`, width: 16, height, pixels }));
  }
  return f;
}

/** The figure of a hybrid, portal or egg; null for everyone else. */
export const creatureFigure = (role?: EnemyRole): Figure | null =>
  role === 'riftstalker' || role === 'broodwarden' || role === 'portal' || role === 'egg' ? figure(role) : null;

/** What any of them leaves on the floor. */
export const creatureRemains = (): Figure => figure('remains');
