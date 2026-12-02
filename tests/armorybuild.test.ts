import { describe, expect, it } from 'vitest';
import { App } from '../src/app';
import { defaultLoadout } from '../src/core/loadout';
import { stashOf, type StashKey } from '../src/core/stash';
import {
  ARMORY_KEYS, BUILD_KEYS, buildPrice, canBuild, hasRoom, marketPrice, salePrice, startBuild, trimArmory, weaponCount,
} from '../src/core/world/armory';
import { NODES } from '../src/core/world/base';
import { buildingInfo } from '../src/core/world/buildinginfo';
import { advance, incomePerDay, newWorld, type World } from '../src/core/world/world';
import { BUILDINGS, buildingStatus } from '../src/screens/base';
import { PANEL, drawPanel, panelAction, panelHit, panelItem, panelRows } from '../src/screens/basepanels';
import { DIFFICULTY_SCREEN } from '../src/screens/difficulty';
import { PLANET } from '../src/screens/planet';
import { TITLE } from '../src/screens/title';
import { StoryStore, parseStory } from '../src/storysave';
import { onText } from '../src/ui/text';

const mid = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const fresh = () => newWorld(1, 'calm');
const withDone = (done: string[]): World => ({ ...fresh(), research: { done, active: null, studied: [] } });
const rich: World = { ...fresh(), credits: 999 };
const texts = (draw: (c: CanvasRenderingContext2D) => void): string[] => {
  const out: string[] = [];
  const stop = onText((r) => out.push(r.text));
  draw(new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D);
  stop();
  return out;
};

describe('the workshop', () => {
  it('prices and times builds', () => {
    expect(BUILD_KEYS).toEqual(ARMORY_KEYS); // every item the armory stores, in the market's order
    expect((['rifle', 'shotgun', 'smg', 'sniper', 'armour', 'scope'] as const).map(buildPrice)).toEqual([30, 26, 34, 48, 24, 22]);
  });

  it('builds consumables for less than the market charges, and more than they sell for', () => {
    for (const key of ['grenade', 'smoke', 'flash', 'incendiary', 'clip', 'medkit', 'scanner'] as const) {
      expect(buildPrice(key), key).toBeLessThan(marketPrice(withDone(NODES.map((n) => n.id)), key));
      expect(buildPrice(key), key).toBeGreaterThan(salePrice(key));
    }
  });

  it('builds frags, clips and medkits from the start; other grenades and gadgets after research', () => {
    for (const key of ['grenade', 'clip', 'medkit'] as const) expect(canBuild(rich, key), key).toBe(true);
    for (const key of ['smoke', 'flash', 'incendiary', 'scanner'] as const) expect(canBuild(rich, key), key).toBe(false);
    const all: World = { ...withDone(NODES.map((n) => n.id)), credits: 999 };
    for (const key of ARMORY_KEYS) expect(canBuild(all, key), key).toBe(true);
    expect(advance(startBuild(rich, 'grenade'), 1).stash.grenade).toBe(1);
  });

  it('keeps a slot for the job, so a delivery never sells anything', () => {
    // seven of eight slots are taken: the rifle on the bench holds the last one
    const w = startBuild({ ...rich, stash: stashOf({ rifle: 3, shotgun: 4 }) }, 'rifle');
    expect(hasRoom(w, 'shotgun')).toBe(false);
    // gear arriving meanwhile is sold on arrival, where the player is told
    const found = trimArmory(w, { ...w.stash, smg: 1 });
    expect([weaponCount(found.stash), found.sold.shotgun]).toEqual([7, 1]);
    expect(advance(w, 2).stash).toEqual(stashOf({ rifle: 4, shotgun: 4 }));
  });

  it('keeps room under an item cap for the job', () => {
    const done = NODES.map((n) => n.id);
    const w = startBuild({ ...withDone(done), stash: stashOf({ armour: 3 }) }, 'armour');
    expect(hasRoom(w, 'armour')).toBe(false);
    expect(trimArmory(w, stashOf({ armour: 4 })).sold.armour).toBe(1);
    expect(advance(w, 2).stash.armour).toBe(4);
  });

  it('pays at the start and delivers after its days', () => {
    const w = startBuild(fresh(), 'rifle');
    expect([w.credits, w.production]).toEqual([120, { item: 'rifle', daysLeft: 2 }]);
    expect(advance(w, 1).stash.rifle).toBe(2);
    expect(advance(w, 1).production).toEqual({ item: 'rifle', daysLeft: 1 });
    expect(advance(w, 2).stash.rifle).toBe(3);
    expect(advance(w, 2).production).toBeNull();
    expect(advance(w, 5).stash.rifle).toBe(3);
    expect(w.production).toEqual({ item: 'rifle', daysLeft: 2 }); // advance does not touch its argument
  });

  it('ignores labs', () => {
    expect(startBuild(withDone(['labs1', 'labs2']), 'rifle').production!.daysLeft).toBe(2);
  });

  it('builds one at a time and only researched gear', () => {
    expect(canBuild(rich, 'rifle')).toBe(true);
    expect(canBuild(startBuild(rich, 'rifle'), 'rifle')).toBe(false);
    for (const key of ['sniper', 'armour', 'scope', 'pistol', 'smoke'] as StashKey[]) expect(canBuild(rich, key), key).toBe(false);
    for (const key of ['armour', 'scope'] as const) expect(canBuild({ ...rich, research: { done: [key], active: null, studied: [] } }, key)).toBe(true);
    expect(canBuild({ ...rich, credits: 29 }, 'rifle')).toBe(false);
    expect(canBuild({ ...rich, status: 'lost' }, 'rifle')).toBe(false);
    expect(canBuild({ ...rich, stash: stashOf({ rifle: 8 }) }, 'rifle')).toBe(false);
    expect(() => startBuild(rich, 'sniper')).toThrow();
  });

  it('sells the surplus when the armory filled up meanwhile', () => {
    const w: World = { ...fresh(), stash: stashOf({ rifle: 8 }), production: { item: 'rifle', daysLeft: 1 } };
    const after = advance(w, 1);
    expect(after.stash.rifle).toBe(8);
    expect(after.production).toBeNull();
    expect(after.credits).toBe(w.credits + incomePerDay(w) + 10);
  });

  it('keeps a running job through a save', () => {
    const world = advance(startBuild(rich, 'rifle'), 1);
    expect(parseStory(JSON.stringify({ version: 4, world, loadout: defaultLoadout() }))!.world).toEqual(world);
  });
});

describe('the BUILD view', () => {
  const job = startBuild(fresh(), 'rifle');

  it('lists every stored item with cost, research and the running job', () => {
    const rows = panelRows('build', fresh()).map((r) => [r.label, r.detail, r.enabled]);
    expect(rows).toHaveLength(ARMORY_KEYS.length);
    expect(rows.slice(0, 5)).toEqual([
      ['RIFLE', 'COST 30  2D', true],
      ['SHOTGUN', 'NEEDS RESEARCH', false],
      ['SMG', 'NEEDS RESEARCH', false],
      ['SNIPER', 'NEEDS RESEARCH', false],
      [expect.any(String), `COST ${buildPrice('grenade')}  1D`, true],
    ]);
    expect(rows[10]).toEqual([expect.any(String), 'NEEDS RESEARCH', false]); // armour
    expect(panelRows('build', job)[0]).toEqual({ label: 'RIFLE', detail: 'BUILDING 2D', enabled: false });
    expect(panelAction('build', fresh(), 0)).toBe('BUILD');
    expect(panelAction('build', job, 0)).toBeNull();
    expect(panelAction('build', fresh(), 1)).toBeNull();
    expect(panelItem('build', 10)).toEqual({ kind: 'gadget', id: 'armour' });
    expect(panelItem('build', ARMORY_KEYS.length)).toBeNull();
  });

  it('has a third tab and shows the job on every armory view and the camp', () => {
    expect(panelHit('stock', mid(PANEL.tabs.build).x, mid(PANEL.tabs.build).y, fresh(), 0)).toEqual({ kind: 'tab', view: 'build' });
    expect(PANEL.tabs.build.x + PANEL.tabs.build.w).toBeLessThanOrEqual(PANEL.info.x);
    for (const view of ['stock', 'market', 'build'] as const) {
      const drawn = texts((c) => drawPanel(c, view, job, null, 0, ''));
      expect(drawn, view).toContain('ARMORY');
      expect(drawn, view).toContain('BUILD');
      expect(drawn.join(' | '), view).toContain('BUILDING RIFLE 2D');
    }
    expect(buildingStatus(job, 'market')).toEqual(['BUILDING 2D', 'RIFLE']);
    const longest = startBuild({ ...rich, research: { done: ['shotgun', 'smg', 'sniper'], active: null, studied: [] } }, 'sniper');
    for (const line of buildingStatus(longest, 'market')) expect(line.length).toBeLessThanOrEqual(22);
  });

  it('explains the workshop', () => {
    expect(buildingInfo('market', fresh()).lines.join(' ')).toContain('1.2x');
  });

  it('builds a rifle from the armory and saves it', () => {
    const data = new Map<string, string>();
    const storyStore = new StoryStore({
      getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k),
    });
    let t = 0;
    const app = new App({ clock: () => t, newSeed: () => 5, storyStore, scenes: false });
    const click = (p: { x: number; y: number }) => { t += 500; app.click(p); };
    click(mid(TITLE.newStory));
    click(mid(DIFFICULTY_SCREEN.calm));
    click(mid(PLANET.base));
    click(mid(BUILDINGS.find((b) => b.id === 'market')!));
    click(mid(PANEL.tabs.build));
    click(mid(PANEL.rows[0]));
    click(mid(PANEL.act));
    expect(storyStore.load()!.world.production).toEqual({ item: 'rifle', daysLeft: 2 });
    expect((app as unknown as { baseNotice: string }).baseNotice).toBe('Building Rifle.');
    click(mid(PANEL.info));
    expect(texts((c) => app.draw(c, 0)).join(' ').toLowerCase()).toContain('workshop');
  });
});
