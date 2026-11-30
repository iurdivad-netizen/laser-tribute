# Mission Comic Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A five-panel comic page of the trip to the mission, shown after START and before every mission, drawn from placeholder PNGs that PixelLab pictures can replace.

**Architecture:** A pure screen module (`src/screens/comic.ts`) owns panel layout, planet areas, hit test and drawing. A script draws placeholder PNGs into `art-src/comic/` and a second bakes them into `src/art/comic.generated.ts`, as the title art does. `App` gets a `comic` screen between equipment and mission.

**Tech Stack:** TypeScript, HTML5 Canvas, Vite, Vitest, Node scripts (`node:zlib`). No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-30-laser-tribute-mission-comic-design.md`

## Global Constraints

- Menu space is 480 x 400. Panels 1 to 3 are 152 x 168, panels 4 and 5 are 232 x 168.
- Captions, in order: `BOARD`, `LIFT OFF`, `EN ROUTE`, `TARGET`, `DEPLOY`. Bottom bar: `CLICK OR SPACE` and `SKIP`.
- Nine files in `art-src/comic/`: `comic_run`, `comic_takeoff`, `comic_flight`, `comic_arrival_south`, `_west`, `_centre`, `_east`, `_north`, `comic_deploy`.
- No PixelLab generations, no animation, no new sound or music, no choices, no change to the mission, fog, saves or balance.
- Replacing a picture is: save the PNG over it, run the bake. No code change.
- The placeholder script never overwrites an existing file unless that file is named on its command line.
- Work on branch `feat/mission-comic` from `origin/master`. Stage files by name (`graft/` stays untracked). No push.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Do not run `npm run art` (it rewrites `images.generated.ts` line endings); run only the comic scripts.

## Review Focus

Each is pinned by a test in Task 3.

1. A double-click on START leaves panel 1 showing; a double-click on panel 5 does not act on the mission.
2. A held Space, Enter or Esc does not race through the page or skip it.
3. M, `-` and `=` change sound without turning a panel, and the standing sound hint does not cover SKIP.
4. The next mission opens at panel 1, not where the last page stopped.
5. In a resized window, a touch tap just outside SKIP still skips.

---

### Task 1: Comic screen module

**Files:**
- Create: `src/screens/comic.ts`
- Test: `tests/comicscreen.test.ts`

**Interfaces:**
- Consumes: `REGIONS` (`core/world/planet`), `RECIPES` (`core/gen`), `Art`, `NO_ART` (`art/planetimages`), `drawFrame`, `drawButton`, `Rect`, `UI` (`ui/frame`), `drawText` (`ui/text`).
- Produces:

```ts
export type PlanetArea = 'south' | 'west' | 'centre' | 'east' | 'north';
export const PLANET_AREAS: readonly PlanetArea[];            // in that order
export const AREA_REGIONS: Record<PlanetArea, readonly number[]>;
export type ComicArtId = 'comic_run' | 'comic_takeoff' | 'comic_flight' | `comic_arrival_${PlanetArea}` | 'comic_deploy';
export const COMIC_ART_IDS: readonly ComicArtId[];           // order of the Global Constraints list
export const PANEL_COUNT = 5;
export function areaOfRegion(id: number): PlanetArea;        // unknown id: 'south'
export function areaOfMap(mapId: string): PlanetArea;        // unknown id: 'south'
export interface ComicView { heading: string; area: PlanetArea; shown: number } // shown: 1 to 5
export const COMIC: { panels: readonly Rect[]; skip: Rect };
export function comicHit(px: number, py: number, slop?: number): 'skip' | 'next';
export function drawComic(ctx: CanvasRenderingContext2D, v: ComicView, art?: Art<ComicArtId>): void;
```

- [ ] **Step 1: Create the branch**

Run: `git switch -c feat/mission-comic origin/master`
Expected: new branch; the untracked spec and plan carry over.

- [ ] **Step 2: Write the failing test** (`tests/comicscreen.test.ts`)

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_ART, type Art } from '../src/art/planetimages';
import { RECIPES } from '../src/core/gen';
import { REGIONS } from '../src/core/world/planet';
import {
  AREA_REGIONS, COMIC, PLANET_AREAS, areaOfMap, areaOfRegion, comicHit, drawComic, type ComicArtId,
} from '../src/screens/comic';

const texts = vi.hoisted(() => [] as string[]);
vi.mock('../src/ui/text', async (original) => ({
  ...(await original<typeof import('../src/ui/text')>()),
  drawText: (_ctx: unknown, s: string) => void texts.push(s),
}));
beforeEach(() => { texts.length = 0; });

function painted(shown: number, area: 'south' | 'north' = 'south') {
  const asked: ComicArtId[] = [];
  const images: unknown[][] = [];
  const art: Art<ComicArtId> = { image: (id) => { asked.push(id); return {} as CanvasImageSource; } };
  const ctx = new Proxy({}, {
    get: (_t, k) => (k === 'drawImage' ? (...args: unknown[]) => void images.push(args) : () => undefined),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  drawComic(ctx, { heading: 'RUSTWATER', area, shown }, art);
  return { asked, images, ctx };
}

describe('the planet areas', () => {
  it('puts every region in exactly one area', () => {
    const all = PLANET_AREAS.flatMap((a) => [...AREA_REGIONS[a]]).sort((a, b) => a - b);
    expect(all).toEqual(REGIONS.map((r) => r.id));
    expect([0, 11, 12, 4, 25].map(areaOfRegion)).toEqual(['south', 'west', 'centre', 'east', 'north']);
  });

  it('gives campaign and tutorial maps the area story mode first uses', () => {
    expect(Object.fromEntries(RECIPES.map((r) => [r.id, areaOfMap(r.id)]))).toEqual({
      outpost: 'south', warehouse: 'south', compound: 'south', bunker: 'east', village: 'centre',
      factory: 'east', station: 'north', mine: 'east', fortress: 'north', citadel: 'north',
    });
    expect(areaOfMap('nowhere')).toBe('south');
  });
});

describe('the comic page', () => {
  it('lays five panels and SKIP inside the menu without overlap', () => {
    expect(COMIC.panels.map((p) => [p.w, p.h])).toEqual([[152, 168], [152, 168], [152, 168], [232, 168], [232, 168]]);
    const all = [...COMIC.panels, COMIC.skip];
    for (const [i, a] of all.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= 480 && a.y + a.h <= 400, `${i}`).toBe(true);
      for (const b of all.slice(i + 1)) {
        expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
      }
    }
  });

  it('hits SKIP, with slop for touch; everything else turns the page', () => {
    const s = COMIC.skip;
    expect(comicHit(s.x + 1, s.y + 1)).toBe('skip');
    expect(comicHit(s.x - 3, s.y + 1)).toBe('next');
    expect(comicHit(s.x - 3, s.y + 1, 5)).toBe('skip');
    expect(comicHit(10, 10)).toBe('next');
  });

  it('draws only the panels reached, with their captions', () => {
    const { asked } = painted(2);
    expect(asked).toEqual(['comic_run', 'comic_takeoff']);
    expect(texts).toEqual(expect.arrayContaining(['RUSTWATER', 'BOARD', 'LIFT OFF', 'CLICK OR SPACE', 'SKIP']));
    expect(texts).not.toContain('EN ROUTE');
  });

  it('draws all five in their frames, with the arrival of the area', () => {
    const { asked, images } = painted(5, 'north');
    expect(asked).toEqual(['comic_run', 'comic_takeoff', 'comic_flight', 'comic_arrival_north', 'comic_deploy']);
    expect(images.map((a) => a.slice(1))).toEqual(COMIC.panels.map((p) => [p.x, p.y, p.w, p.h]));
  });

  it('still shows the captions when no picture has loaded', () => {
    drawComic(painted(1).ctx, { heading: 'RUSTWATER', area: 'south', shown: 5 }, NO_ART);
    expect(texts).toEqual(expect.arrayContaining(['BOARD', 'LIFT OFF', 'EN ROUTE', 'TARGET', 'DEPLOY']));
  });
});
```

- [ ] **Step 3: Run it and see it fail**

Run: `npx vitest run tests/comicscreen.test.ts`
Expected: FAIL, cannot resolve `../src/screens/comic`.

- [ ] **Step 4: Implement `src/screens/comic.ts`**

- `AREA_REGIONS`, copied from the spec: south `0,1,2,3,6,7`; west `5,10,11,15,16,20,21,26,28`; centre `8,12,17`; east `4,9,13,14,19,27,29`; north `18,22,23,24,25`.
- `areaOfMap`: type = index of `mapId` in `RECIPES`; region = first of `REGIONS` with that `type` and `kind` `'enemy'` or `'start'`. Derived, so no second table.
- Panel rects: `(6,22)`, `(164,22)`, `(322,22)`, `(6,196)`, `(242,196)`; skip `{ x: 410, y: 374, w: 64, h: 18 }`.
- Drawing: fill the menu `UI.black`; heading in `UI.accent`, centred at `(240, 8)`. Every panel gets `drawFrame(x - 2, y - 2, w + 4, h + 4, 'inset')`. A reached panel then gets its picture at its rect, or a `#141213` fill, then a `rgba(8,9,16,0.8)` strip 13 px high along its bottom with the caption centred. `CLICK OR SPACE` in `UI.hint` at `(12, 380)`; `drawButton(ctx, COMIC.skip, 'SKIP')`.

- [ ] **Step 5: Run the test and the type check**

Run: `npx vitest run tests/comicscreen.test.ts; npm run typecheck`
Expected: both PASS.

- [ ] **Step 6: Commit**

```bash
git add src/screens/comic.ts tests/comicscreen.test.ts docs/superpowers/specs/2026-11-30-laser-tribute-mission-comic-design.md docs/superpowers/plans/2026-11-30-laser-tribute-mission-comic.md
git commit -m "feat: add the mission comic page"
```

---

### Task 2: Placeholder pictures and bake

**Files:**
- Create: `scripts/draw-comic-placeholders.mjs`, `scripts/draw-comic-placeholders.d.mts`, `scripts/build-comic-art.mjs`, `scripts/build-comic-art.d.mts`, `src/art/comic.generated.ts` (generated), `art-src/comic/*.png` (generated), `art-src/comic/README.md`
- Modify: `scripts/art-lib.mjs`, `scripts/mix-faces.mjs`, `package.json` (`art` script gains `node scripts/build-comic-art.mjs`)
- Test: `tests/comicbake.test.ts`

**Interfaces:**
- Consumes: `COMIC_ART_IDS`, `ComicArtId` (Task 1); `decodePng` (`scripts/figures-lib.mjs`); `buildManifest`, `renderManifestModule`.
- Produces:

```ts
// scripts/art-lib.mjs (moved from mix-faces.mjs, which now imports it; note decodePng returns width/height, this takes w/h)
export function encodePng(image: { w: number; h: number; rgba: Uint8Array }): Buffer;
// scripts/build-comic-art.mjs
export const COMIC_ART_NAMES: readonly string[];
export function buildComicManifest(dir: string, io?: CampArtIo): Record<string, string>;
export function renderComicModule(manifest: Record<string, string>): string; // exports COMIC_ART_DATA
// scripts/draw-comic-placeholders.mjs
export interface PlaceholderIo { exists(path: string): boolean; mkdir(dir: string): void; write(path: string, bytes: Uint8Array): void }
export function drawPlaceholder(name: string): Uint8Array;   // PNG bytes; throws `unknown comic picture: <name>`
export function writePlaceholders(dir: string, forced: readonly string[], io?: PlaceholderIo): string[]; // names written
```

- [ ] **Step 1: Write the failing test** (`tests/comicbake.test.ts`)

```ts
import { describe, expect, it } from 'vitest';
import { COMIC_ART_NAMES, buildComicManifest, renderComicModule } from '../scripts/build-comic-art.mjs';
import { drawPlaceholder, writePlaceholders } from '../scripts/draw-comic-placeholders.mjs';
import { COMIC_ART_DATA } from '../src/art/comic.generated';
import { COMIC_ART_IDS } from '../src/screens/comic';

const files = import.meta.glob('../art-src/comic/*.png', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;
const size = (id: string) => (/arrival|deploy/.test(id) ? [232, 168] : [152, 168]);
const dims = (bytes: Uint8Array) => {
  const v = new DataView(bytes.buffer, bytes.byteOffset);
  return [v.getUint32(16), v.getUint32(20)];
};

function memory() {
  const data = new Map<string, Uint8Array>();
  const io = {
    exists: (p: string) => data.has(p),
    mkdir: () => undefined,
    write: (p: string, b: Uint8Array) => void data.set(p, b),
  };
  return { data, io };
}

describe('the comic art', () => {
  it('knows the same ids as the game', () => {
    expect([...COMIC_ART_NAMES]).toEqual([...COMIC_ART_IDS]);
  });

  it('is what is committed: the baked data equals the png files', () => {
    const fromFiles = Object.fromEntries(Object.entries(files).map(([p, uri]) => [p.split('/').pop()!.replace('.png', ''), uri]));
    expect(COMIC_ART_DATA).toEqual(fromFiles);
    expect(renderComicModule(buildComicManifest('art-src/comic'))).toContain('export const COMIC_ART_DATA');
  });

  it('has every picture at its panel size and under 60 KB as it ships', () => {
    for (const id of COMIC_ART_IDS) {
      const uri = files[`../art-src/comic/${id}.png`];
      const raw = atob(uri.slice(uri.indexOf(',') + 1));
      expect(dims(Uint8Array.from(raw, (c) => c.charCodeAt(0))), id).toEqual(size(id));
      expect(uri.length, id).toBeLessThan(60_000);
    }
  });
});

describe('the placeholder script', () => {
  it('draws each picture at its size, the same every time', () => {
    for (const id of COMIC_ART_IDS) {
      expect(dims(drawPlaceholder(id)), id).toEqual(size(id));
      expect(drawPlaceholder(id), id).toEqual(drawPlaceholder(id));
    }
  });

  it('writes what is missing and keeps a replaced picture unless it is named', () => {
    const { data, io } = memory();
    expect(writePlaceholders('d', [], io)).toEqual([...COMIC_ART_IDS]);
    const run = [...data.keys()].find((p) => p.endsWith('comic_run.png'))!;
    const pixellab = new Uint8Array([1, 2, 3]);
    data.set(run, pixellab);
    expect(writePlaceholders('d', [], io)).toEqual([]);
    expect(data.get(run)).toBe(pixellab);
    expect(writePlaceholders('d', ['comic_run'], io)).toEqual(['comic_run']);
    expect(data.get(run)).not.toBe(pixellab);
  });

  it('refuses an unknown name and writes nothing', () => {
    const { data, io } = memory();
    expect(() => writePlaceholders('d', ['comic_rum'], io)).toThrow('unknown comic picture: comic_rum');
    expect(data.size).toBe(0);
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run tests/comicbake.test.ts`
Expected: FAIL, cannot resolve the new scripts.

- [ ] **Step 3: Move `encodePng` into `scripts/art-lib.mjs`**, import it in `mix-faces.mjs`.

- [ ] **Step 4: Write `scripts/build-comic-art.mjs` and its `.d.mts`**, following `build-title-art.mjs` and `build-title-art.d.mts` (label `comic art`, `art-src/comic`, type `ComicArtId` from `../screens/comic`, output `src/art/comic.generated.ts`). Add it to the `art` script.

- [ ] **Step 5: Write `scripts/draw-comic-placeholders.mjs` and its `.d.mts`**

- Draw opaque chunky pixel art on a half-size grid (76 x 84 or 116 x 84) and scale it up by 2.
- Run: squad running to a waiting chopper (the views in `art-src/pixellab/squad/` may be pasted in). Takeoff: chopper just off the ground in dust. Flight: chopper over distant terrain. Deploy: chopper low, squad on the ground.
- Arrivals: a 116 x 84 crop of `art-src/planet/backdrop.png` centred on south `(80,310)`, west `(60,170)`, centre `(165,170)`, east `(270,260)`, north `(230,50)`, with a small red target mark in the middle.
- CLI: arguments are names to overwrite; print the names written.

- [ ] **Step 6: Write `art-src/comic/README.md`**: the file and size table from the spec; placeholders are script-drawn; to replace one, save the PNG over it and run `node scripts/build-comic-art.mjs`; for PixelLab arrivals, take each area's wording from `art-src/planet/README.md`.

- [ ] **Step 7: Generate and bake**

Run: `node scripts/draw-comic-placeholders.mjs`
Expected: nine names.
Run: `node scripts/build-comic-art.mjs`
Expected: `wrote src/art/comic.generated.ts: 9 images`

- [ ] **Step 8: Run tests and type check**, then look at all nine PNGs and fix any that do not read as their caption.

Run: `npx vitest run tests/comicbake.test.ts; npm run typecheck`
Expected: both PASS.

- [ ] **Step 9: Commit**

```bash
git add scripts/art-lib.mjs scripts/mix-faces.mjs scripts/build-comic-art.mjs scripts/build-comic-art.d.mts scripts/draw-comic-placeholders.mjs scripts/draw-comic-placeholders.d.mts art-src/comic src/art/comic.generated.ts tests/comicbake.test.ts package.json
git commit -m "art: add placeholder pictures for the mission comic"
```

---

### Task 3: Show the comic before missions

**Files:**
- Modify: `src/app.ts` (`Screen`, `AppOptions`, constructor, `startMission`, `startStoryMission`, `click`, `key`, `draw`, `drawScreen`), `src/audio/moodfor.ts`, `src/main.ts`
- Test: `tests/comicapp.test.ts`, `tests/moodfor.test.ts`

**Interfaces:**
- Consumes: everything Task 1 produces; `COMIC_ART_DATA` (Task 2).
- Produces: `Screen` includes `'comic'`; `AppOptions.comic?: boolean` (default `false`); `AppOptions.comicArt?: Art<ComicArtId>` (same rule as `titleArt`); `App` field `comicView: ComicView | null`.

- [ ] **Step 1: Write the failing tests** (`tests/comicapp.test.ts`)

```ts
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
```

In `tests/moodfor.test.ts`, next to the scene case:

```ts
it('leaves the music as it is on the comic page', () => {
  expect(moodFor('comic', { active: true, fight: true }, 'mystery', 'base')).toBe('base');
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/comicapp.test.ts tests/moodfor.test.ts`
Expected: FAIL (screen is `mission` where `comic` is expected; mood is `mystery`).

- [ ] **Step 3: Wire `src/app.ts`**

- `startMission()` keeps the load-out check, then calls `openComic()` if the comic is on, else `launchMission()`; `launchMission()` is the rest of today's body (story branch and campaign).
- `openComic()`: `comicView = { heading, area, shown: 1 }`, `screen = 'comic'`, `lock()`, click sound. Story: `REGIONS[spec.region].name.toUpperCase()` and `areaOfRegion(spec.region)`. Otherwise: today's `playedName` string and `areaOfMap(this.mission().id)`. Share each heading with `playedName` so it is written once.
- `comicForward()`: below `PANEL_COUNT` raise `shown`, else `launchMission()`. No lock between panels.
- `click`: `comicHit` with 5 px slop for touch. `key`: the same shape as the `'scene'` case.
- `draw`: `'comic'` joins the menu screens; pass `persistent` as `false` to `drawSoundHint` on it. `drawScreen`: `drawComic` in menu space.
- `src/audio/moodfor.ts`: `case 'comic':` beside `case 'scene':`; add "and the comic" to the doc comment.
- `src/main.ts`: `new App({ comic: true })`.

- [ ] **Step 4: Run the whole suite and build**

Run: `npm test`
Expected: all PASS.
Run: `npm run build`
Expected: success.

- [ ] **Step 5: Commit**

```bash
git add src/app.ts src/audio/moodfor.ts src/main.ts tests/comicapp.test.ts tests/moodfor.test.ts
git commit -m "feat: show the mission comic before every mission"
```

---

### Task 4: See it, check it, record it

**Files:**
- Vault: `Dev Logs/2026-11-30 - Laser Tribute Mission Comic.md`, `Logs/<today>.md`, `Games/Laser Tribute.md` (read `_CLAUDE.md` and `index.md` first)

- [ ] **Step 1: Play it** on the `laser-tribute-dev` preview. Back up the `laser-tribute-*` localStorage keys first and restore them after. See: panel 1 after START, all five panels, SKIP, the mission afterwards, one story region outside the south area, and a phone-sized window. Screenshot the full page. Expected: no console errors.
- [ ] **Step 2: Run `trail check`.** If a generated file pushes the diff past its cap, stash that file and check the rest. Fix or explain any conflict.
- [ ] **Step 3: Review** the branch with the Code Reviewer agent; fix real findings, rerun `npm test` and `npm run build`, commit.
- [ ] **Step 4: Record** in the vault: what was built, what was not checked, that the PNGs are placeholders (nine PixelLab generations to replace them).
