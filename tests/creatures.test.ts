import { describe, expect, it } from 'vitest';
import { soundsFor } from '../src/audio/mapping';
import { Effects } from '../src/render/effects';
import { drawGame } from '../src/render/renderer';
import { createUiState } from '../src/input/uiState';
import { Atlas } from '../src/art/atlas';
import { ATTACK_MS, STAB_LANDS_MS, FALL_MS, creatureFigure, flashed, hybridFigure } from '../src/art/creatures';
import { corpseLook } from '../src/art/corpse';
import { applyCommand } from '../src/core/apply';
import { runEnemyTurn } from '../src/core/ai';
import { breed } from '../src/core/creatures';
import { CREATURES, WEAPONS, WEAPON_IDS, unlockedWeapons } from '../src/core/config';
import { defaultLoadout } from '../src/core/loadout';
import { STASH_KEYS, emptyStash, nextStash } from '../src/core/stash';
import { applyReactionFire, hitChance } from '../src/core/combat';
import { lootFrom } from '../src/core/loot';
import { createMission, MISSIONS } from '../src/core/missions';
import { storyRulesOf } from '../src/core/world/armory';
import { newWorld } from '../src/core/world/world';
import type { GameEvent, GameState, SpawnerRole, Unit } from '../src/core/types';
import { corridorRows, makeState } from './helpers';

const start = (role: SpawnerRole): GameState => {
  const s = makeState(corridorRows('P...........E'));
  s.ambush = { role, turn: 1 };
  Object.assign(s.units[1], { ammo: 0, clips: 0, maxAp: 19 }); // or the enemy soldier attacks what appears: no rounds, no AP to knife
  return s;
};
const endBoth = (s: GameState): GameState => {
  const r = applyCommand(s, { type: 'EndTurn' });
  if (!r.ok) throw new Error(r.reason);
  return runEnemyTurn(r.state).state;
};
const spawn = (s: GameState): Unit => s.units.find((u) => u.id === 'h1')!;

describe('hybrid creatures', () => {
  it.each([['portal', 'riftstalker'], ['egg', 'broodwarden']] as const)('a %s waits one player turn, then is a %s', (from, to) => {
    let s = endBoth(start(from));
    expect(spawn(s)).toMatchObject({ role: from, alive: true, hp: CREATURES.hp[from] });
    expect(s.ambush).toBeUndefined();
    s = endBoth(s);
    expect(spawn(s).role).toBe(to);
    expect(spawn(s).maxHp).toBe(CREATURES[to].hp);
  });

  it('announces the first arrival only, with a shake and its own sound', () => {
    const first = applyCommand(start('portal'), { type: 'EndTurn' });
    if (!first.ok) throw new Error(first.reason);
    const arrived = first.events.filter((e) => e.type === 'arrived');
    expect(arrived).toHaveLength(1);
    expect(soundsFor(arrived[0], first.state, false)).toEqual([{ name: 'arrival', volume: 1 }]);
    const effects = new Effects();
    effects.add(arrived, 1000);
    expect(effects.shakeOffset(1010)).not.toEqual({ x: 0, y: 0 });
    expect(endBoth(runEnemyTurn(first.state).state).units.filter((u) => u.id.startsWith('h'))).toHaveLength(1);
  });

  it('first appears at least CREATURES.clear tiles from every human, seen or not', () => {
    const s = makeState(corridorRows('P......................E'));
    s.ambush = { role: 'egg', turn: 1 };
    Object.assign(s.units[1], { ammo: 0, clips: 0 });
    const after = endBoth(s);
    const spot = spawn(after).pos;
    for (const u of after.units.filter((x) => x.id !== 'h1')) expect(Math.abs(u.pos.x - spot.x)).toBeGreaterThanOrEqual(CREATURES.clear);
  });

  it('never hatches from a destroyed egg', () => {
    let s = endBoth(start('egg'));
    spawn(s).alive = false;
    s = endBoth(s);
    expect(spawn(s).role).toBe('egg');
    expect(lootFrom(s)).toEqual(lootFrom({ ...s, units: s.units.filter((u) => u.id !== 'h1') }));
  });

  describe('the drop', () => {
    /** A soldier stabs a one-hp creature (or portal or egg) beside them until it dies. */
    const kill = (role: Unit['role'], prepare?: (s: GameState) => void): { state: GameState; id: string } => {
      const base = makeState(corridorRows('PE'));
      prepare?.(base);
      Object.assign(base.units[1], { role, hp: 1 });
      base.units[0].accuracy = 1;
      for (let seed = 1; seed < 60; seed++) {
        const r = applyCommand({ ...base, rngState: seed }, { type: 'Stab', unitId: base.units[0].id, targetId: base.units[1].id });
        if (r.ok && !r.state.units[1].alive) return { state: r.state, id: base.units[1].id };
      }
      throw new Error('never killed');
    };

    it.each([['riftstalker', 'lance'], ['broodwarden', 'spitter']] as const)('a killed %s leaves a %s where it fell', (role, kind) => {
      const { state, id } = kill(role);
      expect(state.items.find((i) => i.id === `drop-${id}`)).toMatchObject({ kind, pos: state.units[1].pos, ammo: WEAPONS[kind].magazine });
    });

    it.each(['portal', 'egg'] as const)('a destroyed %s leaves nothing', (role) => {
      expect(kill(role).state.items).toEqual([]);
    });

    it('goes to the nearest free tile when something already lies on the creature tile', () => {
      const { state, id } = kill('riftstalker', (b) => b.items.push({ id: 'old', pos: { ...b.units[1].pos }, kind: 'pistol' }));
      const drop = state.items.find((it) => it.id === `drop-${id}`)!;
      expect(drop.pos).not.toEqual(state.units[1].pos);
      expect(Math.max(Math.abs(drop.pos.x - state.units[1].pos.x), Math.abs(drop.pos.y - state.units[1].pos.y))).toBe(1);
    });

    it('is swapped in by picking it up, and the old gun stays behind', () => {
      const { state, id } = kill('riftstalker');
      const p = state.units[0];
      state.status = 'playing'; // the lone enemy died, which ended the mission
      p.pos = { ...state.items[0].pos };
      p.ap = 60;
      const r = applyCommand(state, { type: 'PickUp', unitId: p.id, itemId: `drop-${id}` });
      if (!r.ok) throw new Error(r.reason);
      expect(r.state.units[0]).toMatchObject({ weapon: 'lance', ammo: WEAPONS.lance.magazine });
      expect(r.state.items[0].kind).toBe(p.weapon);
    });

    it('is never kept: not in the stash after the mission, not in the shop', () => {
      const { state } = kill('broodwarden');
      state.units[0].weapon = 'spitter';
      const stash = nextStash(emptyStash(), defaultLoadout(), state);
      expect(Object.keys(stash).sort()).toEqual([...STASH_KEYS].sort());
      expect(stash).toEqual(emptyStash());
      expect(WEAPON_IDS).not.toContain('lance');
      expect(WEAPON_IDS).not.toContain('spitter');
      expect(unlockedWeapons(99)).not.toContain('lance');
    });
  });

  it('cloaks the Riftstalker from far shots', () => {
    const s = start('portal');
    const [p, e] = s.units;
    const plain = hitChance(s, p, e, 'aimed');
    expect(hitChance(s, p, { ...e, role: 'riftstalker' }, 'aimed')).toBeCloseTo(plain * CREATURES.riftstalker.cloak);
  });

  it('sprays acid beside a dying Broodwarden', () => {
    const s = makeState(corridorRows('PE'));
    const [p, e] = s.units;
    Object.assign(e, { role: 'broodwarden', hp: 1 });
    p.accuracy = 1;
    let r = applyCommand(s, { type: 'Stab', unitId: p.id, targetId: e.id });
    for (let seed = 1; r.ok && r.state.units[1].alive; seed++) r = applyCommand({ ...s, rngState: seed }, { type: 'Stab', unitId: p.id, targetId: e.id });
    expect(r.ok && r.state.units[0].hp).toBe(p.hp - CREATURES.broodwarden.acid);
  });

  it('is shot at by the enemy soldiers', () => {
    const s = makeState(corridorRows('P...E....E'));
    Object.assign(s.units[2], { role: 'riftstalker', weapon: 'rifle', hp: 120, maxHp: 120 });
    s.units[1].facing = 2; // looking at the creature, its back to the squad
    s.units[2].facing = 6;
    s.turn = 'enemy';
    const shots = runEnemyTurn(s).events.filter((e) => e.type === 'shot');
    expect(shots.some((e) => e.unitId === s.units[1].id && e.targetId === s.units[2].id)).toBe(true);
    expect(shots.some((e) => e.unitId === s.units[2].id && e.targetId === s.units[1].id)).toBe(true);
  });

  it.each(['riftstalker', 'broodwarden'] as const)('a %s leaves the officer of an officer mission alone, and nobody else', (role) => {
    const hits = (target: string | null): number => {
      const s = makeState(corridorRows('P........EE'));
      const [, officer, creature] = s.units;
      officer.ap = 0; // or it knifes the creature first
      Object.assign(creature, { role, weapon: 'rifle', hp: 120, maxHp: 120, facing: 6, alert: true, ap: 64, maxAp: 64 });
      if (target) s.objective = { kind: 'officer', target: target === 'officer' ? officer.id : target };
      s.turn = 'enemy';
      const events: GameEvent[] = [...runEnemyTurn(s).events];
      if (role === 'riftstalker') applyReactionFire(s, officer, events);
      return events.filter((e) => (e.type === 'shot' || e.type === 'stab') && e.unitId === creature.id && e.targetId === officer.id).length;
    };
    expect(hits('officer')).toBe(0);
    expect(hits('someone else')).toBeGreaterThan(0);
    expect(hits(null)).toBeGreaterThan(0);
  });

  it('claws an enemy soldier and leaves them nothing to remember', () => {
    const s = makeState(corridorRows('P.....EE'));
    Object.assign(s.units[2], { role: 'broodwarden', ap: 64, maxAp: 64 });
    s.turn = 'enemy';
    const r = applyCommand(s, { type: 'Stab', unitId: s.units[2].id, targetId: s.units[1].id });
    if (!r.ok) throw new Error(r.reason);
    expect(r.state.units[2].facing).toBe(6); // turned to its prey
    const effects = new Effects();
    effects.add(r.events, 0);
    expect(effects.unitAct(s.units[2].id, 200)).toMatchObject({ pose: 'fire', age: 200 });
    expect(effects.unitAct(s.units[2].id, 400).pose).toBe('stand');
  });

  it('strikes after its wind-up: whoever a claw kills stands until it lands, then falls', () => {
    const effects = new Effects();
    const at = { x: 2, y: 1 };
    effects.add([
      { type: 'stab', unitId: 'b', targetId: 'r', hit: true, damage: 35, from: { x: 1, y: 1 }, at, claw: true },
      { type: 'died', unitId: 'r', at },
    ], 0);
    expect(effects.standing('r', STAB_LANDS_MS - 1)).toBe(true);
    expect(effects.unitAct('r', STAB_LANDS_MS - 1).pose).toBe('stand');
    expect(effects.standing('r', STAB_LANDS_MS)).toBe(false);
    expect(effects.unitAct('r', STAB_LANDS_MS).pose).toBe('fall');
    expect(effects.unitAct('r', STAB_LANDS_MS + FALL_MS).pose).toBe('stand');
  });

  it('prowls on from tile to tile without standing up in between, and drops an attack for a later step', () => {
    const effects = new Effects();
    const from = { x: 1, y: 1 };
    const to = { x: 2, y: 1 };
    const moved = { type: 'moved', unitId: 'b', from, to } as GameEvent;
    const ctx = { hybrid: () => true, sideOf: () => 'enemy' as const };
    const poses = [0, 310, 620].flatMap((t) => {
      effects.add([moved], t, ctx);
      return [10, 290, 305].map((dt) => effects.unitAct('b', t + dt).pose);
    });
    expect(poses).toEqual(['step0', 'step0', 'step0', 'step1', 'step1', 'step1', 'step0', 'step0', 'step0']);
    expect(effects.unitAct('b', 990).pose).toBe('stand');
    effects.add([moved], 991, ctx);
    effects.add([moved], 992, ctx); // two at once, as out of sight: the later one alone counts
    expect(effects.unitOffset('b', 992).x).toBeCloseTo(-16);
    effects.add([{ type: 'stab', unitId: 'b', targetId: 'r', hit: false, damage: 0, from, at: to, claw: true }], 2000);
    expect(effects.unitAct('b', 2290).pose).toBe('fire');
    effects.add([moved], 2300, ctx);
    expect(effects.unitAct('b', 2310).pose).toMatch(/^step/);
  });

  it('takes a short step when it is shot at on the way, to be where the shot lands', () => {
    const effects = new Effects();
    const to = { x: 2, y: 1 };
    const shot = { type: 'shot', unitId: 'p', targetId: 'b', hit: true, damage: 0, from: { x: 5, y: 1 }, impact: to } as GameEvent;
    effects.add([{ type: 'moved', unitId: 'b', from: { x: 1, y: 1 }, to } as GameEvent, shot], 0, { hybrid: (id) => id === 'b', sideOf: (id) => (id === 'b' ? 'enemy' : 'player') });
    expect(effects.unitAct('b', 100).pose).toBe('step0');
    expect(effects.unitAct('b', 250).pose).toBe('stand');
  });

  it('is see-through while cloaked, also in smoke, and solid close to a soldier or while it falls', () => {
    const drawn = (away: number, set: (s: GameState, u: Unit, e: Effects) => void = () => undefined): number[] => {
      const s = createMission(MISSIONS[0], 1);
      const p = s.units.find((u) => u.side === 'player')!;
      const u = { ...s.units.find((q) => q.side === 'enemy')!, role: 'riftstalker' as const, pos: { x: p.pos.x, y: p.pos.y - away } };
      s.units = [p, u];
      const effects = new Effects();
      effects.reducedMotion = true;
      set(s, u, effects);
      let alpha = 1;
      const seen: number[] = [];
      const ctx = new Proxy({}, {
        get: (_t, k) => (k === 'globalAlpha' ? alpha : () => ({ width: 0 })),
        set: (_t, k, v) => { if (k === 'globalAlpha') alpha = Number(v); return true; },
      }) as unknown as CanvasRenderingContext2D;
      const atlas = new Atlas(() => null);
      atlas.drawImage = (_c, fig) => { if (fig.name.includes('riftstalker')) seen.push(alpha); return true; };
      drawGame(ctx, s, createUiState(p.id), effects, 10, atlas);
      return seen;
    };
    expect(drawn(4)).toEqual([0.55]);
    expect(drawn(2)).toEqual([1]);
    const smoky = drawn(4, (s, u) => { s.hazards = [{ kind: 'smoke', pos: { x: u.pos.x, y: u.pos.y - 1 }, turns: 2 } as unknown as GameState['hazards'][number]]; });
    expect(smoky[0]).toBe(0.55);
    expect(smoky[1]).toBeCloseTo(0.45 * 0.55);
    const falling = drawn(4, (_s, u, e) => { u.alive = false; e.add([{ type: 'died', unitId: u.id, at: u.pos } as unknown as GameEvent], 0, { hybrid: () => true }); });
    expect(falling[0]).toBe(1);
  });

  it('flashes for a moment as a shot lands on it', () => {
    const effects = new Effects();
    effects.add([{ type: 'shot', unitId: 'p', targetId: 'r', hit: true, damage: 9, from: { x: 1, y: 1 }, impact: { x: 4, y: 1 } } as GameEvent], 0);
    expect([0, 120, 300].map((t) => effects.hurt('r', t))).toEqual([false, true, false]);
    const f = hybridFigure('riftstalker', 's', { pose: 'stand', age: 0, dur: 1 });
    expect(flashed(f).pixels.every((p, i) => (p === null) === (f.pixels[i] === null) && (p === null || /^#[0-9a-f]{6}$/.test(p)))).toBe(true);
    expect(flashed(f).pixels).not.toEqual(f.pixels);
  });

  it('leaves its own body, also when its weapon lies on the tile', () => {
    const s = makeState(corridorRows('P...E'));
    Object.assign(s.units[1], { role: 'broodwarden', alive: false, facing: 6 });
    s.items.push({ kind: 'spitter', pos: { ...s.units[1].pos } } as GameState['items'][number]);
    const look = corpseLook(s, s.units[1]);
    expect(look.image.name).toBe('creature_broodwarden_dead');
    expect(look.body).toEqual({ flip: true });
  });

  it.each([['broodwarden', 'egg'], ['riftstalker', 'portal']] as const)('a %s kill leaves a %s, up to the limit', (role, left) => {
    const s = makeState(corridorRows('P.....EE'));
    Object.assign(s.units[2], { role, weapon: 'rifle', facing: 6, ap: 60, maxAp: 60, accuracy: 1 });
    s.units[1].hp = 1;
    s.turn = 'enemy';
    const cmd = role === 'broodwarden' ? 'Stab' : 'SnapShot';
    const kill = (from: GameState, seed: number) =>
      applyCommand({ ...from, rngState: seed }, { type: cmd, unitId: from.units[2].id, targetId: from.units[1].id });
    let r = kill(s, 0);
    for (let seed = 1; r.ok && r.state.units[1].alive; seed++) r = kill(s, seed);
    expect(r.ok && r.state.units.at(-1)).toMatchObject({ role: left, alive: true, pos: s.units[1].pos });

    const full = structuredClone(s);
    for (let i = 1; i <= CREATURES.most; i++) full.units.push({ ...full.units[2], id: `h${i}`, alive: false });
    let q = kill(full, 0);
    for (let seed = 1; q.ok && q.state.units[1].alive; seed++) q = kill(full, seed);
    expect(q.ok && q.state.units).toHaveLength(full.units.length);
  });

  it.each([[4, 1], [7, 1], [8, 2], [11, 2], [12, 3], [16, 3]])('a story fight against %i soldiers has at most %i', (soldiers, most) => {
    const hybrids = (story: boolean): number => {
      const s = makeState(corridorRows('P.....' + 'E'.repeat(soldiers)));
      s.mopUp = story;
      const [player, victim] = s.units;
      s.units.push({ ...victim, id: 'g1', role: 'generator', pos: { x: 3, y: player.pos.y } }); // on the enemy side, but no soldier
      const killer = { ...victim, id: 'killer', role: 'broodwarden' } as Unit;
      for (const u of s.units.filter((x) => x.id.startsWith('e'))) {
        u.side = 'player'; // or the killer has no quarrel with them
        u.alive = false;
        breed(s, [{ type: 'died', unitId: u.id, at: { ...u.pos } }], killer);
      }
      return s.units.filter((u) => u.id.startsWith('h')).length;
    };
    expect(hybrids(true)).toBe(most);
    expect(hybrids(false)).toBe(CREATURES.most);
  });

  it('are set up from mission 7 of the campaign, portal and egg by turns', () => {
    const at = (level: number) => createMission(MISSIONS[0], 1, undefined, undefined, 999, undefined, level).ambush?.role;
    expect([6, 7, 8].map(at)).toEqual([undefined, 'portal', 'egg']);
  });

  it('are in every story fight above the easiest', () => {
    const rules = storyRulesOf(newWorld(1, 'calm'));
    const at = (enemyLevel: number) =>
      createMission(MISSIONS[0], 1, undefined, undefined, 999, undefined, rules, enemyLevel).ambush?.role;
    expect([1, 2, 3, 10].map(at)).toEqual([undefined, 'egg', 'portal', 'egg']);
  });

  it('draws the hybrids in every view through every act, centred and standing on the last row', () => {
    for (const role of ['riftstalker', 'broodwarden'] as const) {
      for (const view of ['n', 'ne', 'e', 'se', 's'] as const) {
        const looks = new Set<string>();
        for (const pose of ['stand', 'step0', 'step1', 'fire', 'fall'] as const) {
          const dur = { stand: 1, step0: 120, step1: 120, fire: ATTACK_MS, fall: FALL_MS }[pose];
          for (let age = 0; age < (pose === 'stand' ? 2400 : dur); age += 10) {
            const f = hybridFigure(role, view, { pose, age, dur });
            looks.add(f.name);
            expect(f.width % 2, f.name).toBe(0);
            expect(f.pixels).toHaveLength(f.width * f.height);
            expect(f.pixels.slice(-f.width).some(Boolean), f.name).toBe(true);
            expect(f.pixels.every((p) => p === null || /^#[0-9a-f]{6}$/.test(p)), f.name).toBe(true);
          }
        }
        expect(looks.size, `${role} ${view}`).toBe(3 + 4 + 4 + 6); // breath, walk, attack, fall
      }
    }
  });

  it.each(['portal', 'egg'] as const)('the %s idles in a four-frame loop', (role) => {
    const at = (f: number) => creatureFigure(role, 's', f)!.pixels;
    expect(at(2)).not.toEqual(at(0));
    expect(at(4)).toEqual(at(0));
  });

  it('turns and walks', () => {
    for (const role of ['riftstalker', 'broodwarden'] as const) {
      const look = (view: 'n' | 'e' | 's', pose: 'stand' | 'step0' | 'step1') => hybridFigure(role, view, { pose, age: 0, dur: 1 }).pixels.join();
      expect(new Set([look('n', 'stand'), look('e', 'stand'), look('s', 'stand')]).size).toBe(3);
      expect(new Set([look('s', 'stand'), look('s', 'step0'), look('s', 'step1')]).size).toBe(3);
    }
  });
});
