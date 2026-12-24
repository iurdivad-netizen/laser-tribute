import { describe, expect, it } from 'vitest';
import { drawGallery } from '../src/art/gallery';
import { IMAGE_NAMES } from '../scripts/figures-lib.mjs';
import { SPRITE_NAMES, SPRITE_ROWS } from '../src/art/sprites';

describe('drawGallery', () => {
  it('draws every sprite once in a 48 px cell (16 px ones enlarged three times), then the fourteen images and the thirty-two soldiers, inside the canvas', () => {
    const drawn: { name: string; x: number; y: number; scale: number }[] = [];
    const figures: { name: string; flip: boolean; x?: number; y?: number }[] = [];
    const art = {
      draw: (_ctx: unknown, name: string, x: number, y: number, opts?: { scale?: number }) => {
        drawn.push({ name, x, y, scale: opts?.scale ?? 1 });
        return true;
      },
      drawImage: (_ctx: unknown, fig: { name: string }, x: number, y: number, opts?: { flip?: boolean }) => {
        figures.push({ name: fig.name, flip: !!opts?.flip, x, y });
        return true;
      },
    };
    const translates: { x: number; y: number }[] = [];
    const ctx = new Proxy({}, {
      get: (_t, k) => (k === 'translate' ? (x: number, y: number) => translates.push({ x, y }) : () => undefined),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    drawGallery(ctx, art as never);
    expect(drawn.map((d) => d.name)).toEqual([...SPRITE_NAMES]);
    expect(SPRITE_NAMES).toHaveLength(15);
    for (const d of drawn) {
      expect(d.scale * SPRITE_ROWS[d.name as (typeof SPRITE_NAMES)[number]].length).toBe(48);
      expect(d.x).toBeGreaterThanOrEqual(0);
      expect(d.x + 48).toBeLessThanOrEqual(480);
      expect(d.y + 48).toBeLessThanOrEqual(360);
    }
    expect(figures).toHaveLength(111); // 14 images, 32 soldiers, 5 themes x 6 tile pieces, 5 themes x 2 props, then 5 themes x 5 wall variants
    expect(new Set(figures.map((f) => f.name)).size).toBe(111); // the base strip shows three of its nine floors
    expect(figures.slice(0, 14).map((f) => f.name)).toEqual([...IMAGE_NAMES].slice(0, 14));
    for (const f of figures.slice(46, 76)) { // the theme strips, drawn at 1x without translate: inside the canvas, above the sample text
      expect(f.x!).toBeGreaterThanOrEqual(0);
      expect(f.x! + 16).toBeLessThanOrEqual(480);
      expect(f.y! + 16).toBeLessThanOrEqual(352);
    }
    for (const f of figures.slice(76, 86)) { // the props: one row at y 362, above the wall variants
      expect(f.y).toBe(362);
      expect(f.x! + 16).toBeLessThanOrEqual(480);
    }
    for (const f of figures.slice(86)) { // the wall variants: one row at y 382, inside the 400-pixel canvas
      expect(f.y).toBe(382);
      expect(f.x! + 16).toBeLessThanOrEqual(480);
      expect(f.y! + 16).toBeLessThanOrEqual(400);
    }
    for (const f of figures.slice(14, 46)) { // the soldiers, 48x44 at 1x, clear of the sample text
      expect(f.x! + 48).toBeLessThanOrEqual(480 + 8);
      expect(f.y! + 44).toBeLessThanOrEqual(298);
    }
    expect(translates).toHaveLength(14); // the strips use no translate
    for (const t of translates) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x + 32).toBeLessThanOrEqual(480);
      expect(t.y + 64).toBeLessThanOrEqual(352); // above the sample text
    }
  });
});
