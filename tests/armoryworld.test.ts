import { bonusPay } from '../src/core/world/bonus';
import { describe, expect, it } from 'vitest';
import { generateMission } from '../src/core/gen';
import { defaultLoadout, fitLoadout, loadoutCost, validateLoadout } from '../src/core/loadout';
import { createMission } from '../src/core/missions';
import { emptyStash, stashOf } from '../src/core/stash';
import type { GameState } from '../src/core/types';
import { missionPay, storyRulesOf } from '../src/core/world/armory';
import { deployed, STORY_KIT_BUDGET } from '../src/core/world/barracks';
import { DAYS } from '../src/core/world/difficulty';
import { SCENES, choose } from '../src/core/world/story';
import {
  attackable, incomePerDay, missionFor, newWorld, resolve, visit, type MissionSpec, type World,
} from '../src/core/world/world';
import { App } from '../src/app';
import { REGIONS } from '../src/core/world/planet';
import { PLANET } from '../src/screens/planet';
import { TITLE } from '../src/screens/title';
import { StoryStore } from '../src/storysave';

function finished(w: World, spec: MissionSpec, status: 'won' | 'lost'): GameState {
  const def = generateMission(spec.type, spec.variation, spec.difficulty, true);
  const s = createMission(def, spec.seed, deployed(w).roster, defaultLoadout(), 999, w.stash, storyRulesOf(w), spec.enemyLevel);
  s.status = status;
  return s;
}
const fight = (w: World, status: 'won' | 'lost') => {
  const spec = missionFor(w, attackable(w)[0]);
  const kit = loadoutCost(defaultLoadout(), w.stash, storyRulesOf(w));
  return { spec, kit, next: resolve(w, spec, finished(w, spec, status), defaultLoadout(), kit) };
};

describe('mission money and gear', () => {
  it('pays the mission on a win and nothing on a defeat', () => {
    const w = newWorld(1, 'calm');
    const won = fight(w, 'won');
    expect(won.next.credits).toBe(w.credits - won.kit + missionPay(won.spec.type) + bonusPay(won.spec.type) + DAYS.attack * incomePerDay(won.next));
    const lost = fight(w, 'lost');
    expect(lost.next.credits).toBe(w.credits - lost.kit + (DAYS.attack + DAYS.lossPenalty) * incomePerDay(w));
  });

  it('keeps bought gear after a win', () => {
    const w = { ...newWorld(1, 'calm'), stash: emptyStash() };
    expect(fight(w, 'won').next.stash).toEqual(stashOf({ rifle: 2, grenade: 4 }));
  });

  it('loses the deployed gear on a defeat', () => {
    const w = newWorld(1, 'calm');
    expect(fight(w, 'lost').next.stash).toEqual(emptyStash());
  });

  it('adds the price of what does not fit, within the limit of a save', () => {
    const w = { ...newWorld(1, 'calm'), credits: 999999, stash: stashOf({ rifle: 40 }) };
    const { next } = fight(w, 'won');
    expect(next.stash.rifle).toBe(40);
    expect(next.credits).toBe(999999);
  });

  it('starts a mission with no credits and an empty armory', () => {
    const w = { ...newWorld(1, 'calm'), credits: 0, stash: emptyStash() };
    const kit = fitLoadout(defaultLoadout(), STORY_KIT_BUDGET, w.stash, storyRulesOf(w));
    expect(validateLoadout(kit, STORY_KIT_BUDGET, w.stash, storyRulesOf(w))).toBeNull();
  });
});

describe('visits and scenes', () => {
  const near = (): World => {
    const w = newWorld(1, 'calm');
    return { ...w, regions: w.regions.map((r) => (r.holder === 'enemy' ? { ...r, holder: 'player' as const } : r)) };
  };

  it('sells a pistol found in the wilderness', () => {
    const w = near();
    const next = visit(w, 10);
    expect(next.stash).toEqual(w.stash);
    expect(next.credits).toBe(w.credits + 4 + DAYS.visit * incomePerDay(next));
  });

  it('sells a scene reward that does not fit', () => {
    const w = { ...newWorld(1, 'calm'), stash: stashOf({ medkit: 40 }) };
    const scene = SCENES.find((s) => s.id === 'offer' || s.id === 'refugees' ? s.choice?.[0].effect.stash === 'medkit' : false)!;
    const next = choose(w, scene, 0);
    expect(next.stash.medkit).toBe(40);
    expect(next.credits).toBe(w.credits - 30 + 5);
  });

  it('says what a wilderness visit brought', () => {
    const data = new Map<string, string>();
    const storyStore = new StoryStore({
      getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k),
    });
    storyStore.save(near(), defaultLoadout());
    let t = 0;
    const app = new App({ clock: () => t, storyStore, scenes: false });
    const click = (x: number, y: number) => { t += 500; app.click({ x, y }); };
    const mid = (r: { x: number; y: number; w: number; h: number }) => [r.x + r.w / 2, r.y + r.h / 2] as const;
    click(...mid(TITLE.story));
    const noticeAfter = (id: number) => {
      click(PLANET.map.x + REGIONS[id].x, PLANET.map.y + REGIONS[id].y);
      click(...mid(PLANET.act));
      return (app as unknown as { planetNotice: string }).planetNotice;
    };
    expect(noticeAfter(10)).toBe('Found 1 pistol. Sold 1 pistol (+4).');
    expect(noticeAfter(3)).toBe('Found 1 rifle.'); // there is room
  });
});
