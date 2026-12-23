import { DIGITS, FACES, canvas, set, type BakedFace, type BakedPortrait, type FaceName, type Pixels, type Portrait } from './facemix';
import { COMMANDER_DATA, FACE_DATA, HIRE_DATA } from './faces.generated';

function decode({ palette, rows }: BakedFace): Pixels {
  const colours = palette.map((hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  const face = canvas(64, 64, [0, 0, 0]);
  rows.forEach((row, y) => [...row].forEach((digit, x) => set(face, x, y, colours[DIGITS.indexOf(digit)])));
  return face;
}

const portrait = ({ palette, rows, ...measures }: BakedPortrait): Portrait => ({ ...measures, rgba: decode({ palette, rows }).rgba });

/** The six portraits faces are mixed from. */
export const PORTRAITS = Object.fromEntries(FACES.map((name) => [name, portrait(FACE_DATA[name])])) as Record<FaceName, Portrait>;

/** The painted faces the hires wear. */
export const HIRES: Pixels[] = HIRE_DATA.map(decode);

/** The enemy commander, before the broadcast scrambles the picture. */
export const COMMANDER_FACE: Pixels = decode(COMMANDER_DATA);
