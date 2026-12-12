import { describe, expect, it } from 'vitest';
import { App } from '../src/app';
import { CAMPAIGN_LENGTH } from '../src/core/gen';
import { defaultLoadout } from '../src/core/loadout';
import { emptyStash, stashOf } from '../src/core/stash';
import type { Settlement } from '../src/core/world/armory';
import { buildingInfo } from '../src/core/world/buildinginfo';
import { itemCard } from '../src/core/world/iteminfo';
import { attackable, newWorld, type World } from '../src/core/world/world';
import { LastMode, SaveStore, type SaveStorage } from '../src/save';
import { blockReasonFor, DEFAULT_VIEW, drawEquipment, type EquipmentView } from '../src/screens/equipment';
import { STORY_KIT_BUDGET } from '../src/core/world/barracks';
import { drawResult, gearLines } from '../src/screens/result';
import { DIFFICULTY_SCREEN } from '../src/screens/difficulty';
import { PLANET } from '../src/screens/planet';
import { REGIONS } from '../src/core/world/planet';
import { SQUAD } from '../src/screens/squad';
import { TITLE } from '../src/screens/title';
import { storyGearRules } from '../src/core/world/base';
import { StoryStore } from '../src/storysave';
import { onText, type TextRun } from '../src/ui/text';
import { corridorRows, makeState } from './helpers';

const ctx = () => new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true }) as unknown as CanvasRenderingContext2D;
function runs(draw: (c: CanvasRenderingContext2D) => void): TextRun[] {
  const out: TextRun[] = [];
  const stop = onText((r) => out.push(r));
  draw(ctx());
  stop();
  return out;
}
const texts = (draw: (c: CanvasRenderingContext2D) => void): string[] => runs(draw).map((r) => r.text);

const settled = (part: Partial<Settlement>): Settlement => ({
  stash: emptyStash(), loot: emptyStash(), sold: emptyStash(), saleCredits: 0, lost: emptyStash(), ...part,
});

describe('the story result lines', () => {
  it('writes the pay and what was sold after a win, and what was lost after a defeat', () => {
    expect(gearLines(settled({ sold: stashOf({ pistol: 1 }), saleCredits: 4 }), 35)).toEqual(['Mission pay 35', 'Sold: 1 pistol (+4)']);
    expect(gearLines(settled({ lost: stashOf({ rifle: 2, grenade: 4 }) }), 0)).toEqual(['Lost: 2 rifles, 4 grenades']);
  });

  it('keeps a long list to three lines that fit the frame', () => {
    const everything = stashOf({ rifle: 4, shotgun: 4, smg: 4, sniper: 4, grenade: 16, smoke: 16, clip: 8, medkit: 4, armour: 4, scope: 4 });
    for (const lines of [gearLines(settled({ sold: everything, saleCredits: 999 }), 35), gearLines(settled({ lost: everything }), 0)]) {
      expect(lines.length).toBeLessThanOrEqual(3);
      for (const line of lines) expect(line.length * 6, line).toBeLessThanOrEqual(244);
    }
  });

  it('draws them under the card, only when given', () => {
    const view = {
      result: { won: true, survivors: 4, squadSize: 4, enemiesKilled: 3, enemyCount: 3, turns: 5 },
      missionName: 'DUST FLATS', fallen: [], nextBudget: 150, loot: '', promoted: [],
    };
    const drawn = runs((c) => drawResult(c, { ...view, gear: ['Mission pay 35', 'Sold: 1 pistol (+4)'] }));
    const pay = drawn.find((r) => r.text === 'Mission pay 35')!;
    expect(pay.y).toBeGreaterThanOrEqual(276);
    expect(drawn.find((r) => r.text === 'Sold: 1 pistol (+4)')!.y).toBe(pay.y + 12);
    expect(texts((c) => drawResult(c, view)).join(' ')).not.toContain('Mission pay');
    expect(texts((c) => drawResult(c, { ...view, nextBudget: undefined })).join(' ').toUpperCase()).not.toContain('BUDGET');
  });
});

describe('the item card in the story', () => {
  const rows = (id: 'sniper' | 'pistol', w: World) => itemCard({ kind: 'weapon', id }, w).rows.slice(-2);

  it('describes the market price and research', () => {
    const fresh = newWorld(1, 'calm');
    expect(rows('sniper', fresh)).toEqual([['MARKET', '120  SELL 16'], ['STATUS', 'NOT RESEARCHED']]);
    const done = { ...fresh, research: { done: ['shotgun', 'smg', 'sniper'], active: null, studied: [] } };
    expect(rows('sniper', done)).toEqual([['MARKET', '80  SELL 16'], ['STATUS', 'RESEARCHED']]);
    expect(rows('pistol', fresh)).toEqual([['MARKET', 'FREE'], ['STATUS', 'STANDARD ISSUE']]);
  });

  it('shows the base price outside the story', () => {
    expect(itemCard({ kind: 'weapon', id: 'sniper' }, null).rows.at(-1)).toEqual(['PRICE', '40']);
  });

  it('prices the frag and the scope like the market', () => {
    const fresh = newWorld(1, 'calm');
    expect(itemCard({ kind: 'throwable', id: 'frag' }, fresh).rows.at(-1)).toEqual(['STATUS', 'RESEARCHED']);
    expect(itemCard({ kind: 'scope' }, fresh).rows.at(-1)).toEqual(['STATUS', 'NOT RESEARCHED']);
  });
});

describe('the armory building info', () => {
  it('explains prices, returns and automatic sales', () => {
    const info = buildingInfo('market', newWorld(1, 'calm'));
    expect(info.title).toBe('ARMORY');
    const text = info.lines.join(' ');
    expect(text).not.toContain('150%');
    for (const part of ['2x', '1.5x', '0.4x', 'lost', 'sold']) expect(text).toContain(part);
    expect(info.lines).toHaveLength(4);
  });
});

describe('the equipment screen', () => {
  const draw = (view: Partial<EquipmentView>) => texts((c) => drawEquipment(c, defaultLoadout(), null, { ...DEFAULT_VIEW, ...view }));
  const pistols = defaultLoadout().map((s) => ({ ...s, weapon: 'pistol' as const }));

  it('takes story gear from the armory: no credits or prices, and says when the armory has none left', () => {
    const rules = storyGearRules([]);
    const view = { ...DEFAULT_VIEW, budget: STORY_KIT_BUDGET, level: rules, stash: stashOf({ rifle: 2 }), stashHeading: 'In the armory:' };
    const kit = pistols.map((s) => ({ ...s, grenades: 0 }));
    const drawn = texts((c) => drawEquipment(c, kit, null, view));
    expect(drawn).toContain('Pistol');
    expect(drawn).toContain('In the armory: 2 rifles');
    expect(drawn.filter((t) => /credits|FREE|\d+ cr$|\(\d+\)/i.test(t))).toEqual([]);
    expect(blockReasonFor(kit, { kind: 'plus', index: 0 }, STORY_KIT_BUDGET, view.stash, rules)).toBe('None left in the armory');
    expect(drawn).toContain('Gear comes from the armory; buy more at the base');
  });

  it('keeps the campaign heading', () => {
    expect(draw({ stash: stashOf({ rifle: 1 }) })).toContain('Found gear is free: 1 rifle');
  });

  it('shows a long armory whole, on up to three more lines', () => {
    const stash = stashOf({ rifle: 4, shotgun: 4, smg: 4, sniper: 4, grenade: 16, smoke: 16, flash: 9, incendiary: 9, clip: 8, medkit: 4, armour: 4, scanner: 4, scope: 4 });
    const drawn = runs((c) => drawEquipment(c, defaultLoadout(), null, { ...DEFAULT_VIEW, stash, stashHeading: 'In the armory:' }));
    const at = drawn.findIndex((r) => r.text === 'In the armory:');
    const lines = drawn.slice(at + 1).filter((r) => r.y > 286 && r.y < 330);
    expect(lines.map((r) => r.text).join(' ')).toContain('4 scopes');
    for (const r of lines) expect(r.width, r.text).toBeLessThanOrEqual(440);
  });
});

describe('the result screen in the app', () => {
  function setup() {
    const data = new Map<string, string>();
    const storage: SaveStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
    let t = 0;
    const app = new App({
      clock: () => t,
      newSeed: () => 5,
      store: new SaveStore(storage, 3),
      campaignStore: new SaveStore(storage, CAMPAIGN_LENGTH, 'campaign'),
      storyStore: new StoryStore(storage),
      last: new LastMode(storage),
      createMission: () => makeState(corridorRows('PPPP.')),
      scenes: false,
    });
    const click = (x: number, y: number) => { t += 500; app.click({ x, y }); };
    const mid = (r: { x: number; y: number; w: number; h: number }) => click(r.x + r.w / 2, r.y + r.h / 2);
    const win = () => {
      click(240, 345); // START on the equipment screen
      app.controller!.key('e');
      app.update(1000);
      app.update(2200);
      expect(app.screen).toBe('result');
      return texts((c) => app.draw(c, 0)).join(' | ');
    };
    return { app, click, mid, win };
  }

  it('shows the mission pay after a story mission and the armory on the equipment screen', () => {
    const s = setup();
    s.mid(TITLE.newStory);
    s.mid(DIFFICULTY_SCREEN.calm);
    const id = attackable(s.app.story!)[0];
    s.click(PLANET.map.x + REGIONS[id].x, PLANET.map.y + REGIONS[id].y);
    s.mid(PLANET.act);
    s.mid(SQUAD.start);
    expect(texts((c) => s.app.draw(c, 0)).join(' | ')).toContain('In the armory: 2 rifles');
    expect(s.win()).toContain('Mission pay');
  });

  it('does not show it after a campaign mission', () => {
    const s = setup();
    s.mid(TITLE.campaign);
    expect(s.app.screen).toBe('equipment');
    expect(s.win()).not.toContain('Mission pay');
  });
});
