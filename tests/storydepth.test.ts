import { describe, expect, it } from 'vitest';
import { runEnemyTurn } from '../src/core/ai';
import { applyCommand } from '../src/core/apply';
import { hitChance } from '../src/core/combat';
import { generateMission } from '../src/core/gen';
import { defaultLoadout } from '../src/core/loadout';
import { createMission } from '../src/core/missions';
import { objectiveText, prepareStoryMission } from '../src/core/objectives';
import { PERK_PAIRS, PERK_RULES } from '../src/core/perks';
import { summarize } from '../src/core/result';
import { stashOf } from '../src/core/stash';
import { LEGACY_SIZE, computeLayout } from '../src/ui/layout';
import { squadAt, squadSlots } from '../src/render/panel';
import { gearLines } from '../src/screens/result';
import type { GameState, PerkId, Pos } from '../src/core/types';
import { sightOf } from '../src/core/vision';
import { deployed } from '../src/core/world/barracks';
import { bonusFor, bonusMet } from '../src/core/world/bonus';
import { officerFor } from '../src/core/world/commander';
import { CAPITAL_REGION, REGIONS } from '../src/core/world/planet';
import { perkScene, perksEarned, takePerk } from '../src/core/world/promotion';
import { SCENES, choose, effectText, nextScene, see } from '../src/core/world/story';
import { VISITS } from '../src/core/world/visits';
import { missionFor, newWorld, resolve, type Holder, type World } from '../src/core/world/world';
import { chebyshev } from '../src/core/geometry';
import { faceImage } from '../src/screens/faces';
import { parseStory } from '../src/storysave';

const trained = (n: number, w = newWorld(1, 'calm')): World => ({
  ...w, soldiers: w.soldiers.map((s, i) => (i === 0 ? { ...s, trained: n } : s)),
});
const hold = (w: World, id: number, holder: Holder): World => ({
  ...w, regions: w.regions.map((r, i) => (i === id ? { ...r, holder } : r)),
});
/** Everything taken but `id`, so it can be attacked. */
const open = (id: number): World => {
  const w = newWorld(1, 'calm');
  return { ...w, regions: w.regions.map((r, i) => (r.holder === 'enemy' && i !== id ? { ...r, holder: 'player' as const } : r)) };
};
const lead = (s: GameState) => s.units.find((u) => u.side === 'player')!;
const load = (w: object, version = 6) => parseStory(JSON.stringify({ version, world: w, loadout: defaultLoadout() }));
const fight = (w: World, id: number, perks?: PerkId[]): GameState => {
  const spec = missionFor(w, id);
  const roster = deployed(w).roster.map((r, i) => (i === 0 && perks ? { ...r, perks } : r));
  const s = createMission(generateMission(spec.type, spec.variation, spec.difficulty, true), spec.seed, roster, undefined, undefined, undefined, undefined, spec.enemyLevel);
  prepareStoryMission(s, spec);
  return s;
};
const run = (s: GameState, cmd: Parameters<typeof applyCommand>[1]): GameState => {
  const r = applyCommand(s, cmd);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};

describe('perks', () => {
  it('asks once for each rank above Rookie and stops when all are picked', () => {
    expect(perkScene(newWorld(1, 'calm'))).toBeNull();
    let w = trained(9);
    expect(perksEarned(w.soldiers[0])).toBe(3);
    const picked: PerkId[] = [];
    for (const option of [0, 1, 0] as const) {
      expect(perkScene(w)!.lines[0].as).toBe('Alvarez');
      picked.push(PERK_PAIRS[picked.length][option]);
      w = takePerk(w, option);
    }
    expect(w.soldiers[0].perks).toEqual(picked);
    expect(perkScene(w)).toBeNull();
    expect(deployed(w).roster[0].perks).toEqual(picked);
  });

  it('changes the fight', () => {
    const w = newWorld(1, 'calm');
    const plain = lead(fight(w, 1));
    const all = fight(w, 1, ['quick', 'keen', 'deadeye', 'runner']);
    const u = lead(all);
    expect(sightOf(u)).toBe(sightOf(plain) + PERK_RULES.sight);
    expect(u.accuracy).toBeCloseTo(plain.accuracy + PERK_RULES.accuracy);
    expect(u.ap).toBe(plain.ap + PERK_RULES.ap);
    u.ammo = 0;
    u.clips = 1;
    expect(lead(run(all, { type: 'Reload', unitId: u.id })).ap).toBe(u.ap - PERK_RULES.reloadAp);

    const s = fight(w, 1);
    const [medic, foe] = [lead(s), s.units.find((x) => x.side === 'enemy')!];
    const before = hitChance(s, foe, medic, 'snap');
    medic.perks = ['medic', 'nimble'];
    expect(hitChance(s, foe, medic, 'snap')).toBeLessThan(before);
    medic.gadget = 'medkit';
    medic.hp = 1;
    expect(lead(run(s, { type: 'Heal', unitId: medic.id, targetId: medic.id })).hp).toBe(Math.min(medic.maxHp, 1 + PERK_RULES.heal));
  });

  it('survives a save, and refuses perks the rank does not allow', () => {
    const w = takePerk(trained(2), 1);
    expect(load(w)!.world.soldiers[0].perks).toEqual(['keen']);
    const bad = (perks: unknown) => load({ ...w, soldiers: w.soldiers.map((s, i) => (i === 0 ? { ...s, perks } : s)) });
    for (const perks of [['medic'], ['quick', 'medic'], 'keen', [1]]) expect(bad(perks)).toBeNull();
  });
});

describe('bonus goals', () => {
  const won = (turnNumber: number): GameState => ({ ...fight(newWorld(1, 'calm'), 1), status: 'won', turnNumber });

  it('pays a quick win and a clean one', () => {
    const fast = { kind: 'fast', turns: 10 } as const;
    expect([bonusMet(fast, won(10)), bonusMet(fast, won(11)), bonusMet(fast, { ...won(3), status: 'lost' })]).toEqual([true, false, false]);
    const s = won(3);
    expect(bonusMet({ kind: 'unhurt' }, s)).toBe(true);
    lead(s).hp -= 1;
    expect(bonusMet({ kind: 'unhurt' }, s)).toBe(false);
  });

  it('is there on every attack but the Citadel', () => {
    const w = newWorld(1, 'calm');
    expect(missionFor(w, 1).bonus).toEqual(bonusFor(REGIONS[1]));
    expect(missionFor(open(CAPITAL_REGION), CAPITAL_REGION).bonus).toBeUndefined();
  });
});

describe('visit events', () => {
  it('has one for every settlement and every wild region', () => {
    const places = REGIONS.filter((r) => r.kind === 'neutral' || r.kind === 'wild').map((r) => `visit-${r.id}`);
    expect(VISITS.map((s) => s.id).sort()).toEqual(places.sort());
  });

  it('settles a risk by the world seed: the same every time, both ways across worlds', () => {
    const outcome = (seed: number) => {
      const w = see(hold(newWorld(seed, 'calm'), 27, 'allied'), 'landing');
      const scene = nextScene(w)!;
      expect(scene.id).toBe('visit-27');
      return scene.choice![0].effect.credits;
    };
    const all = Array.from({ length: 40 }, (_, i) => outcome(i + 1));
    expect(all).toEqual(Array.from({ length: 40 }, (_, i) => outcome(i + 1)));
    expect(new Set(all)).toEqual(new Set([55, 10]));
  });

  it('sells nothing to a squad without the money, and reports what a full armory sold', () => {
    const at = (credits: number) => nextScene({ ...see(hold(newWorld(1, 'calm'), 5, 'allied'), 'landing'), credits })!;
    expect(at(12).choice![0]).toMatchObject({ label: 'BUY THE SCOPE', effect: { stash: 'scope' } });
    expect(at(11).choice![0]).toMatchObject({ label: 'BUY THE SCOPE (NO CR)', effect: {} });
    const w = { ...newWorld(1, 'calm'), stash: stashOf({ medkit: 40 }) };
    const scene = SCENES.find((s) => s.id === 'refugees')!;
    expect(effectText(w, choose(w, scene, 0), scene.choice![0].effect)).toBe('-30 CR. Got 1 medkit. Sold 1 medkit (+5).');
  });

  it('brings a veteran, or credits when there is no free bed', () => {
    const scene = SCENES.find((s) => s.id === 'visit-9')!;
    const effect = scene.choice![0].effect;
    const w = newWorld(1, 'calm');
    const next = choose(w, scene, 0);
    const name = next.soldiers[4].name;
    expect(next.soldiers[4]).toMatchObject({ trained: 5, status: 'ready' });
    expect(effectText(w, next, effect)).toBe(`${name} joins.`);
    let full = w;
    while (full.soldiers.length < 60 && choose(full, scene, 0).soldiers.length > full.soldiers.length) full = { ...choose(full, scene, 0), seen: [] };
    const paid = choose(full, scene, 0);
    expect(paid.credits).toBe(full.credits + 40);
    expect(effectText(full, paid, effect)).toBe('No free bed: +40 CR.');
  });
});

describe('the enemy commander', () => {
  it('puts a named officer at the gates and in the Citadel, and a fallen lieutenant stays dead', () => {
    const w = newWorld(1, 'calm');
    for (const id of [22, 23, 24, CAPITAL_REGION]) {
      const officer = officerFor(w, id)!;
      const s = fight(open(id), id);
      expect(s.units.filter((u) => u.name === officer.name)).toMatchObject([{ role: 'officer', maxHp: officer.hp, hp: officer.hp }]);
      if (id !== CAPITAL_REGION) {
        expect(objectiveText(s)).toBe(`KILL ${officer.name.toUpperCase()}`);
        expect(s.units.find((u) => u.id === (s.objective as { target: string }).target)!.name).toBe(officer.name);
      }
    }
    expect(officerFor(see(w, 'krail-gate-22'), 22)).toBeUndefined();
    expect(officerFor(w, 1)).toBeUndefined();
  });

  it('posts the officer of an officer mission deepest, trading places with whoever stood there', () => {
    const places = (s: GameState) => s.units.filter((u) => u.side === 'enemy').map((u) => `${u.pos.x},${u.pos.y},${u.facing},${JSON.stringify(u.patrol)}`).sort();
    for (const r of REGIONS.filter((x) => x.objective === 'officer')) {
      for (let seed = 1; seed <= 4; seed++) {
        const w = { ...open(r.id), seed };
        const spec = missionFor(w, r.id);
        const before = createMission(generateMission(spec.type, spec.variation, spec.difficulty, true), spec.seed, deployed(w).roster, undefined, undefined, undefined, undefined, spec.enemyLevel);
        const s = fight(w, r.id);
        const depth = (u: GameState['units'][number]) => Math.min(...s.units.filter((x) => x.side === 'player').map((x) => chebyshev(x.pos, u.pos)));
        const target = s.units.find((u) => u.id === (s.objective as { target: string }).target)!;
        expect(depth(target), `${r.name} ${seed}`).toBe(Math.max(...s.units.filter((u) => u.side === 'enemy').map(depth)));
        expect(places(s)).toEqual(places(before));
      }
    }
  });

  it('has no recruit face', () => {
    expect(faceImage('Krail', false, () => ({}) as CanvasImageSource)).toBeNull();
  });

  it('leaves what already happened in an older save in the past', () => {
    const w = hold(newWorld(1, 'calm'), 5, 'allied');
    expect(load(w, 5)!.world.seen).toContain('visit-5');
    expect(load(w)!.world.seen).toEqual([]);
  });
});

describe('a rescue', () => {
  const rescues = REGIONS.filter((r) => r.objective === 'rescue');
  const beside = (s: GameState, p: Pos): Pos[] => [
    { x: p.x - 1, y: p.y }, { x: p.x + 1, y: p.y }, { x: p.x, y: p.y - 1 }, { x: p.x, y: p.y + 1 },
  ].filter((q) => s.tiles[q.y][q.x].kind === 'floor');
  /** The mission with a soldier just stepped next to the prisoner. */
  const freed = (id: number): GameState => {
    const s = fight(open(id), id);
    const captive = s.units.find((u) => u.role === 'captive')!;
    const to = beside(s, captive.pos)[0];
    lead(s).pos = { x: to.x + (to.x - captive.pos.x), y: to.y + (to.y - captive.pos.y) };
    s.tiles[lead(s).pos.y][lead(s).pos.x] = { ...s.tiles[to.y][to.x] };
    return run(s, { type: 'Move', unitId: lead(s).id, to });
  };

  it('has a prisoner on every rescue map who counts for nobody', () => {
    expect(rescues.length).toBe(3);
    for (const r of rescues) {
      const s = fight(open(r.id), r.id);
      const captive = s.units.find((u) => u.role === 'captive')!;
      expect(captive, r.name).toBeDefined();
      expect(s.scanned).toContainEqual(captive.pos);
      expect(summarize(s).enemyCount).toBe(r.garrison);
      const shot = applyCommand({ ...s, units: s.units.map((u) => (u === lead(s) ? { ...u, pos: beside(s, captive.pos)[0] } : u)) },
        { type: 'SnapShot', unitId: lead(s).id, targetId: captive.id });
      expect(shot).toMatchObject({ ok: false, reason: 'Cannot shoot your own side' });
    }
  });

  it('is freed by a soldier next to him, moves the turn after and wins at the way in', () => {
    let s = freed(rescues[0].id);
    const captive = () => s.units.find((u) => u.role === 'captive')!;
    expect(captive()).toMatchObject({ side: 'player', ap: 0 });
    expect(objectiveText(s)).toBe('WALK PRISONER OUT');
    expect(summarize(s).squadSize).toBe(4);
    for (const u of s.units) if (u.side === 'enemy') u.ap = u.maxAp = 0;
    s = runEnemyTurn(run(s, { type: 'EndTurn' })).state;
    expect(captive().ap).toBeGreaterThan(0);
    const exit = (s.objective as { exit: Pos }).exit;
    captive().pos = { ...exit };
    s = run(s, { type: 'EndTurn' });
    expect(s.status).toBe('won');
  });

  it('gets a squad button of his own', () => {
    const l = computeLayout(LEGACY_SIZE.width, LEGACY_SIZE.height, 1);
    const slots = squadSlots(l, 5);
    slots.forEach((r, i) => expect(squadAt(l, r.x + r.w / 2, r.y + r.h / 2, 5)).toBe(i));
    expect(slots).toHaveLength(5);
    expect(squadSlots(l, 4)).toBe(l.squad);
  });

  it('tells how it went on the result card', () => {
    const none = { stash: stashOf({}), loot: stashOf({}), sold: stashOf({}), lost: stashOf({}), saleCredits: 0 };
    expect(gearLines(none, 30, { met: false, pay: 15 }, 'Bondar joins the barracks')).toEqual(['Mission pay 30, bonus missed', 'Bondar joins the barracks']);
  });

  it('goes on as a plain fight when he dies, and is lost with the squad', () => {
    const s = freed(rescues[0].id);
    const alone = structuredClone(s);
    for (const u of alone.units) if (u.side === 'player' && u.role !== 'captive') u.alive = false;
    expect(run(alone, { type: 'EndTurn' }).status).toBe('lost');
    s.units.find((u) => u.role === 'captive')!.alive = false;
    expect(run(s, { type: 'EndTurn' }).status).toBe('playing');
    expect(objectiveText(s)).toBe('KILL THEM ALL');
  });

  it('sends him to the barracks with the name he had, and nobody when he died', () => {
    const w = open(rescues[0].id);
    const spec = missionFor(w, rescues[0].id);
    const s = freed(rescues[0].id);
    s.status = 'won';
    const next = resolve(w, spec, s, defaultLoadout(), 0);
    expect(next.soldiers.map((x) => x.name)).toEqual([...w.soldiers.map((x) => x.name), spec.prisoner]);
    expect(next.stash.pistol).toBe(resolve(w, { ...spec, objective: undefined }, s, defaultLoadout(), 0).stash.pistol);
    s.units.find((u) => u.role === 'captive')!.alive = false;
    expect(resolve(w, spec, s, defaultLoadout(), 0).soldiers).toHaveLength(4);
  });
});
