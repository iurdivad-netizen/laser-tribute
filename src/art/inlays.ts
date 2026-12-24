import type { ThemeId } from '../core/themes';
import { cellHash } from './theme';
import type { Figure } from './figure';

/** The width and height of an inlay in tiles, and in pixels. */
export const INLAY_TILES = 3;
const SIZE = INLAY_TILES * 16;

/** The colour of the pixel at (x, y) of an inlay, or null where the floor shows. `r` is the distance to the centre. */
const PAINT: Record<ThemeId, (x: number, y: number, r: number) => string | null> = {
  // a landing mark in worn paint: a ring, a cross of four bars and a dot
  base: (x, y, r) => {
    const [dx, dy] = [Math.abs(x - 23.5), Math.abs(y - 23.5)];
    if (r > 19 && r < 22.5) return '#433c23';
    if (r < 3) return '#433c23';
    if (r > 6 && r < 16 && Math.min(dx, dy) < 2) return '#383a3f';
    return null;
  },
  // a woven rug with a fringe
  timber: (x, y) => {
    const [ex, ey] = [Math.min(x, 47 - x), Math.min(y, 47 - y)];
    if (ey < 6 || ex < 2) return null;
    if (ex < 4) return y % 2 ? '#715f3b' : null;
    const e = Math.min(ex - 4, ey - 6);
    if (e === 0) return '#220f0d';
    if (e === 2 || e === 3) return (x + y) % 6 < 3 ? '#66502b' : '#4d1e18';
    if (e < 6) return '#3e1714';
    const d = (Math.abs(x - 23.5) + Math.abs(y - 23.5)) % 12;
    return d < 2 ? '#66502b' : d < 6 ? '#4d1e18' : '#3e1714';
  },
  // a floor hatch: a striped frame round a grating
  steel: (x, y) => {
    const e = Math.min(x, y, 47 - x, 47 - y);
    if (e < 4) return null;
    if (e === 4 || e === 9) return '#0e1319';
    if (e < 9) return (x + y) % 10 < 5 ? '#514424' : '#171c23';
    if (x === 23 || x === 24 || y === 23 || y === 24) return '#435262';
    return x % 4 < 2 ? '#0e1217' : '#2e3a47';
  },
  // a shallow pool with a wet rim and a few ripples
  cave: (x, y) => {
    const a = Math.atan2(y - 23.5, x - 23.5);
    const r = Math.hypot(x - 23.5, (y - 23.5) * 1.35) + 1.8 * Math.sin(a * 3 + 1) + 1.2 * Math.sin(a * 5);
    if (r > 21) return null;
    if (r > 19) return '#37453c';
    if (r > 18) return '#0a1418';
    if (y % 7 === 3 && (x + y * 3) % 17 < 5 && r < 15) return '#316570';
    return r > 13 ? '#12292f' : '#0e323a';
  },
  // a sun in mosaic
  stone: (x, y, r) => {
    if (r > 22) return null;
    if (r > 20.5) return '#16141a';
    if (r > 18) return (Math.floor(Math.atan2(y - 23.5, x - 23.5) * 9.55 + 30) % 2 ? '#403620' : '#2d2631');
    if (r > 17) return '#16141a';
    const ray = Math.abs(((Math.atan2(y - 23.5, x - 23.5) / Math.PI) * 4 + 8.5) % 1 - 0.5);
    if (r < 5) return '#493d22';
    if (r < 6) return '#16141a';
    return ray < 0.5 * (1 - (r - 6) / 11) ? '#403620' : '#221f29';
  },
};

const built = new Map<string, Figure>();

/** One tile of the inlay of a theme: column `tx` and row `ty`, each 0 to 2. Worn: here and there the floor shows through. */
export function inlayImage(theme: ThemeId, tx: number, ty: number): Figure {
  const name = `inlay@${theme}.${tx}${ty}`;
  let fig = built.get(name);
  if (!fig) {
    const worn = theme === 'cave' ? 0 : 9;
    const pixels = Array.from({ length: 256 }, (_, p) => {
      const [x, y] = [tx * 16 + (p % 16), ty * 16 + (p >> 4)];
      if ((cellHash(x, y) >>> 7) % 100 < worn) return null;
      return PAINT[theme](x, y, Math.hypot(x - (SIZE - 1) / 2, y - (SIZE - 1) / 2));
    });
    built.set(name, (fig = { name, width: 16, height: 16, pixels }));
  }
  return fig;
}
