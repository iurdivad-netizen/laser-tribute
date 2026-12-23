import { describe, expect, it } from 'vitest';
import { App, type AppOptions } from '../src/app';
import { CAPITAL_GATES, CAPITAL_REGION, REGIONS } from '../src/core/world/planet';
import { SCENES } from '../src/core/world/story';
import { type Holder, type World } from '../src/core/world/world';
import { CAMPAIGN_SAVE_KEY, LastMode, SaveStore, type SaveStorage } from '../src/save';
import { DIFFICULTY_SCREEN } from '../src/screens/difficulty';
import { PLANET } from '../src/screens/planet';
import { SCENE } from '../src/screens/scene';
import { SQUAD } from '../src/screens/squad';
import { TITLE } from '../src/screens/title';
import { StoryStore } from '../src/storysave';
import { CAMPAIGN_LENGTH } from '../src/core/gen';
import { corridorRows, makeState } from './helpers';

const mid = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const region = (id: number) => ({ x: PLANET.map.x + REGIONS[id].x, y: PLANET.map.y + REGIONS[id].y });
const START = { x: 240, y: 345 };
const RESULT_CONTINUE = { x: 240, y: 235 };
const NEXT = { x: 10, y: 10 };

function memory(): SaveStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

function setup(storage = memory(), opts: AppOptions = {}) {
  let t = 0;
  const app = new App({
    clock: () => t,
    newSeed: () => 5,
    store: new SaveStore(storage, 3),
    campaignStore: new SaveStore(storage, CAMPAIGN_LENGTH, 'campaign'),
    storyStore: new StoryStore(storage),
    last: new LastMode(storage),
    createMission: () => makeState(corridorRows('PPPP.')),
    ...opts,
  });
  const click = (p: { x: number; y: number }) => { t += 500; app.click(p); };
  const press = (k: string) => { t += 500; return app.key(k); };
  const newStory = () => {
    click(mid(TITLE.newStory));
    click(mid(DIFFICULTY_SCREEN.calm));
  };
  const playing = () => (app as unknown as { scenePlay: { scene: { id: string }; phase: string; index: number } | null }).scenePlay;
  /** Clicks through scenes (taking option 1 at a choice) until the screen is no longer a scene; returns the ids shown. */
  const drain = (): string[] => {
    const ids: string[] = [];
    for (let guard = 0; guard < 60 && app.screen === 'scene'; guard++) {
      const p = playing()!;
      if (ids[ids.length - 1] !== p.scene.id) ids.push(p.scene.id);
      click(p.phase === 'choice' ? mid(SCENE.choices[1]) : NEXT);
    }
    return ids;
  };
  const tick = (ms: number) => { t += ms; };
  return { app, storage, click, press, newStory, playing, drain, tick };
}

const hold = (w: World, ids: number[], holder: Holder = 'player'): World => ({
  ...w,
  regions: w.regions.map((r, i) => (ids.includes(i) ? { ...r, holder } : { ...r })),
});
const ALL_BUT = (...keep: string[]) => SCENES.map((s) => s.id).filter((id) => !keep.includes(id));

describe('scenes in the app', () => {
  it('shows the landing on a new story, advances by click, saves it as seen, and does not replay on reload', () => {
    const { app, storage, click, newStory, playing } = setup();
    newStory();
    expect(app.screen).toBe('scene');
    expect(playing()?.scene.id).toBe('landing');
    click(NEXT);
    expect(playing()?.index).toBe(1);
    click(NEXT);
    click(NEXT);
    click(NEXT);
    expect(app.screen).toBe('planet');
    expect(app.story?.seen).toEqual(['landing']);
    const again = setup(storage);
    again.click(mid(TITLE.story));
    expect(again.app.screen).toBe('planet');
    expect(again.app.story?.seen).toEqual(['landing']);
  });

  it('Space and Enter advance a line, Escape skips a plain scene', () => {
    const { app, press, newStory, playing } = setup();
    newStory();
    expect(press(' ')).toBe(true);
    expect(playing()?.index).toBe(1);
    expect(press('Enter')).toBe(true);
    expect(playing()?.index).toBe(2);
    press('Escape');
    expect(app.screen).toBe('planet');
    expect(app.story?.seen).toContain('landing');
  });

  it('never enters the scene screen when scenes are off', () => {
    const { app, newStory } = setup(memory(), { scenes: false });
    newStory();
    expect(app.screen).toBe('planet');
    expect(app.story?.seen).toEqual([]);
  });

  it('shows first-blood after the first won fight, then the planet', () => {
    const { app, click, newStory, drain } = setup();
    newStory();
    drain();
    click(region(1));
    click(mid(PLANET.act));
    click(mid(SQUAD.start));
    click(START);
    app.controller!.key('e');
    app.update(1000);
    app.update(2200);
    expect(app.screen).toBe('result');
    click(RESULT_CONTINUE);
    expect(app.screen).toBe('scene');
    expect(drain()).toEqual(['banter', 'first-blood']);
    expect(app.screen).toBe('planet');
  });

  it('Escape on a choice scene shows the choice and never makes it; picking applies, saves and replies', () => {
    const { app, storage, click, press, newStory, drain, playing } = setup();
    newStory();
    drain();
    const w = hold(app.story!, [1, 2, 4, 6, 7]);
    app.story = { ...w, day: 20, seen: ALL_BUT('offer') };
    click(region(5));
    click(mid(PLANET.act));
    expect(app.screen).toBe('scene');
    expect(playing()?.scene.id).toBe('offer');
    press('Escape');
    expect(app.screen).toBe('scene');
    expect(playing()?.phase).toBe('choice');
    expect(app.story?.seen).not.toContain('offer');
    const before = app.story!.credits;
    click(mid(SCENE.choices[0]));
    expect(app.story?.chosen).toEqual({ offer: 0 });
    expect(app.story!.credits).toBeGreaterThanOrEqual(before + 60);
    expect(playing()?.phase).toBe('reply');
    click(NEXT);
    expect(app.screen).toBe('planet');
    const again = setup(storage);
    again.click(mid(TITLE.story));
    expect(again.app.screen).toBe('planet');
    expect(again.app.story?.chosen).toEqual({ offer: 0 });
    expect(again.app.story?.seen).toContain('offer');
  });

  it('shows at most 3 scenes per stop and the rest at the next one', () => {
    const { app, click, newStory, drain } = setup();
    newStory();
    drain();
    const w = hold(app.story!, [1, 2, 4, 6, 7]);
    app.story = {
      ...w, day: 20, seen: [], fallen: [{ name: 'Brandt', kills: 0, trained: 0 }],
      soldiers: w.soldiers.filter((s) => s.name !== 'Brandt'), squad: ['Alvarez', 'Chen', 'Dubois'], namesUsed: 5,
    };
    click(region(5));
    click(mid(PLANET.act));
    expect(drain()).toHaveLength(3);
    expect(app.screen).toBe('planet');
    const left = app.story!.seen.length;
    // another stop: a visit to the wild region 3
    app.story = hold(app.story!, [2]);
    click(region(3));
    click(mid(PLANET.act));
    expect(drain().length).toBeGreaterThan(0);
    expect(app.story!.seen.length).toBeGreaterThan(left);
  });

  it('plays the victory scene, then the escaped commander, before the end screen when the capital falls', () => {
    const { app, click, newStory, drain } = setup();
    newStory();
    drain();
    app.story = { ...hold(app.story!, [...CAPITAL_GATES.slice(0, 2), 1, 2, 4, 6, 7]), seen: ALL_BUT('victory', 'krail-escape', 'defeat') };
    click(region(CAPITAL_REGION));
    click(mid(PLANET.act));
    click(mid(SQUAD.start));
    click(START);
    app.controller!.key('e');
    app.update(1000);
    app.update(2200);
    click(RESULT_CONTINUE);
    expect(app.screen).toBe('scene');
    expect(drain()).toEqual(['victory', 'krail-escape']); // no banter once the story is over
    expect(app.screen).toBe('end');
    expect(app.story?.heard).toEqual([]);
  });

  it('leaves the campaign save alone', () => {
    const { storage, newStory, drain } = setup();
    newStory();
    drain();
    expect(storage.data.has(CAMPAIGN_SAVE_KEY)).toBe(false);
  });
});

describe('the commander on the radio', () => {
  it('opens with static, once for lines in a row and again after an answer', () => {
    const played: string[] = [];
    const sound = { play: (n: string) => void played.push(n), unlock: () => undefined, toggleMute: () => '', changeVolume: () => '', muted: false, volume: 1 };
    const h = setup(memory(), { sound });
    h.newStory();
    h.drain();
    const statics = () => played.filter((n) => n === 'static').length;
    h.app.story = { ...h.app.story!, status: 'won', seen: ALL_BUT('krail-escape') };
    (h.app as unknown as { showScenes(then: string): void }).showScenes('end');
    expect(statics()).toBe(0); // the squad speaks first
    h.click(NEXT);
    expect(statics()).toBe(1);
    h.click(NEXT);
    h.click(NEXT);
    expect(statics()).toBe(1);
    h.app.story = { ...hold(h.app.story!, [1, 2, 4]), status: 'active', seen: ALL_BUT('krail-hello') };
    (h.app as unknown as { showScenes(then: string): void }).showScenes('planet');
    expect(statics()).toBe(2);
    h.click(NEXT);
    h.click(NEXT);
    expect(statics()).toBe(3);
  });
});

describe('scene input safety', () => {
  const offerStop = () => {
    const h = setup();
    h.newStory();
    h.drain();
    const w = hold(h.app.story!, [1, 2, 4, 6, 7]);
    h.app.story = { ...w, day: 20, seen: ALL_BUT('offer') };
    h.click(region(5));
    h.click(mid(PLANET.act));
    return h;
  };

  it('does not let a fast click after the last scene reach the planet', () => {
    const { app, click, newStory, tick } = setup();
    newStory();
    click(NEXT);
    click(NEXT);
    click(NEXT);
    click(NEXT); // the last line: the scene ends and the planet shows
    expect(app.screen).toBe('planet');
    tick(50);
    app.click(region(5));
    expect((app as unknown as { selectedRegion: number | null }).selectedRegion).toBeNull();
  });

  it('does not let a double-click on the last line pick a choice', () => {
    const { app, click, tick, playing } = offerStop();
    click(NEXT);
    click(NEXT);
    click(NEXT); // the last line: the choice buttons come up
    expect(playing()?.phase).toBe('choice');
    tick(50);
    app.click(mid(SCENE.choices[0]));
    expect(app.story?.chosen).toEqual({});
    tick(500);
    app.click(mid(SCENE.choices[0]));
    expect(app.story?.chosen).toEqual({ offer: 0 });
  });

  it('ignores a held Escape: it skips once, and the repeat does not leave the planet', () => {
    const { app, press, newStory, tick } = setup();
    newStory();
    press('Escape');
    expect(app.screen).toBe('planet');
    tick(30);
    app.key('Escape', true);
    tick(30);
    app.key('Escape', true);
    expect(app.screen).toBe('planet');
  });

  it('shows a scene cut off by a reload when the story is continued', () => {
    const first = setup();
    first.newStory();
    expect(first.playing()?.scene.id).toBe('landing');
    const again = setup(first.storage);
    again.click(mid(TITLE.story));
    expect(again.app.screen).toBe('scene');
    expect(again.playing()?.scene.id).toBe('landing');
  });
});

describe('banter after a mission', () => {
  type Harness = ReturnType<typeof setup>;
  /** Attacks region 1 and ends the first turn, which wins the stub mission: the result card is up. */
  const fight = (h: Harness) => {
    h.click(region(1));
    h.click(mid(PLANET.act));
    h.click(mid(SQUAD.start));
    h.click(START);
    h.app.controller!.key('e');
    h.app.update(1000);
    h.app.update(2200);
    expect(h.app.screen).toBe('result');
  };
  const atResult = (opts: AppOptions = {}) => {
    const h = setup(memory(), opts);
    h.newStory();
    h.drain();
    fight(h);
    return h;
  };

  it('plays banter once, outside the scene limit, and never as seen', () => {
    const h = atResult();
    h.click(RESULT_CONTINUE);
    expect(h.playing()?.scene.id).toBe('banter');
    expect((h.app as unknown as { scenesThisStop: number }).scenesThisStop).toBe(0);
    const heard = h.app.story!.heard;
    expect(heard.length).toBeGreaterThan(0);
    expect(h.app.story!.seen).not.toContain('banter');
    const again = setup(h.storage); // a reload during banter drops it
    again.click(mid(TITLE.story));
    expect(again.app.story?.heard).toEqual(heard);
    expect(again.playing()?.scene.id).toBe('first-blood');
  });

  it('Escape ends all banter and goes on to the story scenes', () => {
    const h = atResult();
    h.click(RESULT_CONTINUE);
    h.press('Escape');
    expect(h.playing()?.scene.id).toBe('first-blood');
    expect(h.app.story!.seen).not.toContain('banter');
  });

  it('a second click right after the result does not skip the first line', () => {
    const h = atResult();
    h.click(RESULT_CONTINUE);
    h.app.click(NEXT);
    expect(h.playing()).toMatchObject({ scene: { id: 'banter' }, index: 0 });
  });

  it('no banter with scenes off', () => {
    const h = setup(memory(), { scenes: false });
    h.newStory();
    fight(h);
    h.click(RESULT_CONTINUE);
    expect(h.app.screen).toBe('planet');
    expect(h.app.story?.heard).toEqual([]);
  });

  it('a hired speaker shows their own name', () => {
    const h = setup();
    h.newStory();
    h.drain();
    const w = h.app.story!;
    h.app.story = { ...w, soldiers: [{ ...w.soldiers[0], name: 'Evans' }], squad: ['Evans'], namesUsed: 5 };
    fight(h);
    h.click(RESULT_CONTINUE);
    expect(h.playing()?.scene.id).toBe('banter');
    expect((h.app as unknown as { sceneView(): { speaker: string } }).sceneView().speaker).toBe('Evans');
  });
});
