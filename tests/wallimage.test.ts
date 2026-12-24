import { describe, expect, it } from 'vitest';
import { luminance } from '../src/art/recolour';
import { doorImage, wallImage } from '../src/art/theme';
import { CAP_ROWS, OUTLINE } from '../src/art/walls';
import { THEME_IDS } from '../src/core/themes';
import { E, N, NE, NW, S, SE, SW, W } from '../src/render/wallmask';

const MASKS = [0, N, S, E | S, N | E | W, N | E | S | W, NE, N | S, E | W];
const mean = (px: (string | null)[]) => {
  const seen = px.filter((p): p is string => p !== null);
  return seen.reduce((s, p) => s + luminance(p), 0) / seen.length;
};

describe('wallImage', () => {
  it('gives every theme and mask a 16x16 figure, cached: the same object every call', () => {
    for (const id of THEME_IDS) {
      for (const mask of MASKS) {
        const f = wallImage(id, mask, 3, 4);
        expect([f.width, f.height, f.pixels.length]).toEqual([16, 16, 256]);
        expect(wallImage(id, mask, 3, 4), `${id} ${mask}`).toBe(f);
      }
    }
  });

  it('shows a front, lighter than the top, only where the south side is open', () => {
    for (const id of THEME_IDS) {
      const front = wallImage(id, S).pixels.slice((CAP_ROWS + 1) * 16, 15 * 16);
      const top = wallImage(id, 0).pixels.slice((CAP_ROWS + 1) * 16, 15 * 16);
      expect(mean(front), id).toBeGreaterThan(mean(top));
    }
  });

  it('outlines open sides, and leaves gaps only at the ragged edge of rock', () => {
    for (const id of THEME_IDS) {
      const row = wallImage(id, N).pixels.slice(0, 16);
      if (id === 'cave') expect(row.every((p) => p === null || p === OUTLINE)).toBe(true);
      else expect(row.every((p) => p === OUTLINE), id).toBe(true);
      expect(wallImage(id, 0).pixels).not.toContain(null);
    }
  });

  it('outlines the east and west sides, and one pixel for an inner corner', () => {
    for (let y = 2; y < 14; y++) {
      expect(wallImage('stone', E).pixels[y * 16 + 15]).toBe(OUTLINE);
      expect(wallImage('stone', W).pixels[y * 16]).toBe(OUTLINE);
    }
    const plain = wallImage('stone', 0).pixels;
    for (const [bit, at] of [[NE, 15], [SE, 255], [SW, 240], [NW, 0]]) {
      const px = wallImage('stone', bit).pixels;
      expect(px.flatMap((p, i) => (p !== plain[i] ? [i] : []))).toEqual([at]);
      expect(px[at]).toBe(OUTLINE);
    }
  });

  it('gives different themes different walls, and unknown ids the base one', () => {
    expect(new Set(THEME_IDS.map((id) => wallImage(id, S).pixels.join())).size).toBe(THEME_IDS.length);
    expect(wallImage('swamp', N)).toBe(wallImage('base', N));
    expect(wallImage('constructor', 0)).toBe(wallImage('base', 0));
    expect(doorImage('swamp', true, false)).toBe(doorImage('base', true, false));
  });
});
