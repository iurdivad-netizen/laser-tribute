import { describe, expect, it } from 'vitest';
import { NO_ART, type Art } from '../src/art/planetimages';
import { drawBackdrop, drawFaces, type TitleArtId } from '../src/screens/titleart';
import { onText, type TextRun } from '../src/ui/text';

interface Fill { style: string; x: number; y: number; w: number; h: number }
/** One `drawImage` call and where it lands across, after any translate and scale (low edge first). */
interface Image { args: unknown[]; left: number; right: number; flipped: boolean }

function record(draw: (ctx: CanvasRenderingContext2D) => void): { fills: Fill[]; images: Image[]; texts: TextRun[] } {
  const fills: Fill[] = [];
  const images: Image[] = [];
  const texts: TextRun[] = [];
  let style = '';
  let across = { move: 0, scale: 1 };
  const saved: (typeof across)[] = [];
  const calls: Record<string, (...args: number[]) => void> = {
    fillRect: (x, y, w, h) => void fills.push({ style, x, y, w, h }),
    save: () => void saved.push({ ...across }),
    restore: () => { across = saved.pop()!; },
    translate: (x) => { across.move += across.scale * x; },
    scale: (x) => { across.scale *= x; },
    drawImage: (...args: unknown[]) => {
      const [x, , w] = args.slice(-4) as number[];
      const ends = [across.move + across.scale * x, across.move + across.scale * (x + w)];
      images.push({ args, left: Math.min(...ends), right: Math.max(...ends), flipped: across.scale < 0 });
    },
  };
  const ctx = new Proxy({}, {
    get: (_t, k: string) => (k === 'fillStyle' ? style : calls[k] ?? (() => undefined)),
    set: (_t, k, v) => { if (k === 'fillStyle') style = String(v); return true; },
  }) as unknown as CanvasRenderingContext2D;
  const stop = onText((r) => texts.push(r));
  draw(ctx);
  stop();
  return { fills, images, texts };
}

const picture = {} as CanvasImageSource;
const painted: Art<TitleArtId> = { image: () => picture };

describe('the title backdrop', () => {
  it('draws a flat dark fill past every edge until the picture is there', () => {
    const { fills, images } = record((ctx) => drawBackdrop(ctx, NO_ART));
    expect(images).toEqual([]);
    const f = fills.find((r) => r.style === '#141213')!;
    expect(f.x).toBeLessThanOrEqual(-3000);
    expect(f.x + f.w).toBeGreaterThanOrEqual(3480);
    expect(f.y).toBeLessThanOrEqual(-3000);
    expect(f.y + f.h).toBeGreaterThanOrEqual(3400);
  });

  it('draws the picture at its place, over its mirror images', () => {
    const { images } = record((ctx) => drawBackdrop(ctx, painted));
    expect(images.at(-1)).toEqual({ args: [picture, -80, 0, 640, 400], left: -80, right: 560, flipped: false });
  });

  it('continues the picture to both sides as mirror images that overlap it by a pixel', () => {
    const { images } = record((ctx) => drawBackdrop(ctx, painted));
    expect(images.slice(0, -1).map((i) => [i.left, i.right, i.flipped])).toEqual([[-719, -79, true], [559, 1199, true]]);
  });

  it('fills above and below the picture with the colour of that edge, fading into it', () => {
    const { fills } = record((ctx) => drawBackdrop(ctx, painted));
    for (const [rgb, y0, y1, edge] of [['50,38,30', -3000, 0, 0], ['39,20,15', 400, 3400, 399]] as const) {
      const solid = fills.find((f) => f.style === `rgba(${rgb},1)` && f.y <= y0 && f.y + f.h >= y1)!;
      expect(solid, rgb).toBeDefined();
      expect(solid.x).toBeLessThanOrEqual(-3000);
      expect(solid.x + solid.w).toBeGreaterThanOrEqual(3480);
      // thinner bands of the same colour step into the picture, the one on the very edge the strongest
      const bands = fills.filter((f) => f !== solid && f.style.startsWith(`rgba(${rgb},`));
      expect(bands.length).toBeGreaterThan(2);
      const alpha = (f: Fill) => Number(f.style.slice(f.style.lastIndexOf(',') + 1, -1));
      const strongest = bands.reduce((a, b) => (alpha(b) > alpha(a) ? b : a));
      expect(edge >= strongest.y && edge < strongest.y + strongest.h, rgb).toBe(true);
      for (const b of bands) expect(b.y >= 0 && b.y + b.h <= 400, JSON.stringify(b)).toBe(true);
    }
  });
});

describe('the four faces on the title', () => {
  const NAMES = ['ALVAREZ', 'BRANDT', 'CHEN', 'DUBOIS'];

  it('draws them in a row with a name under each', () => {
    const faceOf = (name: string) => ({ name }) as unknown as CanvasImageSource;
    const { images, texts } = record((ctx) => drawFaces(ctx, faceOf));
    expect(images.map((i) => i.args)).toEqual([
      [{ name: 'Alvarez' }, 94, 300, 64, 64],
      [{ name: 'Brandt' }, 170, 300, 64, 64],
      [{ name: 'Chen' }, 246, 300, 64, 64],
      [{ name: 'Dubois' }, 322, 300, 64, 64],
    ]);
    expect(texts.map((r) => [r.text, r.x, r.y])).toEqual(NAMES.map((n, i) => [n, 126 + i * 76, 369]));
  });

  it('names the mercenaries even without face images', () => {
    const { images, texts } = record((ctx) => drawFaces(ctx, () => null));
    expect(images).toEqual([]);
    expect(texts.map((r) => r.text)).toEqual(NAMES);
  });
});
