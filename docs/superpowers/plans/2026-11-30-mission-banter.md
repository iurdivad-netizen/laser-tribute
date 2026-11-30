# Mission Banter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After a story mission, soldiers trade a short exchange about what happened.

**Architecture:** A pure tally counts shots and damage from game events. A pure picker in `src/core/world` turns the finished mission into triggers, picks hand-written exchanges and returns scene lines. The app plays them on the existing scene screen between the result card and the story scenes.

**Tech Stack:** TypeScript, Vite, Vitest. No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-30-laser-tribute-mission-banter-design.md`

## Global Constraints

- Story mode only. Tutorial and Campaign do not change.
- No change to balance, enemy AI, mission generation, art or sound. No runtime text generation.
- `src/core` stays pure and the world stays plain JSON. `resolve` keeps its signature.
- Every line fits 2 rows of 340 px with a 12-character name in each slot, and passes `unsupportedChars`.
- No joke about a soldier who has just died. No line claims something that did not happen.
- Story save becomes version 5. Older saves load with `heard: []`, `streak: 0`.
- The headless story bot (`src/sim/story.ts`) needs no change.

## Review Focus

- A grenade hurts its own thrower, or the thrower dies afterwards: self damage is not friendly fire, and a dead soldier never speaks (Tasks 1, 3).
- A name such as `Baptiste 2` in a line: it still fits the box (Task 3).
- A squad of loans only wins, or nobody stayed home after a defeat: no banter, no empty scene (Task 3).
- The click that closes the result card arrives twice: the first banter line is not skipped (Task 4).
- The story ends with this mission: no banter, the ending scene plays (Task 4).

---

### Task 1: Mission tally

**Files:**
- Create: `src/core/tally.ts`
- Modify: `src/controller.ts` (field on `Controller`, one line in `run`)
- Test: `tests/tally.test.ts`

**Interfaces:**
- Produces: `interface UnitTally { shots: number; hits: number; damageTaken: number; hurt: string[] }`, `type Tally = Record<string, UnitTally>` (keys are unit ids), `addToTally(tally: Tally, events: readonly GameEvent[], units: readonly Unit[]): Tally`, `Controller.tally: Tally`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { addToTally } from '../src/core/tally';
import type { GameEvent, Unit } from '../src/core/types';

const units = [
  { id: 'p1', side: 'player' }, { id: 'p2', side: 'player' }, { id: 'e1', side: 'enemy' },
] as Unit[];
const at = { x: 0, y: 0 };
const shot = (unitId: string, targetId: string, hit: boolean, damage: number): GameEvent =>
  ({ type: 'shot', unitId, targetId, mode: 'snap', hit, crit: false, damage, from: at, impact: at });
const grenade: GameEvent = {
  type: 'grenade', unitId: 'p1', kind: 'frag', at, doorsDestroyed: [], hazards: [], stunned: [],
  hits: [{ unitId: 'p1', damage: 5 }, { unitId: 'p2', damage: 7 }, { unitId: 'e1', damage: 9 }],
};

describe('addToTally', () => {
  it('counts every bullet, and damage taken from shots, stabs, grenades and fire', () => {
    const t = addToTally({}, [
      shot('p1', 'e1', true, 10), shot('p1', 'e1', false, 0), shot('e1', 'p2', true, 4),
      { type: 'stab', unitId: 'e1', targetId: 'p2', hit: true, damage: 3, from: at, at },
      { type: 'burned', unitId: 'p2', damage: 2, at },
    ], units);
    expect(t.p1).toMatchObject({ shots: 2, hits: 1 });
    expect(t.p2.damageTaken).toBe(9);
    expect(t.e1).toMatchObject({ shots: 1, hits: 1, damageTaken: 10 });
  });

  it('records squadmates hurt by a grenade once, never the thrower or the enemy, and leaves its input alone', () => {
    const first = addToTally({}, [grenade], units);
    const second = addToTally(first, [grenade], units);
    expect(second.p1.hurt).toEqual(['p2']);
    expect(second.p1.damageTaken).toBe(10);
    expect(first.p1.damageTaken).toBe(5);
  });
});
```

Use the real throwable id of the frag grenade if it differs from `'frag'` (see `THROWABLES` in `src/core/config.ts`).

- [ ] **Step 2: Run** `npx vitest run tests/tally.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `addToTally` in `src/core/tally.ts`.** In `Controller`, add `tally: Tally = {};` and in `run`, after `this.state = r.state`, add `this.tally = addToTally(this.tally, r.events, r.state.units);`.
- [ ] **Step 4: Add to `tests/tally.test.ts`** a case that builds a `Controller` as `tests/controller.test.ts` does, fires one `SnapShot` through `run`, and asserts `controller.tally.p1.shots === 1`.
- [ ] **Step 5: Run** `npx vitest run tests/tally.test.ts tests/controller.test.ts` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: count shots and damage during a mission`

### Task 2: Streak, heard list, save version 5

**Files:**
- Create: `src/core/world/bantertext.ts` (the exchange table, below)
- Modify: `src/core/world/world.ts` (`World`, `newWorld`, `clone`, `resolve`), `src/storysave.ts`
- Test: `tests/storysavev5.test.ts`; update `tests/storysave.test.ts` (the rejected version becomes `6`)

**Interfaces:**
- Produces: `World.heard: string[]`, `World.streak: number`, `STORY_SAVE_VERSION = 5`.
- Produces in `bantertext.ts`:

```ts
export type BanterTrigger = 'defeat' | 'fallen' | 'recovered' | 'friendly-fire' | 'close-call' | 'whiff' | 'hog'
  | 'untouched' | 'sharp' | 'long' | 'losing' | 'winning' | 'any';
export type Original = (typeof ORIGINALS)[number];
export interface Exchange {
  id: string; trigger: BanterTrigger;
  /** An original this exchange needs as subject (or first speaker), and as the reply. */
  s?: Original; o?: Original;
  lines: ['S' | 'O', string][];
}
export const EXCHANGES: readonly Exchange[];
```

- [ ] **Step 1: Write `EXCHANGES`** from the "Exchange text" table at the end of this plan, copied exactly.
- [ ] **Step 2: Write the failing test** `tests/storysavev5.test.ts`:

```ts
const load = (version: number, patch: object = {}) =>
  parseStory(JSON.stringify({ version, world: { ...newWorld(7, 'standard'), ...patch }, loadout: defaultLoadout() }));

it('starts empty and round-trips', () => {
  expect(newWorld(1, 'calm')).toMatchObject({ heard: [], streak: 0 });
  expect(load(5, { heard: ['any-1', 'whiff-1'], streak: -2 })!.world).toMatchObject({ heard: ['any-1', 'whiff-1'], streak: -2 });
});
it('loads version 4 with defaults', () => {
  const { heard: _h, streak: _s, ...old } = newWorld(7, 'standard');
  const text = JSON.stringify({ version: 4, world: old, loadout: defaultLoadout() });
  expect(parseStory(text)!.world).toMatchObject({ heard: [], streak: 0 });
});
it('drops unknown and repeated ids', () => {
  expect(load(5, { heard: ['gone-9', 'any-1', 'any-1'] })!.world.heard).toEqual(['any-1']);
});
it.each([[{ heard: 'any-1' }], [{ heard: [1] }], [{ heard: undefined }], [{ streak: 1.5 }], [{ streak: '1' }]])(
  'rejects %j', (patch) => expect(load(5, patch)).toBeNull(),
);
it.each([[0, true, 1], [2, true, 3], [-3, true, 1], [0, false, -1], [-2, false, -3], [4, false, -1]])(
  'streak %i after a win=%s becomes %i', (before, won, after) => { /* resolve a finished state, as in tests/worldresolve.test.ts */ },
);
```

Fill the last body with the helper `tests/worldresolve.test.ts` uses to build a finished fight; assert `resolve(...).streak === after` and that the input world's `streak` is unchanged.

- [ ] **Step 3: Run** `npx vitest run tests/storysavev5.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement.** `newWorld` defaults; `clone` copies `heard`; `resolve` sets `next.streak = won ? Math.max(w.streak, 0) + 1 : Math.min(w.streak, 0) - 1`. `parseStory`: for `version >= 5` require `heard` to be an array of strings and `streak` an integer in -99999..99999, else null; keep only ids found in `EXCHANGES`, deduplicated.
- [ ] **Step 5: Run** `npm test` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: save the win streak and heard banter`

### Task 3: Picking the banter

**Files:**
- Create: `src/core/world/banter.ts`
- Modify: `src/core/world/story.ts` (`SceneLine` gains `as?: string`, the exact speaker)
- Test: `tests/banter.test.ts`

**Interfaces:**
- Consumes: `Tally` (Task 1), `EXCHANGES`, `BanterTrigger`, `World.heard`, `World.streak` (Task 2), `deployed`, `ORIGINALS`, `missionSeed`.
- Produces:

```ts
export const BANTER_ID = 'banter';
export interface TalkSoldier {
  id: string; name: string; loan: boolean; fate: 'ok' | 'recovered' | 'fallen';
  hp: number; maxHp: number; kills: number; shots: number; hits: number; damageTaken: number; hurt: string[];
}
export interface MissionTalk { won: boolean; turns: number; streak: number; squad: TalkSoldier[]; barracks: string[] }
export function talkOf(before: World, after: World, finished: GameState, tally: Tally): MissionTalk;
export interface Held { trigger: BanterTrigger; subject?: string; other?: string }   // names
export function heldTriggers(t: MissionTalk): Held[];
export function pickBanter(t: MissionTalk, heard: readonly string[], seed: number, table?: readonly Exchange[]):
  { ids: string[]; lines: SceneLine[] } | null;
export function markHeard(w: World, ids: readonly string[]): World;
```

**Rules**

- `talkOf`: names and loans come from `deployed(before)` by player index (the last `mercs` are loans). `fate`: alive is `ok`; dead but still in `after.soldiers` is `recovered`; else `fallen`. `streak` is `after.streak`. `barracks` is `after.soldiers` names not deployed. A soldier with no tally entry counts as zeros.
- Speakers: after a win, squad soldiers that are not loans and not `fallen`; after a defeat, `barracks`.
- `heldTriggers`, in order:
  1. Defeat: `defeat`, then `losing` if `streak <= -2`. Nothing else.
  2. Win with a non-loan original `fallen`: `[]`.
  3. Win with a hired soldier `fallen`: only `fallen`.
  4. Otherwise, each that holds: `recovered` (non-loan), `friendly-fire` (subject: first non-loan with an `ok` squadmate in `hurt`; other: that squadmate unless a loan), `close-call` (`ok` and `hp / maxHp <= 0.25`; lowest share), `whiff` (`shots >= 4`, `hits / shots <= 0.25`; most shots), `hog` (`kills >= 3` and `kills * 2 >` squad total, loans counted), `untouched` (every squad soldier `damageTaken === 0`), `sharp` (`shots >= 4`, rate `>= 0.75`; highest rate), `long` (`turns >= 20`), `winning` (`streak >= 3`), `any`. Subjects are never loans; ties go to squad order.
- Casting an exchange: `S` is the held subject, or any speaker when the trigger has none. `O` is the held `other` for `friendly-fire` (none for a loan victim), else another speaker. It fits only if every role used is filled, `s` equals S when set, and `o` equals O when set.
- First exchange: the first held trigger with a fitting unheard one; pick by `missionSeed(seed, n) % list.length`, where `n` is 0 for the first exchange and 1 for the second. If none anywhere, the fitting one with the lowest index in `heard`.
- Second exchange: after `defeat`, from `losing` only (and `losing` is never first). After `recovered`, `friendly-fire` or `close-call`, the same rule over the held triggers that follow. Otherwise none. If `defeat` fits nothing, return null.
- Slots: `{S}` `{O}` `{F}` (first fallen hire) `{shots}` `{hits}` `{kills}` `{hp}` (all the subject's) `{turns}`.
- Each line becomes `{ by: [name], as: name, text }`.
- `markHeard`: `[...heard without ids, ...ids]`, in a new world.

- [ ] **Step 1: Write the failing tests.** In `tests/banter.test.ts` build `MissionTalk` with a helper `talk(patch)`: won, 5 turns, streak 1, squad Alvarez, Brandt, Chen, Dubois all `ok`, 50/50 HP, 0 counts except `damageTaken: 1` on Alvarez (so `untouched` is off), `barracks: []`. Tests and assertions:
  - `holds only any for a quiet mission`: triggers equal `['any']`.
  - `fires each trigger at its threshold and not one step short` (`it.each`): close-call hp 12 yes, 13 no; whiff 4/1 yes, 3/0 and 4/2 no; hog kills 3 of 5 yes, 3 of 6 no; sharp 4/3 yes, 4/2 no; long 20 yes, 19 no; winning 3 yes, 2 no; untouched when all `damageTaken` 0.
  - `orders several triggers as the spec does`.
  - `ignores a loan as subject but counts its kills`.
  - `names the thrower and the one hit`; a recovered victim does not count.
  - `defeat lets only the barracks speak, with losing second`: ids start `defeat-`, then `losing-`; every `as` is in `barracks`.
  - `returns null with nobody to speak`: all loans on a win; empty barracks on a defeat.
  - `a lone speaker gets a one-speaker exchange` for `defeat`, `fallen`, `any`.
  - `stays silent when an original dies in a win`, and `plays only fallen when a hire dies`, with no line spoken by the dead.
  - `adds a second exchange after a big one only`.
  - `prefers unheard, then the oldest heard`.
  - `is deterministic`: same inputs, equal result.
  - `talkOf` on a `createMission` state from `newWorld`, with one unit killed and kept as wounded in `after`: fates, loan flags and barracks as above.
  - `every exchange` (loop): unique id; id starts with its trigger; `{F}` only in `fallen`; `{shots}` `{hits}` `{kills}` `{hp}` only in the triggers `recovered`, `close-call`, `whiff`, `hog` and `sharp`; after filling slots with `Baptiste 2` and `99`, `unsupportedChars` is empty and `wrapText(text, 340).length <= 2`; `defeat`, `fallen`, `any` each have a one-speaker exchange with no `s`; every trigger has at least 3.
- [ ] **Step 2: Run** `npx vitest run tests/banter.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `banter.ts` to the rules above.
- [ ] **Step 4: Run** `npx vitest run tests/banter.test.ts` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: pick soldier banter from what happened in a mission`

### Task 4: Playing it in the app

**Files:**
- Modify: `src/app.ts` (`finishStoryMission`, `continueFromResult`, `finishScene`, `sceneView`, `toTitle`)
- Modify test: `tests/sceneapp.test.ts`
- Modify: `README.md` (one line under the story mode description)

**Interfaces:**
- Consumes: `pickBanter`, `talkOf`, `markHeard`, `BANTER_ID`, `Controller.tally`.

**Behaviour**

- `finishStoryMission`: `pendingBanter` is `pickBanter(talkOf(w, next, c.state, c.tally), next.heard, missionSeed(next.seed, next.day))` when `next.status === 'active'`, else null.
- `continueFromResult`: with `sceneOn` and a pending banter, mark it heard, save, and play it as `{ id: BANTER_ID, when: () => true, lines }` with `sceneThen = 'planet'` and `scenesThisStop = 0`. The existing `lock()` stays.
- `finishScene` for `BANTER_ID`: never call `see`; `lock()`, then `nextSceneOrLeave()`.
- `sceneView`: the speaker is `line.as ?? speakerFor(w, line)`.
- `toTitle` clears `pendingBanter`.

- [ ] **Step 1: Write the failing tests** in `tests/sceneapp.test.ts`. Change `shows first-blood after the first won fight` to expect `drain()` equal `['banter', 'first-blood']`. Add:
  - `plays banter once, outside the scene limit, and never as seen`: after the result, `playing()!.scene.id === 'banter'`, `app.story.heard.length > 0`, `app.story.seen` lacks `'banter'`, and a reload (`setup(storage)`, CONTINUE STORY) parses the save and does not show it.
  - `Escape ends all banter and goes on to the story scenes`.
  - `a second click right after the result does not skip the first line`: `click(RESULT_CONTINUE)` then `app.click(NEXT)` with no time passing leaves `index === 0`.
  - `no banter when the story is over`: attack the last region needed to win; the first scene is `'victory'`.
  - `no banter with scenes off`: screen is `planet`, `heard` empty.
  - `a hired speaker shows their own name`: with a hire in the squad and the originals removed, `sceneView().speaker` is the hire's name.
- [ ] **Step 2: Run** `npx vitest run tests/sceneapp.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the behaviour above.
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS. Fix any other app test that now meets banter by draining it.
- [ ] **Step 5: Check in the browser:** `npm run dev`, new story, win and lose one fight, read the banter, press SKIP.
- [ ] **Step 6: Commit** `feat: let soldiers talk after a story mission`

---

## Exchange text

**Please review these lines.** `S:` is the subject (or first speaker), `O:` the other. A name in the second column means only that soldier can take the role.

| id | needs | lines |
|---|---|---|
| defeat-1 | | S: Nobody is coming back from that one. Who planned it? |
| defeat-2 | | S: The radio went quiet, Commander. / O: Say something. You sent them. |
| defeat-3 | S Brandt | S: Walk me through it, Commander. Slowly. / O: I want to hear this too. |
| fallen-1 | | S: {F} is not coming back. Leave the bunk as it is. |
| fallen-2 | | S: We won. {F} did not. / O: Then we remember what it cost. |
| fallen-3 | | S: Somebody should write to {F}'s people. / O: I will. Go sit down. |
| recovered-1 | | S: I woke up on a stretcher. Did we win? / O: We did. You slept through the good part. |
| recovered-2 | | O: Welcome back, {S}. / S: Back? I barely remember leaving. |
| recovered-3 | | S: Next time somebody else gets carried home. / O: I am not volunteering. |
| friendly-fire-1 | | O: {S}. That grenade. Whose side are you on? / S: You were standing in the plan. |
| friendly-fire-2 | | S: In my defence, it was a very good throw. / O: It hit me. |
| friendly-fire-3 | | O: I am still picking your grenade out of my vest. / S: Keep it. A gift. |
| friendly-fire-4 | | S: About that grenade. We will not be discussing it. |
| close-call-1 | | S: {hp} HP left. {hp}! / O: Then you had {hp} to spare. |
| close-call-2 | | S: My whole life flashed by. Mostly this war. / O: Short film. |
| close-call-3 | | S: Commander, was nearly dying part of the plan? / O: Everything is part of the plan. Afterwards. |
| close-call-4 | S Dubois, O Chen | S: I thought that was it. Was that it? / O: Not yet. Hold still. |
| whiff-1 | | S: Shots fired: {shots}. On target: {hits}. / O: The rest were warnings, I assume. |
| whiff-2 | | O: {S}, the enemy sends thanks for your aim. / S: The sights are off. Obviously. |
| whiff-3 | | S: I was keeping their heads down. / O: Hits: {hits}. Shots: {shots}. Very gently down. |
| whiff-4 | S Chen, O Brandt | O: Were you aiming, Chen? / S: I am a medic. I try not to hurt people. |
| hog-1 | | S: {kills} for me. Who is counting? / O: You. Loudly. |
| hog-2 | | O: Leave some for the rest of us, {S}. / S: Then be quicker. |
| hog-3 | | S: I should be paid per head. / O: Take it up with the Commander. |
| hog-4 | S Brandt | O: {kills} down, Brandt. / S: It is called efficiency. Try it. |
| untouched-1 | | S: Nobody got hurt. Who is in the Commander's chair? / O: Quiet. They might try something bold. |
| untouched-2 | | S: Not a scratch. I am suspicious. / O: Enjoy it. The Commander will fix that. |
| untouched-3 | | S: Clean job, Commander. Do it again so I believe it. |
| sharp-1 | | O: {hits} hits from {shots} shots, {S}. Show-off. / S: Ammunition costs money. |
| sharp-2 | | S: Did anyone see that shooting? / O: Not yet, but I feel we are about to hear about it. |
| sharp-3 | | O: Who taught you to shoot like that? / S: Someone who missed a lot. |
| sharp-4 | S Alvarez | O: Nice shooting, Alvarez. / S: It was adequate. |
| long-1 | | S: {turns} turns, Commander. I aged. / O: You were old when we started. |
| long-2 | | S: Why did we take the scenic route? / O: The Commander likes to look at every wall. |
| long-3 | | S: {turns} turns. Next time, pack lunch. |
| losing-1 | | S: That is more than one in a row, Commander. / O: Say the number. Or I will. |
| losing-2 | | S: I am asking seriously. Do you have a plan? / O: Ask it louder. |
| losing-3 | | S: At some point it stops being bad luck. |
| winning-1 | | S: I hate to say it. The Commander knows the job. / O: Never say that where they can hear. |
| winning-2 | | S: Another one. Are we good at this now? / O: The Commander is getting less bad at it. |
| winning-3 | | S: I had money on us losing by now. / O: Then pay up. |
| any-1 | | S: Somebody make coffee. I will pretend it is good. |
| any-2 | | S: Same time tomorrow? / O: If the Commander says so. Sadly. |
| any-3 | | S: What did we learn today? / O: The chopper seats are still terrible. |
