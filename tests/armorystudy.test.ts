import { describe, expect, it } from 'vitest';
import { App } from '../src/app';
import { defaultLoadout } from '../src/core/loadout';
import { stashOf } from '../src/core/stash';
import { ARMORY_KEYS, canStudy, study } from '../src/core/world/armory';
import { nodeById, researchCost, researchDays } from '../src/core/world/base';
import { needsMet, startResearch } from '../src/core/world/research';
import { advance, newWorld } from '../src/core/world/world';
import { BUILDINGS, buildingStatus } from '../src/screens/base';
import { PANEL, drawPanel, panelAltAction, panelHit, panelRows } from '../src/screens/basepanels';
import { DIFFICULTY_SCREEN } from '../src/screens/difficulty';
import { PLANET } from '../src/screens/planet';
import { TITLE } from '../src/screens/title';
import { StoryStore, parseStory } from '../src/storysave';
import { onText } from '../src/ui/text';

const mid = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const smgNode = nodeById('smg')!;
const have = { ...newWorld(1, 'calm'), stash: stashOf({ smg: 2 }) };
const studied = study(have, 'smg');
const started = startResearch(studied, 'smg');
const load = (world: unknown) => parseStory(JSON.stringify({ version: 4, world, loadout: defaultLoadout() }));
const texts = (draw: (c: CanvasRenderingContext2D) => void): string[] => {
  const out: string[] = [];
  const stop = onText((r) => out.push(r.text));
  draw(new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D);
  stop();
  return out;
};

describe('studying a recovered weapon', () => {
  it('consumes one and halves the research, without the prerequisite', () => {
    expect(studied.stash.smg).toBe(1);
    expect(studied.research.studied).toEqual(['smg']);
    expect(needsMet(have, smgNode)).toBe(false);
    expect(needsMet(studied, smgNode)).toBe(true);
    expect(researchCost(smgNode, studied.research.studied)).toBe(35);
    expect(researchDays(smgNode, [], studied.research.studied)).toBe(3);
    expect(started.credits).toBe(studied.credits - 35);
    expect(started.research.active).toEqual({ node: 'smg', daysLeft: 3 });
    expect(started.research.studied).toEqual(['smg']);
  });

  it('leaves unstudied research as it was', () => {
    expect(researchCost(smgNode, [])).toBe(smgNode.cost);
    expect(researchDays(smgNode, [])).toBe(smgNode.days);
  });

  it('studies each once, only the three, and only one that is held', () => {
    expect(canStudy(studied, 'smg')).toBe(false);
    expect(canStudy(have, 'rifle')).toBe(false);
    expect(canStudy(have, 'sniper')).toBe(false); // none in the armory
    expect(canStudy({ ...have, research: { ...have.research, done: ['shotgun', 'smg'] } }, 'smg')).toBe(false);
    expect(canStudy({ ...have, status: 'lost' }, 'smg')).toBe(false);
    expect(() => study(studied, 'smg')).toThrow();
  });

  it('loads a studied node researched without its prerequisite', () => {
    const finished = advance(started, 3);
    expect(finished.research.done).toContain('smg');
    for (const world of [started, finished]) expect(load(world)!.world).toEqual(world);
  });

  it('still rejects a missing prerequisite on a node that was not studied', () => {
    const cheat = { ...have, research: { done: ['smg'], active: null, studied: [] } };
    expect(load(cheat)).toBeNull();
    expect(load({ ...cheat, research: { done: [], active: { node: 'smg', daysLeft: 3 }, studied: ['sniper'] } })).toBeNull();
  });
});

describe('studying on the screens', () => {
  const row = (id: string, w: typeof have) => panelRows('lab', w).find((r) => r.label === id)!;

  it('marks a studied project in the lab and opens it', () => {
    expect(row('SMG', have).detail).toBe('NEEDS SHOTGUN');
    expect(row('SMG', studied)).toEqual({ label: 'SMG', detail: '35 CR  3D  STUDIED', enabled: true });
    expect(row('SMG', started).detail).toBe('IN PROGRESS 3D  STUDIED');
    expect(row('SMG', advance(started, 3)).detail).toBe('DONE');
    const open = (w: typeof have) => Number(buildingStatus(w, 'lab')[1].split(' ')[0]);
    expect(open(studied)).toBe(open(have) + 1);
  });

  it('offers STUDY on the stock row only', () => {
    expect(panelAltAction('stock', have, ARMORY_KEYS.indexOf('smg'))).toBe('STUDY');
    expect(panelAltAction('stock', have, ARMORY_KEYS.indexOf('rifle'))).toBeNull();
    expect(panelAltAction('stock', have, null)).toBeNull();
    expect(panelAltAction('market', have, ARMORY_KEYS.indexOf('smg'))).toBeNull();
  });

  it('puts STUDY between the action and BACK, and a touch on its edge does not sell', () => {
    const { actNarrow, alt, back } = PANEL;
    expect(actNarrow.x + actNarrow.w).toBeLessThanOrEqual(alt.x);
    expect(alt.x + alt.w).toBeLessThanOrEqual(back.x);
    expect(panelHit('stock', mid(alt).x, mid(alt).y, have, 0)).toEqual({ kind: 'alt' });
    expect(panelHit('stock', mid(actNarrow).x, mid(actNarrow).y, have, 0)).toEqual({ kind: 'act' });
    expect(panelHit('stock', alt.x + 1, mid(alt).y, have, 0, 5)).toEqual({ kind: 'alt' });
    expect(panelHit('market', mid(PANEL.act).x, mid(PANEL.act).y, have, 0)).toEqual({ kind: 'act' });
    expect(texts((c) => drawPanel(c, 'stock', have, 0, 0, ''))).toContain('STUDY');
    expect(texts((c) => drawPanel(c, 'market', have, 0, 0, ''))).not.toContain('STUDY');
  });

  it('studies from the armory and saves it', () => {
    const data = new Map<string, string>();
    const storyStore = new StoryStore({
      getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k),
    });
    let t = 0;
    const app = new App({ clock: () => t, newSeed: () => 5, storyStore, scenes: false });
    const click = (p: { x: number; y: number }) => { t += 500; app.click(p); };
    click(mid(TITLE.newStory));
    click(mid(DIFFICULTY_SCREEN.calm));
    app.story = { ...app.story!, stash: stashOf({ smg: 1 }) };
    click(mid(PLANET.base));
    click(mid(BUILDINGS.find((b) => b.id === 'market')!));
    click(mid(PANEL.rows[ARMORY_KEYS.indexOf('smg')]));
    click(mid(PANEL.alt));
    expect(storyStore.load()!.world.research.studied).toEqual(['smg']);
    expect(app.story!.stash.smg).toBe(0);
    expect((app as unknown as { baseNotice: string }).baseNotice.toUpperCase()).toBe('STUDIED SMG.');
    click(mid(PANEL.alt)); // nothing left to study
    expect(app.story!.research.studied).toEqual(['smg']);
  });
});
