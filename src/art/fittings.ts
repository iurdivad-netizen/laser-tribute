import type { ThemeId } from '../core/themes';
import type { Figure } from './figure';

/** What hangs on the front of a wall: 16 wide, 11 tall, laid over the front. `light` is the colour it shines in, if it does. */
interface Fitting { rows: string[]; light?: string }

const COLOURS: Record<string, string> = {
  k: '#0b0c12', d: '#2a2c33', g: '#5d626b', G: '#8f959e', w: '#e8ecef', r: '#9c2f2c', R: '#cf5040', y: '#e0a83a', Y: '#ffe9a0',
  o: '#d8702a', b: '#2a5d8c', c: '#56d8e8', C: '#d2fbff', n: '#5a3a1e', N: '#94683a', m: '#3f7a45', M: '#78b35a', p: '#6b4aa0', P: '#b88cf0',
};

/** The colour of firelight: the one light that flickers. */
export const FIRE_RGB = '255,150,60';

const lamp = (a: string, b: string, light: string): Fitting => ({
  light,
  rows: ['................', '......kkkk......', '.....kGGGGk.....', `.....k${a}${b}${b}${a}k.....`, `.....k${a}${b}${b}${a}k.....`, `......k${a}${a}k......`, '.......kk.......'],
});
const torch: Fitting = {
  light: FIRE_RGB,
  rows: ['.......o........', '......oYo.......', '.....oYYyo......', '.....oyYyo......', '......kNk.......', '.....kGGGk......', '......kNk.......', '......kNk.......', '.......k........'],
};

export const FITTINGS: Record<ThemeId, Fitting[]> = {
  base: [
    lamp('y', 'Y', '255,200,120'),
    { rows: ['', '...kkkkkkkkkk...', '...kwwwwwwwwk...', '...kwrrwggwwk...', '...kwrrwwwwwk...', '...kwwwwggggk...', '...kwggggwwwk...', '...kkkkkkkkkk...'] },
    { rows: ['', '..kkkkkkkkkkkk..', '..kGGGGGGGGGGk..', '..kddddddddddk..', '..kGGGGGGGGGGk..', '..kddddddddddk..', '..kGGGGGGGGGGk..', '..kkkkkkkkkkkk..'] },
    { rows: ['....kGGk........', '....kGgk........', '....kGgkkkkkkkkk', '....kGGGGGGGGGGG', '....kggggggggggg', '.....kkkkkkkkkkk'] },
  ],
  timber: [
    lamp('o', 'Y', '255,170,80'),
    { rows: ['', '..kkkkkkkkkkkk..', '..kNNNNNNNNNNk..', '..kNbbbNNbbbNk..', '..kNbcbNNbcbNk..', '..kNbbbNNbbbNk..', '..kNNNNNNNNNNk..', '..kkkkkkkkkkkk..'] },
    { rows: ['', '..k..k....k..k..', '..G..N....G..N..', '..G..N...GGG.N..', '.GGG.N....N..GG.', '..N..N....N..G..', '..N.kGk...N.....', '..N.kGk...N.....'] },
    { rows: ['', '.kkkkkkkkkkkkkk.', '.knMnnRRnnyynGk.', '.knMMnRRnnyynGk.', '.kNNNNNNNNNNNNk.', '..kn........nk..'] },
  ],
  steel: [
    lamp('c', 'C', '110,220,255'),
    { light: '90,230,160', rows: ['', '..kkkkkkkkkkkk..', '..kdddddddddGk..', '..kdMdddMdddrk..', '..kMdMdMdMMdGk..', '..kddMdMddddyk..', '..kkkkkkkkkkkk..'] },
    { rows: ['gkGGk...........', 'GkGgkkkkkkkkkkkk', 'GkGGGGGGGGGGGGGG', 'GkGggggggggggggg', 'GkGgkkkkkkkkkkkk', 'GkGgk...........', 'GkGgk...........', 'GkGgk...........', 'gkGgk...........', '.kkkk...........'] },
    { rows: ['', '...kkkkkkkkkk...', '...kykykykyyk...', '...kkykykykyk...', '...kkkkkkkkkk...'] },
  ],
  cave: [
    { light: '90,190,255', rows: ['', '.......k........', '......kCk..k....', '..k...kCck.kCk..', '.kCk.kCcbk.kck..', '.kck.kccbkkccbk.', '.kcbkkcbbkkcbbk.', '..kbbkkbbkkkkk..', '...kkkkkkk......'] },
    { light: '130,240,150', rows: ['', '...MM.....M.....', '..MMMM...MMM....', '...ww.....w..M..', '...w......w.MMM.', '.M.w........w...', 'MMM.............', '.w..............'] },
    { rows: ['', '.mm....m........', '.mMm..mMm...m...', '..m.m..m..mmMm..', '..m.....m...m...', '....m.......m...', '............m...'] },
    { rows: ['.nn..........nn.', '.nNnnnnnnnnnnNn.', '.nNNNNNNNNNNNNn.', '.nNnnnnnnnnnnNn.', '.nN..........Nn.', '.nN..........Nn.', '.nN..........Nn.', '.nN..........Nn.', '.nN..........Nn.', '.nN..........Nn.', '.nn..........nn.'] },
  ],
  stone: [
    torch,
    { rows: ['...yyyyyyyyyy...', '...krrRRRRrrk...', '...krrRyyRrrk...', '...krRyRRyRrk...', '...krrRyyRrrk...', '...krrRRRRrrk...', '...krrRRRRrrk...', '...krrkrrkrrk...', '....kk.kk.kk....'] },
    { rows: ['', '....kkkkkkkk....', '....kddddddk....', '....kdGdGdGk....', '....kdGdGdGk....', '....kdGdGdGk....', '....kdGdGdGk....', '....kkkkkkkk....'] },
    { rows: ['', '.....kkkkkk.....', '....kGGwwGGk....', '....kGkGGkGk....', '....kGGGGGGk....', '.....kGkkGk.....', '......kkkk......'] },
  ],
};

const built = new Map<string, Figure>();

/** The picture of a fitting; index 0 of every theme is its lamp. */
export function fittingImage(theme: ThemeId, i: number): Figure {
  const name = `fitting@${theme}.${i}`;
  let fig = built.get(name);
  if (!fig) {
    const rows = FITTINGS[theme][i].rows;
    const pixels = Array.from({ length: 11 * 16 }, (_, p) => COLOURS[rows[p >> 4]?.[p % 16] ?? '.'] ?? null);
    built.set(name, (fig = { name, width: 16, height: 11, pixels }));
  }
  return fig;
}
