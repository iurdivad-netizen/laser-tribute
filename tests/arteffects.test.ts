import { describe, expect, it } from 'vitest';
import { Effects, aimPoint } from '../src/render/effects';
import { STAB_LANDS_MS } from '../src/art/creatures';

const T = 16;
const sprites = (fx: Effects, now: number) => fx.frames(now).filter((d) => d.type === 'sprite');
const names = (fx: Effects, now: number) => sprites(fx, now).map((d) => (d as { name: string }).name);

describe('shot effects', () => {
  const shot = (hit: boolean) => ({
    type: 'shot' as const, unitId: 'p1', targetId: 'e1', mode: 'snap' as const, hit, crit: false, damage: hit ? 30 : 0,
    from: { x: 2, y: 3 }, impact: { x: 6, y: 3 },
  });

  type Fx = { key: string; frame: number; x: number; y: number; flip: boolean; alpha: number };
  const fxs = (fx: Effects, now: number) => fx.frames(now).filter((d) => d.type === 'fx') as Fx[];

  it('a shot flashes at the muzzle, a little out from the chest towards the target, and plays its frames', () => {
    const fx = new Effects();
    fx.add([shot(true)], 0);
    const first = fxs(fx, 10).find((d) => d.key.startsWith('muzzle'))!;
    expect(first).toMatchObject({ key: 'muzzle_e', frame: 0, x: 2 * T + 8 + 6, y: 3 * T - 6, flip: false });
    expect(fxs(fx, 150).find((d) => d.key === 'muzzle_e')!.frame).toBeGreaterThan(0);
    expect(fxs(fx, 1000)).toEqual([]);
  });

  it('the muzzle flash turns with the shot, and a shot to the west mirrors it', () => {
    const at = (from: { x: number; y: number }, impact: { x: number; y: number }) => {
      const fx = new Effects();
      fx.add([{ ...shot(true), from, impact }], 0);
      return fxs(fx, 10).find((d) => d.key.startsWith('muzzle'))!;
    };
    expect(at({ x: 5, y: 5 }, { x: 5, y: 1 })).toMatchObject({ key: 'muzzle_n', flip: false });
    expect(at({ x: 5, y: 5 }, { x: 5, y: 9 })).toMatchObject({ key: 'muzzle_s' });
    expect(at({ x: 5, y: 5 }, { x: 8, y: 8 })).toMatchObject({ key: 'muzzle_se', flip: false });
    expect(at({ x: 5, y: 5 }, { x: 1, y: 1 })).toMatchObject({ key: 'muzzle_ne', flip: true });
    expect(at({ x: 5, y: 5 }, { x: 1, y: 5 })).toMatchObject({ key: 'muzzle_e', flip: true });
  });

  it('a long gun point-blank flashes and sparks the way it is fired, without a streak flying back', () => {
    const fx = new Effects();
    fx.add([{ ...shot(true), from: { x: 1, y: 1 }, impact: { x: 2, y: 1 } }], 0, { muzzle: () => ({ x: 25, y: -11 }) });
    expect(fxs(fx, 10).find((d) => d.key.startsWith('muzzle'))).toMatchObject({ key: 'muzzle_e', x: 16 + 25, y: 16 - 11, flip: false });
    expect(fxs(fx, 110).find((d) => d.key.startsWith('hit'))).toMatchObject({ key: 'hit_e', flip: false });
    expect(fx.frames(20).some((d) => d.type === 'line')).toBe(false);
  });

  it('a hit sparks on the target, a miss chips where it lands, as the streak arrives, then fade', () => {
    const play = (hit: boolean) => {
      const fx = new Effects();
      fx.add([shot(hit)], 0);
      return fx;
    };
    const hit = play(true);
    expect(fxs(hit, 50).some((d) => d.key === 'hit_e')).toBe(false); // the streak is still flying
    expect(fxs(hit, 110).find((d) => d.key === 'hit_e')).toMatchObject({ x: 6 * T + 8, y: 3 * T - 6, alpha: 1 });
    expect(fxs(hit, 360).find((d) => d.key === 'hit_e')!.alpha).toBeLessThan(1);
    const miss = play(false);
    expect(fxs(miss, 110).map((d) => d.key)).toEqual(['footstep_e', 'muzzle_e', 'miss_e']);
  });

  type Line = { from: { x: number; y: number }; to: { x: number; y: number }; alpha: number };
  const lines = (fx: Effects, now: number) => fx.frames(now).filter((d) => d.type === 'line') as Line[];

  it('a bright streak flies from the chest of the shooter to the chest of the target, with a faint trail behind it', () => {
    const fx = new Effects();
    fx.add([shot(true)], 0);
    const from = { x: 2 * T + 8, y: 3 * T + 8 - 14 };
    const to = { x: 6 * T + 8, y: 3 * T + 8 - 14 };
    expect(aimPoint({ x: 1, y: 1 })).toEqual({ x: 16 + 8, y: 16 + 8 - 14 });
    const head = (now: number) => Math.max(...lines(fx, now).map((l) => l.to.x));
    expect(head(20)).toBeGreaterThan(from.x);
    expect(head(20)).toBeLessThan(head(60));
    expect(head(60)).toBeLessThan(to.x);
    expect(head(120)).toBe(to.x);
    const streak = lines(fx, 40).find((l) => l.alpha === 1)!;
    expect(streak.to.x - streak.from.x).toBeGreaterThan(0);
    expect(streak.to.x - streak.from.x).toBeLessThanOrEqual(12);
    const trail = lines(fx, 40).find((l) => l.alpha < 1)!;
    expect(trail.from).toEqual(from);
    expect(lines(fx, 150).every((l) => l.alpha < 1)).toBe(true); // the streak has landed; only the trail is left
  });

  it('the trail fades, and is gone after the shot', () => {
    const fx = new Effects();
    fx.add([shot(true)], 0);
    const trail = (now: number) => lines(fx, now).find((l) => l.alpha < 1)!.alpha;
    expect(trail(150)).toBeLessThan(trail(40));
    expect(lines(fx, 1000)).toEqual([]);
  });
});

describe('stab, death, grenade and reload effects', () => {
  it('a stab thrusts from the chest towards the target, turned to its heading', () => {
    const fx = new Effects();
    fx.add([{ type: 'stab', unitId: 'p1', targetId: 'e1', hit: true, damage: 60, from: { x: 1, y: 1 }, at: { x: 2, y: 1 } }], 0);
    expect(fx.frames(STAB_LANDS_MS - 40).filter((d) => d.type === 'fx')).toEqual([{ type: 'fx', key: 'stab_e', frame: 0, x: 1 * T + 8, y: 1 * T - 6, flip: false, alpha: 1 }]);
    const south = new Effects();
    south.add([{ type: 'stab', unitId: 'p1', targetId: 'e1', hit: false, damage: 0, from: { x: 1, y: 1 }, at: { x: 1, y: 2 } }], 0);
    expect(south.frames(STAB_LANDS_MS - 40).find((d) => d.type === 'fx')).toMatchObject({ key: 'stab_s' });
    expect(fx.frames(5000)).toEqual([]);
  });

  type Fx = { key: string; frame: number; x: number; y: number; flip: boolean };
  const blasts = (fx: Effects, now: number) => fx.frames(now).filter((d) => d.type === 'fx') as Fx[];

  it('each grenade blows with its own pixelfx blast on the middle of the tile it lands on, played through once', () => {
    for (const [kind, key] of [['frag', 'frag_e'], ['incendiary', 'incendiary_e'], ['flash', 'flashbang_e'], ['smoke', 'smokepop_e']] as const) {
      const fx = new Effects();
      fx.reducedMotion = true;
      fx.add([{ type: 'grenade', kind, hazards: [], stunned: [], unitId: 'p1', at: { x: 10, y: 5 }, hits: [], doorsDestroyed: [] }], 0);
      expect(blasts(fx, 10), kind).toEqual([{ type: 'fx', key, frame: 0, x: 10 * T + 8, y: 5 * T + 8 + (kind === 'smoke' ? 20 : 0), flip: false, alpha: 1 }]); // the smoke pop's point is at the foot of its cloud
      expect(blasts(fx, 300)[0].frame, kind).toBeGreaterThan(0);
      expect(sprites(fx, 50), kind).toEqual([]); // the old code-made boom, bang and puff are gone
      expect(fx.frames(5000), kind).toEqual([]);
    }
  });

  it('a flashbang whites out its tile and fades', () => {
    const fx = new Effects();
    fx.add([{ type: 'grenade', kind: 'flash', hazards: [], stunned: [], unitId: 'p1', at: { x: 1, y: 1 }, hits: [], doorsDestroyed: [] }], 0);
    const rect = fx.frames(50).find((d) => d.type === 'rect') as { x: number; y: number; alpha: number };
    expect(rect).toMatchObject({ x: T, y: T });
    expect(rect.alpha).toBeLessThan(1);
  });

  it('never picks a frame outside the animation, at any moment of its life', () => {
    const fx = new Effects();
    fx.add([
      { type: 'grenade', kind: 'frag', hazards: [], stunned: [], unitId: 'p1', at: { x: 3, y: 3 }, hits: [], doorsDestroyed: [] },
      { type: 'stab', unitId: 'p1', targetId: 'e1', hit: true, damage: 60, from: { x: 1, y: 1 }, at: { x: 2, y: 1 } },
    ], 0);
    const allowed = new Set(['boom_0', 'boom_1', 'boom_2', 'boom_3', 'boom_4', 'slash_0', 'slash_1', 'spark']);
    for (let t = -50; t < 600; t += 1) {
      for (const d of sprites(fx, t)) expect(allowed.has((d as { name: string }).name)).toBe(true);
    }
  });
});

describe('drawing the frames', () => {
  it('stamps sprites through the atlas with their scale and resets the alpha afterwards', () => {
    const fx = new Effects();
    fx.reducedMotion = true; // no hit-stop: this test is about the spark's own drawing
    fx.add([{ type: 'burned', unitId: 'e1', at: { x: 4, y: 4 }, damage: 3 }], 0);
    const drawn: unknown[][] = [];
    const art = { draw: (...a: unknown[]) => { drawn.push(a); return true; } };
    const alphas: number[] = [];
    const ctx = {
      set globalAlpha(v: number) { alphas.push(v); },
      fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
      set fillStyle(_v: string) {}, set strokeStyle(_v: string) {}, set lineWidth(_v: number) {},
    } as unknown as CanvasRenderingContext2D;
    fx.draw(ctx, 50, art as never);
    expect(drawn).toHaveLength(1);
    expect(drawn[0][1]).toBe('spark');
    expect(drawn[0][4]).toEqual({ scale: 1 });
    expect(alphas[alphas.length - 1]).toBe(1);
  });

  it('draws nothing for sprites when no atlas is given, and does not throw', () => {
    const fx = new Effects();
    fx.add([{ type: 'burned', unitId: 'e1', at: { x: 4, y: 4 }, damage: 3 }], 0);
    const ctx = { fillRect() {}, set globalAlpha(_v: number) {} } as unknown as CanvasRenderingContext2D;
    expect(() => fx.draw(ctx, 50)).not.toThrow();
  });
});
