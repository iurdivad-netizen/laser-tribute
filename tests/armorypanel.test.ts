import { describe, expect, it } from 'vitest';
import { App } from '../src/app';
import { stashOf } from '../src/core/stash';
import { ARMORY_KEYS, buy, canBuy, canSell, marketPrice, sell } from '../src/core/world/armory';
import { buildingInfo } from '../src/core/world/buildinginfo';
import { itemOfKey } from '../src/core/world/iteminfo';
import { newWorld } from '../src/core/world/world';
import { BUILDINGS, buildingStatus } from '../src/screens/base';
import { PANEL, drawPanel, panelAction, panelHit, panelItem, panelRows } from '../src/screens/basepanels';
import { DIFFICULTY_SCREEN } from '../src/screens/difficulty';
import { PLANET } from '../src/screens/planet';
import { TITLE } from '../src/screens/title';
import { StoryStore } from '../src/storysave';
import { onText, type TextRun } from '../src/ui/text';

const fresh = () => newWorld(1, 'calm');
const rich = { ...fresh(), credits: 999999 };
const mid = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const ctx = () => new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D;
function runs(draw: (c: CanvasRenderingContext2D) => void): TextRun[] {
  const out: TextRun[] = [];
  const stop = onText((r) => out.push(r));
  draw(ctx());
  stop();
  return out;
}

describe('buying and selling', () => {
  it('buys and sells one item', () => {
    const w = buy(fresh(), 'rifle');
    expect([w.stash.rifle, w.credits]).toEqual([3, 100]);
    expect(sell(w, 'rifle').credits).toBe(110);
  });

  it('does not buy past the room or the save limit', () => {
    expect(canBuy({ ...rich, stash: stashOf({ rifle: 40 }) }, 'smg')).toBe(false);
    expect(canBuy({ ...rich, stash: stashOf({ grenade: 99 }) }, 'grenade')).toBe(false);
    expect(canBuy({ ...rich, stash: stashOf({ medkit: 30, clip: 10 }) }, 'medkit')).toBe(false);
  });

  it('refuses what it cannot do', () => {
    expect(() => buy({ ...fresh(), credits: 49 }, 'rifle')).toThrow();
    expect(() => sell(fresh(), 'smg')).toThrow();
    expect(canSell({ ...fresh(), status: 'lost' }, 'rifle')).toBe(false);
    expect(canBuy({ ...rich, status: 'won' }, 'rifle')).toBe(false);
    expect(canBuy(rich, 'pistol')).toBe(false);
  });

  it('keeps sale money within the limit of a save', () => expect(sell(rich, 'rifle').credits).toBe(999999));

  it('prices an item as the equipment screen does, cheaper once researched', () => {
    expect(marketPrice(fresh(), 'rifle')).toBe(50);
    const researched = { ...fresh(), research: { done: ['shotgun'], active: null, studied: [] } };
    expect(marketPrice(researched, 'shotgun')).toBeLessThan(marketPrice(fresh(), 'shotgun'));
  });
});

describe('armory rows', () => {
  it('lists stock with sale prices', () => {
    const rows = panelRows('stock', fresh());
    expect(rows).toHaveLength(ARMORY_KEYS.length);
    expect(rows[0]).toEqual({ label: 'RIFLE', detail: 'HAVE 2  SELL 10', enabled: true });
    expect(rows[ARMORY_KEYS.indexOf('smg')].enabled).toBe(false);
    expect(rows[ARMORY_KEYS.indexOf('clip')].label).toBe('SPARE CLIP');
  });

  it('lists the market with prices', () => {
    const rows = panelRows('market', fresh());
    expect(rows).toHaveLength(ARMORY_KEYS.length);
    expect(rows[0]).toEqual({ label: 'RIFLE', detail: 'PRICE 50  HAVE 2', enabled: true });
  });

  it('offers SELL on stock and BUY on the market, only when it can', () => {
    expect(panelAction('stock', fresh(), 0)).toBe('SELL');
    expect(panelAction('stock', fresh(), ARMORY_KEYS.indexOf('smg'))).toBeNull();
    expect(panelAction('market', fresh(), 0)).toBe('BUY');
    expect(panelAction('market', { ...fresh(), credits: 0 }, 0)).toBeNull();
    expect(panelAction('market', fresh(), null)).toBeNull();
  });

  it('opens an item card from the name of every row but the clip', () => {
    for (const view of ['stock', 'market'] as const) {
      ARMORY_KEYS.forEach((key, i) => expect(panelItem(view, i), key).toEqual(itemOfKey(key)));
    }
    expect(itemOfKey('clip')).toBeNull();
    expect(itemOfKey('grenade')).toEqual({ kind: 'throwable', id: 'frag' });
  });

  it('has STOCK and BUY tabs on the armory views only, with the armory space in use', () => {
    const at = mid(PANEL.tabs.market);
    expect(panelHit('stock', at.x, at.y, fresh(), 0)).toEqual({ kind: 'tab', view: 'market' });
    expect(panelHit('lab', at.x, at.y, fresh(), 0)).toBeNull();
    for (const view of ['stock', 'market'] as const) {
      const texts = runs((c) => drawPanel(c, view, fresh(), null, 0, '')).map((r) => r.text);
      expect(texts).toEqual(expect.arrayContaining(['ARMORY', 'STOCK', 'BUY', 'SPACE 2/40']));
    }
    expect(runs((c) => drawPanel(c, 'lab', fresh(), null, 0, '')).map((r) => r.text)).not.toContain('STOCK');
  });

  it('keeps full armory views inside the screen', () => {
    const w = { ...rich, stash: stashOf(Object.fromEntries(ARMORY_KEYS.map((k) => [k, 99]))) };
    for (const view of ['stock', 'market'] as const) {
      for (const page of [0, 1]) {
        for (const r of runs((c) => drawPanel(c, view, w, 0, page, 'Bought Rifle.'))) {
          const left = r.align === 'left' ? r.x : r.align === 'right' ? r.x - r.width : r.x - Math.floor(r.width / 2);
          expect(left, r.text).toBeGreaterThanOrEqual(0);
          expect(left + r.width, r.text).toBeLessThanOrEqual(480);
        }
      }
    }
  });

  it('is the ARMORY building in the base, showing the space in use', () => {
    expect(BUILDINGS.find((b) => b.id === 'market')!.name).toBe('ARMORY');
    expect(buildingStatus(fresh(), 'market')).toEqual(['SPACE 2/40', '9 ITEMS LOCKED']);
    // the workshop's running job holds a space too
    const busy = { ...fresh(), production: { item: 'clip' as const, daysLeft: 1 } };
    expect(runs((c) => drawPanel(c, 'stock', busy, null, 0, '')).map((r) => r.text).join(' ')).toContain('SPACE 3/40');
  });
});

describe('the armory in the app', () => {
  function setup() {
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
    const priv = app as unknown as { panelId: string; panelSelected: number | null; baseNotice: string };
    return { app, click, priv, storyStore };
  }

  it('opens the armory on STOCK, switches to BUY, and one press buys one', () => {
    const { app, click, priv, storyStore } = setup();
    expect(app.screen).toBe('panel');
    expect(priv.panelId).toBe('stock');
    click(mid(PANEL.tabs.market));
    expect(priv.panelId).toBe('market');
    click(mid(PANEL.rows[0]));
    click(mid(PANEL.act));
    app.click(mid(PANEL.act)); // the second click of a double-click: the clock has not moved
    expect(app.story!.stash.rifle).toBe(3);
    expect(priv.baseNotice).toBe('Bought Rifle.');
    expect(storyStore.load()!.world.stash).toEqual(app.story!.stash);
  });

  it('sells from STOCK and forgets the selection on a tab switch', () => {
    const { app, click, priv } = setup();
    click(mid(PANEL.rows[0]));
    click(mid(PANEL.actNarrow)); // the stock view shares the button row with STUDY
    expect([app.story!.stash.rifle, app.story!.credits]).toEqual([1, 160]);
    expect(priv.baseNotice).toBe('Sold Rifle.');
    click(mid(PANEL.tabs.market));
    expect(priv.panelSelected).toBeNull();
    expect(priv.baseNotice).toBe('');
  });

  it('explains the building from either view', () => {
    const { app, click } = setup();
    const first = buildingInfo('market', app.story!).lines[0].slice(0, 24).toLowerCase();
    for (const view of ['stock', 'market'] as const) {
      click(mid(PANEL.tabs[view]));
      click(mid(PANEL.info));
      expect(runs((c) => app.draw(c, 0)).some((r) => r.text.toLowerCase().includes(first)), view).toBe(true);
      click({ x: 10, y: 395 });
    }
  });
});
