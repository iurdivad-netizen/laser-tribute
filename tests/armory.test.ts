import { describe, expect, it } from 'vitest';
import { generateMission } from '../src/core/gen';
import { defaultLoadout, type Loadout } from '../src/core/loadout';
import { createMission } from '../src/core/missions';
import { emptyStash, stashOf } from '../src/core/stash';
import type { GameState, Unit } from '../src/core/types';
import {
  armorySpace, canStillStudy, hasRoom, missionPay, settleGear, spaceUsed, storyRulesOf, trimArmory, weaponCount,
} from '../src/core/world/armory';
import { storyGearRules } from '../src/core/world/base';
import { deployed } from '../src/core/world/barracks';
import { nodeCard } from '../src/core/world/iteminfo';
import { attackable, missionFor, newWorld, type World } from '../src/core/world/world';

const fresh = (patch: Partial<World> = {}): World => ({ ...newWorld(1, 'calm'), ...patch });

/** A finished fight with `used`, every enemy alive unless `edit` kills one. */
function finished(w: World, used: Loadout, status: 'won' | 'lost', edit: (players: Unit[], enemies: Unit[]) => void = () => {}): GameState {
  const spec = missionFor(w, attackable(w)[0]);
  const def = generateMission(spec.type, spec.variation, spec.difficulty, true);
  const s = createMission(def, spec.seed, deployed(w).roster, used, 999, w.stash, storyRulesOf(w), spec.enemyLevel);
  edit(s.units.filter((u) => u.side === 'player'), s.units.filter((u) => u.side === 'enemy'));
  s.status = status;
  return s;
}

const four = (weapon: 'pistol' | 'rifle', grenades = 0, clips = 1): Loadout =>
  Array.from({ length: 4 }, () => ({ weapon, grenades, clips }));

describe('armory space', () => {
  it('pays by map type', () => expect([missionPay(0), missionPay(9)]).toEqual([20, 65]));

  it('has 40, 60, 80 spaces', () =>
    expect([[], ['armory1'], ['armory1', 'armory2']].map(armorySpace)).toEqual([40, 60, 80]));

  it('counts every stored item but pistols in one space, and says whether one more fits', () => {
    const full = fresh({ stash: stashOf({ rifle: 8, pistol: 3, medkit: 10, clip: 12, grenade: 10 }) });
    expect(spaceUsed(full.stash)).toBe(40);
    expect((['rifle', 'pistol', 'medkit', 'clip', 'grenade'] as const).map((k) => hasRoom(full, k)))
      .toEqual([false, false, false, false, false]);
    const roomy = { ...full, research: { done: ['armory1'], active: null, studied: [] } };
    expect((['rifle', 'pistol', 'medkit', 'scope'] as const).map((k) => hasRoom(roomy, k))).toEqual([true, false, true, true]);
  });

  it('can still study a weapon that is not researched, running or studied', () => {
    const w = fresh({ research: { done: ['shotgun'], active: { node: 'smg', daysLeft: 1 }, studied: [] } });
    expect((['shotgun', 'smg', 'sniper', 'rifle'] as const).map((k) => canStillStudy(w, k))).toEqual([false, false, true, false]);
    expect(canStillStudy(fresh({ research: { done: [], active: null, studied: ['smg'] } }), 'smg')).toBe(false);
  });

  it('sells what is over the space cheapest first and keeps one studyable', () => {
    // shotguns sell for less than rifles, but the last one is kept for study
    const t = trimArmory(fresh(), stashOf({ rifle: 40, shotgun: 3, pistol: 1 }));
    expect(t.stash).toEqual(stashOf({ rifle: 39, shotgun: 1 }));
    expect(t.sold).toEqual(stashOf({ rifle: 1, shotgun: 2, pistol: 1 }));
  });

  it('keeps an older save that holds more than the space, selling only what is added past it', () => {
    const old = fresh({ stash: stashOf({ smoke: 99, rifle: 10 }) });
    expect(trimArmory(old, old.stash).sold).toEqual(stashOf({}));
    const t = trimArmory(old, { ...old.stash, rifle: 11 });
    expect(t.stash.rifle + t.stash.smoke).toBe(109);
    expect(hasRoom(old, 'rifle')).toBe(false);
  });

  it('keeps many of one item while there is space', () => {
    const t = trimArmory(fresh(), stashOf({ clip: 10, medkit: 5, grenade: 20 }));
    expect(t.stash).toEqual(stashOf({ clip: 10, medkit: 5, grenade: 20 }));
  });

  it('sells the cheapest kind first when one kind overflows the space', () => {
    const t = trimArmory(fresh(), stashOf({ grenade: 101, armour: 2 }));
    expect(t.stash).toEqual(stashOf({ grenade: 38, armour: 2 }));
    expect(t.sold.grenade).toBe(63);
  });
});

describe('settling a mission', () => {
  it('returns all deployed gear after a win, a fallen soldier included, but not used consumables or included clips', () => {
    const w = fresh({ stash: emptyStash() });
    const used = four('rifle', 1, 2);
    used[0] = { ...used[0], gadget: 'medkit' };
    used[1] = { ...used[1], attachment: 'scope' };
    const g = settleGear(w, used, finished(w, used, 'won', (players) => {
      players[0].gadget = null as never;
      players[0].clips = 0;
      players[1].alive = false;
    }));
    expect(g.stash).toEqual(stashOf({ rifle: 4, grenade: 4, clip: 3, scope: 1 }));
    expect(g.lost).toEqual(emptyStash());
  });

  it('loses all deployed gear on a defeat', () => {
    const w = fresh({ stash: stashOf({ rifle: 2, grenade: 1 }) });
    const g = settleGear(w, defaultLoadout(), finished(w, defaultLoadout(), 'lost'));
    expect(g.stash).toEqual(emptyStash());
    expect(g.lost).toEqual(stashOf({ rifle: 2, grenade: 4 }));
    expect(g.loot).toEqual(emptyStash());
  });

  it('keeps what was not deployed after a defeat', () => {
    const w = fresh({ stash: stashOf({ rifle: 5, medkit: 1 }) });
    const g = settleGear(w, defaultLoadout(), finished(w, defaultLoadout(), 'lost'));
    expect(g.stash).toEqual(stashOf({ rifle: 3, medkit: 1 }));
  });

  it('counts each weapon once when two soldiers exchange weapons', () => {
    const w = fresh({ stash: emptyStash() });
    const used = four('pistol');
    used[0] = { ...used[0], weapon: 'sniper' };
    used[1] = { ...used[1], weapon: 'rifle' };
    const g = settleGear(w, used, finished(w, used, 'won', (players) => {
      players[0].weapon = 'smg';
      players[1].weapon = 'sniper';
    }));
    expect(g.stash).toMatchObject({ sniper: 1, rifle: 1, smg: 1 });
    expect(weaponCount(g.stash)).toBe(3);
  });

  it('adds corpse loot and sells looted pistols', () => {
    const w = fresh({ stash: emptyStash() });
    const used = four('pistol');
    const g = settleGear(w, used, finished(w, used, 'won', (_players, enemies) => {
      Object.assign(enemies[0], { alive: false, weapon: 'pistol', clips: 0 });
      Object.assign(enemies[1], { alive: false, weapon: 'smg', clips: 1 });
    }));
    expect(g.stash).toEqual(stashOf({ smg: 1, clip: 1 }));
    expect(g.loot).toEqual(stashOf({ pistol: 1, smg: 1, clip: 1 }));
    expect(g.sold).toEqual(stashOf({ pistol: 1 }));
    expect(g.saleCredits).toBe(4);
  });

  it('uses the story prices', () => {
    expect(storyRulesOf(fresh())).toEqual(storyGearRules([]));
  });
});

describe('armory research', () => {
  it('shows a card for an armory node', () =>
    expect(nodeCard('armory1', null)!.rows[0]).toEqual(['EFFECT', 'SPACE 60']));
});
