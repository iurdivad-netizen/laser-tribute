import { describe, expect, it } from 'vitest';
import { soundsFor } from '../src/audio/mapping';
import { Effects } from '../src/render/effects';
import { creatureFigure } from '../src/art/creatures';
import { applyCommand } from '../src/core/apply';
import { runEnemyTurn } from '../src/core/ai';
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
    expect(effects.unitPose(s.units[2].id, 200)).toBe('fire');
    expect(effects.unitPose(s.units[2].id, 400)).toBe('stand');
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

  it('draws all four at figure size, the hybrids in every view and pose', () => {
    for (const role of ['riftstalker', 'broodwarden', 'portal', 'egg'] as const) {
      for (const view of ['n', 'ne', 'e', 'se', 's'] as const) {
        for (const pose of ['stand', 'step0', 'step1', 'fire', 'throw'] as const) {
          const f = creatureFigure(role, view, pose)!;
          expect(f.width, f.name).toBe(pose === 'fire' && (role === 'riftstalker' || role === 'broodwarden') ? 48 : 32);
          expect(f.pixels).toHaveLength(f.width * 32);
          expect(f.pixels.every((p) => p === null || /^#[0-9a-f]{6}$/.test(p)), f.name).toBe(true);
        }
      }
    }
  });

  it.each(['portal', 'egg'] as const)('the %s idles in a four-frame loop', (role) => {
    const at = (f: number) => creatureFigure(role, 's', 'stand', f)!.pixels;
    expect(at(2)).not.toEqual(at(0));
    expect(at(4)).toEqual(at(0));
  });

  it('turns and walks', () => {
    for (const role of ['riftstalker', 'broodwarden'] as const) {
      const look = (view: 'n' | 'e' | 's', pose: 'stand' | 'step0' | 'step1') => creatureFigure(role, view, pose)!.pixels.join();
      expect(new Set([look('n', 'stand'), look('e', 'stand'), look('s', 'stand')]).size).toBe(3);
      expect(new Set([look('s', 'stand'), look('s', 'step0'), look('s', 'step1')]).size).toBe(3);
    }
  });
});
