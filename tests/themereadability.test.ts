import { describe, expect, it } from 'vitest';
import type { Figure } from '../src/art/figure';
import { INLAY_TILES, inlayImage } from '../src/art/inlays';
import { luminance } from '../src/art/recolour';
import { THEMES, doorImage, roomFloor, tileImage, wallImage } from '../src/art/theme';
import { THEME_IDS } from '../src/core/themes';
import { S } from '../src/render/wallmask';

const SQUAD = '#174fa2';
const ENEMY = '#852131';
const METAL = '#d0d0d0';
const BLOOD = '#b3262c';

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
/** The opening of a door in the front of a wall (its frame is the same open and closed), with the floor in its gaps. */
const opening = (id: string, open: boolean): Figure => {
  const floor = tileImage(id, 'floor', false, 0, 0);
  const f = doorImage(id, false, open);
  return { ...f, pixels: f.pixels.map((p, i) => (i % 16 > 2 && i % 16 < 13 && i >> 4 > 5 ? p ?? floor.pixels[i] : null)) };
};
const meanLum = (f: Figure) => {
  const px = f.pixels.filter((p): p is string => p !== null);
  return px.reduce((s, p) => s + luminance(p), 0) / px.length;
};
const meanRgb = (f: Figure): [number, number, number] => {
  const px = f.pixels.filter((p): p is string => p !== null);
  const sum = [0, 0, 0];
  for (const p of px) [1, 3, 5].forEach((i, k) => { sum[k] += parseInt(p.slice(i, i + 2), 16); });
  return sum.map((v) => v / px.length) as [number, number, number];
};
const hue = ([r, g, b]: [number, number, number]) => {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** Every floor a room of the theme can have. */
const floors = (id: string) => [tileImage(id, 'floor', false, 0, 0), ...Array.from({ length: 120 }, (_, i) => roomFloor(id, i, i % 7, i % 5))];
const worst = (id: string, against: string) => Math.min(...floors(id).map((f) => contrast(meanLum(f), luminance(against))));

describe('every theme keeps the map readable', () => {
  const baseSquad = worst('base', SQUAD);
  const baseEnemy = worst('base', ENEMY);

  for (const id of THEME_IDS) {
    describe(THEMES[id].name, () => {
      it('keeps soldiers and enemies readable against its floors (at least 80% of the base contrast)', () => {
        // compare the margin over 1 (no contrast): 80% of the base margin, not 80% of the ratio
        expect(worst(id, SQUAD) - 1).toBeGreaterThanOrEqual((baseSquad - 1) * 0.8);
        expect(worst(id, ENEMY) - 1).toBeGreaterThanOrEqual((baseEnemy - 1) * 0.8);
      });

      it('keeps the item icons and the blood pool visible on its floors', () => {
        expect(worst(id, METAL)).toBeGreaterThanOrEqual(3);
        expect(worst(id, BLOOD)).toBeGreaterThanOrEqual(1.6);
      });

      it('keeps soldiers, enemies and blood readable on the inlays in its floors', () => {
        const plain = tileImage(id, 'floor', false, 0, 0);
        for (let i = 0; i < INLAY_TILES ** 2; i++) {
          const f = inlayImage(id, i % INLAY_TILES, Math.floor(i / INLAY_TILES));
          const lum = meanLum({ ...f, pixels: f.pixels.map((p, k) => p ?? plain.pixels[k]) });
          expect(contrast(lum, luminance(SQUAD)) - 1, `squad on ${f.name}`).toBeGreaterThanOrEqual((baseSquad - 1) * 0.8);
          expect(contrast(lum, luminance(ENEMY)) - 1, `enemy on ${f.name}`).toBeGreaterThanOrEqual((baseEnemy - 1) * 0.8);
          expect(contrast(lum, luminance(BLOOD)), `blood on ${f.name}`).toBeGreaterThanOrEqual(1.6);
        }
      });

      it('shows a side door open and closed as clearly different pictures', () => {
        const [open, closed] = [doorImage(id, true, true), doorImage(id, true, false)];
        expect(open.pixels.filter((p, i) => p !== closed.pixels[i]).length).toBeGreaterThanOrEqual(80);
      });

      it('tells wall, door and floor apart', () => {
        const wall = wallImage(id, S);
        const door = opening(id, false);
        for (const floor of floors(id)) expect(meanLum(wall) - meanLum(floor), floor.name).toBeGreaterThanOrEqual(0.04);
        for (const other of [...floors(id), wall]) {
          const dl = Math.abs(meanLum(door) - meanLum(other));
          const dh = hueGap(hue(meanRgb(door)), hue(meanRgb(other)));
          expect(dl >= 0.04 || dh >= 40, `door against ${other.name}: lum ${dl.toFixed(3)} hue ${dh.toFixed(0)}`).toBe(true);
        }
      });
    });
  }

  it('records the base numbers the rules compare against', () => {
    expect(baseSquad).toBeGreaterThan(1);
    expect(baseEnemy).toBeGreaterThan(1);
    expect(worst('base', BLOOD)).toBeGreaterThanOrEqual(1.8);
  });
});

describe('review fixes', () => {
  for (const id of THEME_IDS) {
    it(`${THEMES[id].name}: the open door reads as a passage and differs from the closed one`, () => {
      const open = meanLum(opening(id, true));
      const closed = meanLum(opening(id, false));
      const floor = meanLum(tileImage(id, 'floor', false, 0, 0));
      expect(closed - open, 'closed against open').toBeGreaterThanOrEqual(0.03);
      expect(open - floor, 'open door against floor').toBeLessThanOrEqual(0.07);
    });

    it(`${THEMES[id].name}: the three floors have the same mean brightness (an even floor pattern)`, () => {
      const m = [0, 1, 2].map((v) => meanLum(tileImage(id, 'floor', false, v, 0)));
      expect(Math.max(...m) - Math.min(...m)).toBeLessThan(0.003);
    });

    it(`${THEMES[id].name}: every ramp gets lighter from shadow to mid to light`, () => {
      for (const ramp of Object.values(THEMES[id].ramps ?? {})) {
        expect(luminance(ramp.mid)).toBeGreaterThan(luminance(ramp.shadow));
        expect(luminance(ramp.light)).toBeGreaterThan(luminance(ramp.mid));
      }
    });
  }
});
