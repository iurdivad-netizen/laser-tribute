import { describe, expect, it, vi } from 'vitest';
import { Effects } from '../src/render/effects';
import { drawFireFx } from '../src/render/firefx';

vi.mock('../src/render/firefx', async (original) => ({ ...(await original<object>()), drawFireFx: vi.fn() }));

describe('footstep dust draw order', () => {
  it('is drawn by the floor pass only, never again over the figures', () => {
    const fx = new Effects();
    fx.add([{ type: 'moved', unitId: 'p1', from: { x: 1, y: 1 }, to: { x: 1, y: 2 } }], 1000);
    const ctx = {} as CanvasRenderingContext2D;
    fx.draw(ctx, 1010);
    expect(drawFireFx).not.toHaveBeenCalled();
    fx.drawDust(ctx, 1010);
    expect(vi.mocked(drawFireFx).mock.calls.map((c) => c[1])).toEqual(['footstep_e']);
  });
});
