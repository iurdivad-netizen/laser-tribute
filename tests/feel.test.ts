import { describe, expect, it } from 'vitest';
import { Effects, FEEL } from '../src/render/effects';
import type { GameEvent } from '../src/core/types';

const T = 16;
const shot = (over: Partial<Extract<GameEvent, { type: 'shot' }>> = {}): GameEvent => ({
  type: 'shot', unitId: 'p1', targetId: 'e1', mode: 'snap', hit: true, crit: false, damage: 30,
  from: { x: 2, y: 3 }, impact: { x: 6, y: 3 }, ...over,
});
const died: GameEvent = { type: 'died', unitId: 'e1', at: { x: 6, y: 3 } };
const texts = (fx: Effects, now: number) =>
  fx.frames(now).filter((d) => d.type === 'text') as { text: string; y: number; colour: string; alpha: number; scale: number }[];
const sideOf = (id: string) => (id.startsWith('p') ? ('player' as const) : ('enemy' as const));

describe('damage numbers', () => {
  it('a hit floats its damage above the target and rises as it ages', () => {
    const fx = new Effects();
    fx.add([shot()], 0, { sideOf });
    const early = texts(fx, 10)[0];
    const late = texts(fx, 400)[0];
    expect(early.text).toBe('30');
    expect(late.y).toBeLessThan(early.y);
    expect(texts(fx, 800)).toHaveLength(0);
  });

  it('is gold on an enemy, red on a soldier, grey MISS for a miss', () => {
    const fx = new Effects();
    fx.add([shot({ targetId: 'e1' })], 0, { sideOf });
    fx.add([shot({ unitId: 'e1', targetId: 'p1' })], 0, { sideOf });
    fx.add([shot({ hit: false, damage: 0 })], 0, { sideOf });
    const t = texts(fx, 10);
    expect(t.map((d) => d.colour)).toEqual(['#ffe14d', '#ff6b6b', '#9aa0b5']);
    expect(t[2].text).toBe('MISS');
  });

  it('a crit is drawn larger, and fades out at the end', () => {
    const fx = new Effects();
    fx.add([shot({ crit: true })], 0, { sideOf });
    expect(texts(fx, 10)[0].scale).toBe(2);
    expect(texts(fx, 90 + 690)[0].alpha).toBeLessThan(0.2); // 90 ms of crit freeze come first
  });

  it('shows nothing, shakes nothing and freezes nothing for what the player cannot see', () => {
    const fx = new Effects();
    fx.add([shot({ crit: true }), died], 0, { seen: [false, false] });
    expect(texts(fx, 10)).toHaveLength(0);
    expect(fx.shakeOffset(10)).toEqual({ x: 0, y: 0 });
  });
});

describe('screen shake', () => {
  it('a plain hit does not shake; a grenade does, then it settles by itself', () => {
    const fx = new Effects();
    fx.add([shot()], 0);
    expect(fx.shakeOffset(5)).toEqual({ x: 0, y: 0 });
    fx.add([{ type: 'grenade', kind: 'frag', hits: [], at: { x: 5, y: 5 } } as unknown as GameEvent], 1000);
    const moved = [1010, 1030, 1050, 1070, 1090, 1110].some((t) => {
      const o = fx.shakeOffset(t);
      return o.x !== 0 || o.y !== 0;
    });
    expect(moved).toBe(true);
    expect(fx.shakeOffset(2000)).toEqual({ x: 0, y: 0 });
  });

  it('is whole pixels and never above the maximum', () => {
    const fx = new Effects();
    fx.addTrauma(0, 5);
    for (let t = 0; t < 400; t += 7) {
      const o = fx.shakeOffset(t);
      expect(Number.isInteger(o.x) && Number.isInteger(o.y)).toBe(true);
      expect(Math.abs(o.x)).toBeLessThanOrEqual(8);
      expect(Math.abs(o.y)).toBeLessThanOrEqual(8);
    }
  });

  it('reduced motion turns shake and hit-stop off but keeps the numbers', () => {
    const fx = new Effects();
    fx.reducedMotion = true;
    fx.add([shot({ crit: true }), died], 0, { sideOf });
    expect(fx.shakeOffset(10)).toEqual({ x: 0, y: 0 });
    expect(texts(fx, 10)).toHaveLength(1);
    expect(texts(fx, 700 + 5)).toHaveLength(0); // no freeze added to its life
  });
});

describe('hit-stop', () => {
  it('a kill holds every running effect for its freeze time, then they carry on', () => {
    const fx = new Effects();
    fx.add([shot()], 0, { sideOf });
    const before = texts(fx, 100)[0].y;
    fx.add([died], 100);
    const hold = FEEL.kill.freeze;
    expect(texts(fx, 100 + hold - 1)[0].y).toBe(before);
    expect(texts(fx, 100 + hold + 100)[0].y).toBeLessThan(before);
    expect(texts(fx, 700 + hold - 5)).toHaveLength(1);
    expect(texts(fx, 700 + hold + 5)).toHaveLength(0);
  });

  it('freezes do not stack: two kills at once freeze for the longer one only', () => {
    const fx = new Effects();
    fx.add([shot()], 0, { sideOf });
    fx.add([died, died], 100);
    expect(texts(fx, 700 + FEEL.kill.freeze - 5)).toHaveLength(1);
    expect(texts(fx, 700 + FEEL.kill.freeze + 5)).toHaveLength(0);
  });

  it('a unit stops sliding while the world is frozen', () => {
    const fx = new Effects();
    fx.add([{ type: 'moved', unitId: 'e1', from: { x: 1, y: 1 }, to: { x: 2, y: 1 } }], 0);
    fx.hitStop(60, 80);
    expect(fx.unitOffset('e1', 60)).toEqual(fx.unitOffset('e1', 130));
  });

  it('is capped, so a long freeze can never lock the game', () => {
    const fx = new Effects();
    fx.add([shot()], 0, { sideOf });
    fx.hitStop(100, 10_000);
    expect(texts(fx, 700 + 125)).toHaveLength(0);
  });

  it('active() is true while anything is playing and false once it is all over', () => {
    const fx = new Effects();
    expect(fx.active(0)).toBe(false);
    fx.add([shot({ crit: true }), died], 0, { sideOf });
    expect(fx.active(100)).toBe(true);
    expect(fx.active(5000)).toBe(false);
  });
});

describe('eased moves', () => {
  const step = (x: number) => ({ type: 'moved' as const, unitId: 'e1', from: { x, y: 1 }, to: { x: x + 1, y: 1 } });

  it('a lone step eases out: it is past half way at half time', () => {
    const fx = new Effects();
    fx.add([step(1)], 0);
    expect(Math.abs(fx.unitOffset('e1', 60).x) / T).toBeLessThan(0.5);
  });

  it('steps of one walk stay linear: the second step is half way at half time', () => {
    const fx = new Effects();
    fx.add([step(1)], 0);
    fx.add([step(2)], 130);
    expect(Math.abs(fx.unitOffset('e1', 130 + 60).x) / T).toBeCloseTo(0.5, 5);
  });

  it('starts at the old tile and ends on the new one', () => {
    const fx = new Effects();
    fx.add([step(1)], 0);
    expect(fx.unitOffset('e1', 0).x).toBeCloseTo(-T, 5);
    expect(fx.unitOffset('e1', 121)).toEqual({ x: 0, y: 0 });
  });
});

describe('shot recoil and stagger', () => {
  const shot = (hit: boolean): GameEvent => ({
    type: 'shot', unitId: 'p1', targetId: 'e1', mode: 'snap', hit, crit: false, damage: 10, from: { x: 2, y: 2 }, impact: { x: 6, y: 2 },
  });

  it('kicks the shooter back and rocks a hit target away, both fading to nothing', () => {
    const fx = new Effects();
    fx.add([shot(true)], 0);
    expect(fx.unitOffset('p1', 10).x).toBeLessThan(0);
    expect(fx.unitOffset('e1', 100).x).toBeGreaterThan(0);
    expect(fx.unitOffset('p1', 200)).toEqual({ x: 0, y: 0 });
    expect(fx.unitOffset('e1', 400)).toEqual({ x: 0, y: 0 });
  });

  it('a burst kicks the shooter once, 3 px that settle back, with one puff of dust at the feet', () => {
    const fx = new Effects();
    fx.add([shot(true), shot(false), shot(true)], 0);
    expect(fx.unitOffset('p1', 0).x).toBe(-3);
    expect(Math.round(fx.unitOffset('p1', 75).x)).toBeGreaterThanOrEqual(-2);
    expect(fx.frames(10).filter((d) => d.type === 'fx' && d.key === 'footstep_e')).toHaveLength(1);
  });

  it('does not move a target that was missed', () => {
    const fx = new Effects();
    fx.add([shot(false)], 0);
    expect(fx.unitOffset('e1', 100)).toEqual({ x: 0, y: 0 });
  });

  it('stays still under reduced motion', () => {
    const fx = new Effects();
    fx.reducedMotion = true;
    fx.add([shot(true)], 0);
    expect(fx.unitOffset('p1', 10)).toEqual({ x: 0, y: 0 });
    expect(fx.frames(10).some((d) => d.type === 'fx' && d.key === 'footstep_e')).toBe(false);
  });
});

describe('hits, reloads and heals', () => {
  it('rock the soldier hit, but no creature, and show the hands of who reloads or heals', () => {
    const at = { x: 3, y: 1 };
    const shot = { type: 'shot', unitId: 'p', targetId: 'e', mode: 'snap', hit: true, crit: false, damage: 5, from: { x: 1, y: 1 }, impact: at } as const;
    const fx = new Effects();
    fx.add([shot], 0);
    expect([90, 150, 400].map((t) => fx.unitAct('e', t).pose)).toEqual(['stand', 'flinch', 'stand']);
    const medic = new Effects();
    medic.add([{ type: 'healed', unitId: 'm', targetId: 'p', amount: 5, from: { x: 4, y: 1 }, at }], 0);
    medic.add([{ type: 'moved', unitId: 'm', from: { x: 4, y: 1 }, to: { x: 5, y: 1 } }], 150);
    expect([200, 400].map((t) => medic.unitAct('m', t).pose)).toEqual(['step0', 'stand']); // walks on, and does not kneel again
    const kill = new Effects();
    kill.add([shot, { type: 'died', unitId: 'e', at }], 0);
    expect(kill.standing('e', 50)).toBe(true); // still up while the shot flies
    expect([50, 150].map((t) => kill.unitAct('e', t).pose)).toEqual(['stand', 'fall']);
    const beast = new Effects();
    beast.add([shot], 0, { hybrid: (id) => id === 'e' });
    expect(beast.unitAct('e', 150).pose).toBe('stand');
    fx.add([{ type: 'reloaded', unitId: 'p', ammo: 5, at }, { type: 'healed', unitId: 'm', targetId: 'p', amount: 5, from: { x: 4, y: 1 }, at }], 1000);
    expect(fx.unitAct('m', 1100).facing).toBe(6); // turned to the one he heals
    expect([fx.unitAct('p', 1100).pose, fx.unitAct('m', 1100).pose, fx.unitAct('m', 1600).pose]).toEqual(['reload', 'heal', 'stand']);
  });
});

describe('grenade throw', () => {
  const thrown: GameEvent[] = [
    { type: 'grenade', unitId: 'p1', kind: 'frag', from: { x: 2, y: 2 }, at: { x: 6, y: 2 }, hits: [], doorsDestroyed: [], hazards: [], stunned: [] },
    { type: 'died', unitId: 'e1', at: { x: 6, y: 2 } },
  ];
  const keys = (fx: Effects, now: number) => fx.frames(now).map((d) => (d.type === 'fx' ? d.key : d.type));
  const ctx = { fillRect() {}, set globalAlpha(_v: number) {} } as unknown as CanvasRenderingContext2D;

  it('raises the arm and lobs the grenade, and only then blows and shakes', () => {
    const fx = new Effects();
    fx.add(thrown, 0);
    expect(fx.unitAct('p1', 10).pose).toBe('throw');
    expect(keys(fx, 150)).toEqual(['lob_e']);
    const mid = fx.frames(150)[0] as { x: number; y: number };
    expect(mid.x).toBeGreaterThan(2 * 16 + 8);
    expect(mid.y).toBeLessThan(2 * 16);
    fx.draw(ctx, 150);
    expect(fx.shakeOffset(150)).toEqual({ x: 0, y: 0 });
    fx.draw(ctx, 310);
    expect(keys(fx, 310)).toContain('frag_e');
    expect(keys(fx, 310)).not.toContain('lob_e');
    expect(Array.from({ length: 20 }, (_, i) => fx.shakeOffset(311 + i * 7)).some((o) => o.x !== 0 || o.y !== 0)).toBe(true);
    expect(fx.unitAct('p1', 450).pose).toBe('stand');
  });
});
