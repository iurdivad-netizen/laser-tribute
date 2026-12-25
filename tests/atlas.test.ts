import { describe, expect, it } from 'vitest';
import { Atlas, KEPT_PICTURES, type CanvasLike } from '../src/art/atlas';
import { PALETTE } from '../src/art/palette';
import { SPRITE_ROWS } from '../src/art/sprites';
import { FIGURE_H, FIGURE_W, soldierFigure } from '../src/art/figure';

interface Op { colour: string; x: number; y: number; w: number; h: number }

class FakeCanvas implements CanvasLike {
  ops: Op[] = [];
  constructor(public width: number, public height: number) {}
  getContext() {
    const canvas = this;
    let colour = '';
    return {
      set fillStyle(v: unknown) { colour = String(v); },
      get fillStyle() { return colour; },
      fillRect(x: number, y: number, w: number, h: number) { canvas.ops.push({ colour, x, y, w, h }); },
    };
  }
}

function makeAtlas() {
  const canvases: FakeCanvas[] = [];
  const atlas = new Atlas((w, h) => {
    const c = new FakeCanvas(w, h);
    canvases.push(c);
    return c;
  });
  return { atlas, canvases };
}

function fakeCtx() {
  const calls: unknown[][] = [];
  const ctx = { drawImage: (...a: unknown[]) => { calls.push(a); } } as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

describe('Atlas', () => {
  it('bakes a sprite once, one rectangle per opaque pixel in the palette colour', () => {
    const { atlas, canvases } = makeAtlas();
    const { ctx, calls } = fakeCtx();
    expect(atlas.draw(ctx, 'splash', 0, 0)).toBe(true);
    expect(atlas.draw(ctx, 'splash', 16, 0)).toBe(true);
    expect(canvases).toHaveLength(1);
    expect(calls).toHaveLength(2);
    const opaque = SPRITE_ROWS.splash.join('').replace(/\./g, '').length;
    expect(canvases[0].ops).toHaveLength(opaque);
    expect(canvases[0].ops[0].colour).toBe(PALETTE.k); // the outline is the first opaque pixel in reading order
    expect(canvases[0].ops.every((o) => o.w === 1 && o.h === 1)).toBe(true);
  });

  it('draws the baked canvas at the rounded position and size', () => {
    const { atlas, canvases } = makeAtlas();
    const { ctx, calls } = fakeCtx();
    atlas.draw(ctx, 'splash', 32.4, 47.6);
    expect(calls[0]).toEqual([canvases[0], 32, 48, 16, 16]);
  });

  it('scales a sprite by whole factors', () => {
    const { atlas, canvases } = makeAtlas();
    const { ctx, calls } = fakeCtx();
    atlas.draw(ctx, 'spark', 10, 20, { scale: 3 });
    expect(calls[0]).toEqual([canvases[0], 10, 20, 48, 48]);
  });

  it('keeps a mirrored copy as a separate cache entry with the pixels mirrored', () => {
    const { atlas, canvases } = makeAtlas();
    const { ctx } = fakeCtx();
    atlas.draw(ctx, 'slash_0', 0, 0);
    atlas.draw(ctx, 'slash_0', 0, 0, { flip: true });
    atlas.draw(ctx, 'slash_0', 0, 0, { flip: true });
    expect(canvases).toHaveLength(2);
    const key = (o: Op) => `${o.x},${o.y},${o.colour}`;
    const plain = new Set(canvases[0].ops.map(key));
    const mirrored = new Set(canvases[1].ops.map((o) => key({ ...o, x: 15 - o.x })));
    expect(mirrored).toEqual(plain);
  });

  it('draws nothing and does not throw when there is no canvas', () => {
    const atlas = new Atlas(() => null);
    const { ctx, calls } = fakeCtx();
    expect(atlas.draw(ctx, 'splash', 0, 0)).toBe(false);
    expect(atlas.draw(ctx, 'slash_0', 0, 0, { flip: true })).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it('the default atlas in a plain Node environment has no canvas and stays silent', () => {
    const atlas = new Atlas();
    const { ctx, calls } = fakeCtx();
    expect(() => atlas.draw(ctx, 'splash', 0, 0)).not.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe('Atlas figures', () => {
  it('keeps a limited number of pictures: the one unused longest goes, and is drawn again when needed', () => {
    const { atlas, canvases } = makeAtlas();
    const { ctx } = fakeCtx();
    const pic = (n: number) => ({ name: `pic${n}`, width: 1, height: 1, pixels: ['#fff'] });
    for (let n = 0; n < KEPT_PICTURES; n++) atlas.drawImage(ctx, pic(n), 0, 0);
    atlas.drawImage(ctx, pic(0), 0, 0); // used again, so pic1 is now the oldest
    atlas.drawImage(ctx, pic(KEPT_PICTURES), 0, 0);
    expect(canvases).toHaveLength(KEPT_PICTURES + 1);
    expect(canvases[1].width).toBe(0); // its memory is handed back at once
    atlas.drawImage(ctx, pic(0), 0, 0);
    expect(canvases).toHaveLength(KEPT_PICTURES + 1);
    expect(atlas.drawImage(ctx, pic(1), 0, 0)).toBe(true);
    expect(canvases).toHaveLength(KEPT_PICTURES + 2);
  });

  it('bakes a figure once, one rectangle per opaque pixel in its own colour, and draws it 1:1', () => {
    const { atlas, canvases } = makeAtlas();
    const { ctx, calls } = fakeCtx();
    const f = soldierFigure('squad', 4, 'rifle');
    expect(atlas.drawImage(ctx, f, 32.4, 47.6)).toBe(true);
    expect(atlas.drawImage(ctx, f, 0, 0)).toBe(true);
    expect(canvases).toHaveLength(1);
    expect(canvases[0].width).toBe(FIGURE_W);
    expect(canvases[0].height).toBe(FIGURE_H);
    expect(calls[0]).toEqual([canvases[0], 32, 48, FIGURE_W, FIGURE_H]);
    expect(canvases[0].ops).toHaveLength(f.pixels.filter((p) => p !== null).length);
    expect(canvases[0].ops.every((o) => o.w === 1 && o.h === 1)).toBe(true);
    const first = f.pixels.findIndex((p) => p !== null);
    expect(canvases[0].ops[0]).toMatchObject({ x: first % FIGURE_W, y: Math.floor(first / FIGURE_W), colour: f.pixels[first] });
  });

  it('keeps a mirrored copy as a separate cache entry with the pixels mirrored', () => {
    const { atlas, canvases } = makeAtlas();
    const { ctx } = fakeCtx();
    const f = soldierFigure('squad', 1, 'rifle');
    atlas.drawImage(ctx, f, 0, 0);
    atlas.drawImage(ctx, f, 0, 0, { flip: true });
    atlas.drawImage(ctx, f, 0, 0, { flip: true });
    expect(canvases).toHaveLength(2);
    const key = (o: Op) => `${o.x},${o.y},${o.colour}`;
    const plain = new Set(canvases[0].ops.map(key));
    const mirrored = new Set(canvases[1].ops.map((o) => key({ ...o, x: FIGURE_W - 1 - o.x })));
    expect(mirrored).toEqual(plain);
  });

  it('draws nothing and does not throw when there is no canvas', () => {
    const atlas = new Atlas(() => null);
    const { ctx, calls } = fakeCtx();
    expect(atlas.drawImage(ctx, soldierFigure('enemy', 2, 'pistol'), 0, 0, { flip: true })).toBe(false);
    expect(calls).toHaveLength(0);
  });
});
