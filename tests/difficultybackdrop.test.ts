import { describe, expect, it } from 'vitest';
import { drawDifficulty } from '../src/screens/difficulty';
import { BACKDROP_DIM, type TitleArtId } from '../src/screens/titleart';
import type { Art } from '../src/art/planetimages';
import { UI } from '../src/ui/frame';

const record = () => {
  const calls: { name: string; args: unknown[]; fill: string }[] = [];
  const state: Record<string, unknown> = { fillStyle: '' };
  const ctx = new Proxy({}, {
    get: (_t, name: string) => (name in state ? state[name] : (...args: unknown[]) => { calls.push({ name, args, fill: String(state.fillStyle) }); }),
    set: (_t, name: string, v) => { state[name] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
};

describe('the difficulty screen backdrop', () => {
  it('paints the title landscape behind the card and darkens it, like the other menu screens', () => {
    const { ctx, calls } = record();
    const art = { image: (id: string) => ({ id } as unknown as CanvasImageSource) } as unknown as Art<TitleArtId>;
    drawDifficulty(ctx, art);
    const firstPic = calls.findIndex((c) => c.name === 'drawImage');
    expect((calls[firstPic]?.args[0] as { id: string } | undefined)?.id).toBe('title_backdrop');
    const dim = calls.findIndex((c) => c.name === 'fillRect' && c.fill === BACKDROP_DIM);
    expect(dim).toBeGreaterThan(firstPic);
  });

  it('stays plain black without art', () => {
    const { ctx, calls } = record();
    drawDifficulty(ctx);
    expect(calls.filter((c) => c.name === 'drawImage')).toHaveLength(0);
    expect(calls.find((c) => c.name === 'fillRect')?.fill).toBe(UI.black);
  });
});
