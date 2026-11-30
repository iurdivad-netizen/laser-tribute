import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App, type AppOptions } from '../src/app';
import { CAMPAIGN_LENGTH } from '../src/core/gen';
import { LastMode, SaveStore, type SaveStorage } from '../src/save';
import { COMIC, type ComicView } from '../src/screens/comic';
import { DIFFICULTY_SCREEN } from '../src/screens/difficulty';
import { PLANET } from '../src/screens/planet';
import { SQUAD } from '../src/screens/squad';
import { TITLE } from '../src/screens/title';
import { REGIONS } from '../src/core/world/planet';
import { StoryStore } from '../src/storysave';
import { corridorRows, makeState } from './helpers';

const texts = vi.hoisted(() => [] as string[]);
vi.mock('../src/ui/text', async (original) => ({
  ...(await original<typeof import('../src/ui/text')>()),
  drawText: (_ctx: unknown, s: string) => void texts.push(s),
}));
beforeEach(() => { texts.length = 0; });

const mid = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const START = { x: 240, y: 345 };
const RESULT_CONTINUE = { x: 240, y: 235 };
const NEXT = { x: 100, y: 100 };

function memory(): SaveStorage {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function setup(opts: AppOptions = {}) {
  let t = 0;
  let missions = 0;
  const storage = memory();
  const app = new App({
    clock: () => t,
    newSeed: () => 5,
    store: new SaveStore(storage, 3),
    campaignStore: new SaveStore(storage, CAMPAIGN_LENGTH, 'campaign'),
    storyStore: new StoryStore(storage),
    last: new LastMode(storage),
    scenes: false,
    skipTitle: true,
    comic: true,
    createMission: () => { missions += 1; return makeState(corridorRows('PPPP.')); },
    ...opts,
  });
  const wait = () => { t += 500; };
  const click = (p: { x: number; y: number }, pointer: 'mouse' | 'touch' = 'mouse') => { wait(); app.click(p, pointer); };
  const press = (k: string, repeat = false) => { wait(); return app.key(k, repeat); };
  const view = () => (app as unknown as { comicView: ComicView }).comicView;
  return { app, click, press, view, wait, missions: () => missions };
}

describe('the comic before a mission', () => {
  it('shows panel 1 after START and starts the mission after the fifth', () => {
    const { app, click, view, missions } = setup();
    click(START);
    expect([app.screen, view().shown, missions()]).toEqual(['comic', 1, 0]);
    for (let n = 2; n <= 5; n++) {
      click(NEXT);
      expect(view().shown).toBe(n);
    }
    click(NEXT);
    expect([app.screen, missions()]).toEqual(['mission', 1]);
  });

  it('names the map and mission number outside the story', () => {
    const { click, view } = setup();
    click(START);
    expect([view().heading, view().area]).toEqual(['OUTPOST, MISSION 1 OF 3', 'south']);
  });

  it('names the region and shows its planet area in the story', () => {
    const { app, click, view } = setup({ skipTitle: false });
    click(mid(TITLE.newStory));
    click(mid(DIFFICULTY_SCREEN.calm));
    app.story = { ...app.story!, regions: app.story!.regions.map((r, i) => (i === 5 ? { ...r, holder: 'player' as const } : r)) };
    click({ x: PLANET.map.x + REGIONS[11].x, y: PLANET.map.y + REGIONS[11].y });
    click(mid(PLANET.act));
    click(mid(SQUAD.start));
    click(START);
    expect([app.screen, view().heading, view().area]).toEqual(['comic', 'BLACKROCK CAMP', 'west']);
  });

  it('plays in the campaign too', () => {
    const { app, click } = setup({ skipTitle: false });
    click(mid(TITLE.campaign));
    click(START);
    expect(app.screen).toBe('comic');
  });

  it('is skipped at once by SKIP or Esc', () => {
    for (const skip of ['click', 'Escape'] as const) {
      const { app, click, press, missions } = setup();
      click(START);
      if (skip === 'click') click(mid(COMIC.skip));
      else press(skip);
      expect([app.screen, missions()], skip).toEqual(['mission', 1]);
    }
  });

  it('turns by Space and Enter, and ignores held keys', () => {
    const { app, press, click, view } = setup();
    click(START);
    press(' ');
    press('Enter');
    expect(view().shown).toBe(3);
    for (const k of [' ', 'Enter', 'Escape']) press(k, true);
    expect([app.screen, view().shown]).toEqual(['comic', 3]);
  });

  it.each([' ', 'Enter'])('does not end turn 1 with a held or doubled "%s" from the last panel', (k) => {
    const { app, press, click, wait } = setup();
    click(START);
    for (let n = 1; n <= 5; n++) press(k);
    expect(app.screen).toBe('mission');
    app.key(k); // a second tap inside the input lock
    wait();
    app.key(k, true); // the same press still held after it
    expect(app.controller!.state.turn).toBe('player');
    press(k); // a deliberate press still ends the turn
    expect(app.controller!.state.turn).not.toBe('player');
  });

  it('ignores the second click of a double-click on START and on panel 5', () => {
    const { app, click, view } = setup();
    click(START);
    app.click(NEXT);
    app.click(mid(COMIC.skip));
    expect([app.screen, view().shown]).toEqual(['comic', 1]);
    for (let n = 2; n <= 5; n++) click(NEXT);
    click(NEXT);
    const reached = vi.spyOn(app as unknown as { figureAt: () => unknown }, 'figureAt');
    app.click({ x: 240, y: 150 });
    expect(reached).not.toHaveBeenCalled();
    click({ x: 240, y: 150 }); // after the lock the same point does reach the map
    expect(reached).toHaveBeenCalled();
  });

  it('keeps the page under the sound keys and keeps the sound hint off SKIP', () => {
    const { app, click, press, view, wait } = setup();
    click(START);
    for (const k of ['m', '-', '=']) press(k);
    expect(view().shown).toBe(1);
    for (let i = 0; i < 20; i++) wait(); // past the volume notice, where the standing hint would show
    const ctx = new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D;
    texts.length = 0;
    app.draw(ctx, 0);
    expect(texts).toContain('SKIP');
    expect(texts).not.toContain('M: sound on/off   - =: volume');
  });

  it('opens at panel 1 again for the next mission', () => {
    const { app, click, view } = setup();
    click(START);
    for (let n = 2; n <= 5; n++) click(NEXT);
    click(NEXT);
    app.controller!.key('e'); // no enemies: ending the turn wins
    app.update(10_000);
    app.update(12_000);
    click(RESULT_CONTINUE);
    click(START);
    expect([app.screen, view().shown]).toEqual(['comic', 1]);
  });

  it('takes a tap just outside SKIP as skip, in a resized window', () => {
    const { app, click } = setup();
    app.resize(960, 800, 1); // the menu is drawn at twice the size
    click({ x: START.x * 2, y: START.y * 2 });
    click({ x: (COMIC.skip.x - 3) * 2, y: (COMIC.skip.y + 5) * 2 }, 'touch');
    expect(app.screen).toBe('mission');
  });

  it('is off unless asked for', () => {
    const { app, click } = setup({ comic: undefined });
    click(START);
    expect(app.screen).toBe('mission');
  });
});
