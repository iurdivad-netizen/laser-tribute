# Story Armory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give story mode an owned armory: buy, sell, study and build gear, with its own prices, mission pay, wages and an allied discount.

**Architecture:** A new pure module `src/core/world/armory.ts` holds every story gear rule and reuses the existing `stash` record as the armory. Story prices travel in an optional `market` field of `GearRules`, so the equipment screen, market and bot read one price source. `nextStash`, `capStash` and `cheapLoadout` stay unchanged for Campaign and Tutorial.

**Tech Stack:** TypeScript, vite, vitest, canvas menus (480x400 menu space). No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-30-laser-tribute-story-armory-design.md`

## Global Constraints

- Price multipliers on the base price in `config.ts` (clip base 5): market researched durable 2, consumable 1; not researched durable 3, consumable 1.5; workshop 1.2; sale 0.4. Round with `Math.round`, minimum 1 (pistol price is 0).
- Durable: weapons, armour, scope. Consumable: grenades, clips, medkit, scanner.
- Pistol: always free, never stored, never sold by hand; looted pistols are sold automatically.
- A new story starts with 2 rifles.
- Weapon slots 8, plus 4 per Armory node. Armory I: 60 credits, 4 days. Armory II: 100 credits, 5 days.
- Caps: medkit, armour, scanner, scope 4 each; clips 8; grenades uncapped, except the save limit of 99 per key.
- Mission pay on a win: `20 + 5 * map type` (20 to 65).
- Build days: rifle, shotgun, armour, scope 2; SMG 3; sniper 4. Labs do not shorten builds.
- Studying: shotgun, SMG, sniper only; the node then costs half credits and half days and needs no prerequisite.
- Wages: 2 per day per barracks soldier beyond four; credits never below 0.
- Allied discount: 3% per allied region on market prices, at most 15%.
- Tutorial and Campaign behaviour, their saves, enemy-turn fingerprints and the balance runner do not change. Tests for them pass without edits.
- Panel text is upper case, like the existing panels.
- Work on branch `feat/story-armory`, created from the current `feat/mission-comic` HEAD. Stage files by name: `graft/` is untracked and stays out. No push.
- Every task ends with `npm test` and `npm run typecheck` passing. Update an old story test only where the spec changes that behaviour.

## Review Focus

1. An armory count above 99 makes the save validator reject the whole story. Buying stops at 99 and gains above it are sold. (Tasks 3, 5)
2. A studied SMG researched without the shotgun must still load after a reload. (Task 7)
3. Two soldiers swapping weapons mid-mission must never duplicate or lose a deployed weapon. (Task 3)
4. A version 3 save with pistols in its stash must load, keep its seen scenes, and turn the pistols into credits. (Task 2)
5. A full armory or a double click must not lose money: BUY is disabled when full, and one press buys one item. (Task 5)

---

# Phase 1: ownership, prices, selling, space, mission pay, save version

### Task 1: Story prices and the free fallback kit

**Files:**
- Modify: `src/core/gear.ts`, `src/core/loadout.ts`, `src/core/world/base.ts`, `src/core/world/barracks.ts` (`kitBudget`)
- Test: `tests/armoryprices.test.ts` (new); update `tests/storyapp.test.ts:113`, `tests/basetables.test.ts:80-82`, `tests/worldbase.test.ts` (kit cost and budget floor), `tests/barracks.test.ts:154`

**Interfaces:**
- Produces:
  - `gear.ts`: `interface Market { durable: readonly [researched: number, not: number]; consumable: readonly [number, number]; discount: number }`; `GearRules.market?: Market`
  - `loadout.ts`: `clipPrice(rules?: GearRules): number`
  - `base.ts`: `BASE_RULES.prices = { durable: [2, 3], consumable: [1, 1.5], build: 1.2, sale: 0.4 }` (replaces `premium`); `storyGearRules(done: readonly string[], discount = 0): GearRules` returning `premium: 1.5` (only a "locked gear can be carried" flag when `market` is set) and `market`

- [ ] **Step 1: Write the failing test** (`tests/armoryprices.test.ts`)

```ts
const fresh = storyGearRules([]);
const all = storyGearRules(['shotgun', 'smg', 'sniper', 'armour', 'scope']);
it('prices the market by durability and research', () => {
  expect(weaponPrice('sniper', all)).toBe(80);
  expect(weaponPrice('sniper', fresh)).toBe(120);
  expect(weaponPrice('rifle', fresh)).toBe(50);
  expect(throwablePrice({ throwable: 'frag' }, fresh)).toBe(8);
  expect(throwablePrice({ throwable: 'smoke' }, fresh)).toBe(15);
  expect(gadgetPrice('medkit', fresh)).toBe(12);
  expect(gadgetPrice('armour', fresh)).toBe(60);
  expect(attachmentPrice('scope', all)).toBe(36);
  expect(clipPrice(fresh)).toBe(5);
});
it('makes the pistol free', () => expect(weaponPrice('pistol', fresh)).toBe(0));
it('applies a discount', () => expect(weaponPrice('sniper', storyGearRules(['sniper'], 0.15))).toBe(68));
it('leaves campaign prices alone', () => {
  expect(weaponPrice('pistol')).toBe(10);
  expect(clipPrice()).toBe(5);
});
it('falls back to four free pistols at no credits', () => {
  const kit = fitLoadout(defaultLoadout(), 0, emptyStash(), fresh);
  expect(kit).toEqual(Array(4).fill({ weapon: 'pistol', grenades: 0, clips: 1 }));
  expect(validateLoadout(kit, 0, emptyStash(), fresh)).toBeNull();
});
it('gives a broke story a budget of 0, never negative', () => {
  expect(kitBudget({ ...newWorld(1, 'calm'), credits: 0, soldiers: [], squad: [] })).toBe(0);
});
```

- [ ] **Step 2:** `npx vitest run tests/armoryprices.test.ts` — FAIL (`clipPrice` missing).
- [ ] **Step 3: Implement.** `priceFactor` with `rules.market`: pistol returns 0; durable = weapon, attachment, or `armour`; factor = `market[class][unlocked ? 0 : 1] * (1 - discount)`. `priced` returns 0 for factor 0. `soldierCost`, `loadoutCost` and `netSoldierCost` use `clipPrice(rules)`. `fitLoadout` returns the cheap kit with `grenades: 0` when `rules.market` is set. `kitBudget` = `Math.max(0, credits - mercFee * mercs)`. In `basepanels.ts` and `buildinginfo.ts` replace `BASE_RULES.premium` with `BASE_RULES.prices.consumable[1]` so they compile (Tasks 5 and 6 rewrite them).
- [ ] **Step 4:** `npm test` and `npm run typecheck` — PASS.
- [ ] **Step 5:** Commit `feat: price story gear by durability and research`.

### Task 2: Story state, new story start and save version 4

**Files:**
- Create: `src/core/world/armory.ts`
- Modify: `src/core/world/world.ts` (`World`, `newWorld`, `clone`), `src/core/world/base.ts` (`BASE_RULES.armory`), `src/core/world/research.ts` (keep `studied`), `src/storysave.ts`
- Test: `tests/storysavev3.test.ts` (new); update `tests/storysave*.test.ts`

**Interfaces:**
- Produces:
  - `World.research: { done: string[]; active: {...} | null; studied: string[] }`; `World.production: { item: StashKey; daysLeft: number } | null`
  - `BASE_RULES.armory = { startRifles: 2, weaponSlots: 8, slotsPerLevel: 4, caps: { medkit: 4, armour: 4, scanner: 4, scope: 4, clip: 8 }, maxCount: 99 }`
  - `armory.ts`: `basePrice(key: StashKey): number`; `salePrice(key: StashKey): number`; `STUDYABLE = ['shotgun', 'smg', 'sniper'] as const`; `BUILD_DAYS: Partial<Record<StashKey, number>>`
  - `STORY_SAVE_VERSION = 4`

- [ ] **Step 1: Write the failing test.** Build old saves the way `tests/storysavev2.test.ts` does.

```ts
it('has the sale prices', () => {
  expect(['rifle', 'pistol', 'shotgun', 'smg', 'sniper', 'grenade', 'clip', 'scope'].map((k) => salePrice(k as StashKey)))
    .toEqual([10, 4, 9, 11, 16, 3, 2, 7]);
});
it('starts a new story with 2 rifles and no study or job', () => {
  const w = newWorld(1, 'calm');
  expect(w.stash).toEqual(stashOf({ rifle: 2 }));
  expect(w.research.studied).toEqual([]);
  expect(w.production).toBeNull();
});
it('migrates a version 3 save', () => {
  // v3 world: credits 10, stash { pistol: 3, rifle: 1 }, seen ['landing'], no studied, no production
  const w = parseStory(v3({ credits: 10, stash: stashOf({ pistol: 3, rifle: 1 }), seen: ['landing'] }))!.world;
  expect(w.stash).toEqual(stashOf({ rifle: 3 }));
  expect(w.credits).toBe(22);
  expect(w.seen).toEqual(['landing']); // v3 keeps its own scene record
  expect(w.research.studied).toEqual([]);
  expect(w.production).toBeNull();
});
it.each([
  [{ studied: ['smoke'] }], [{ studied: ['smg', 'smg'] }], [{ studied: 'smg' }],
])('rejects corrupt studied %j', (r) => expect(parseStory(v4({ research: { done: [], active: null, ...r } }))).toBeNull());
it.each([
  [{ item: 'pistol', daysLeft: 1 }], [{ item: 'medkit', daysLeft: 1 }], [{ item: 'rifle', daysLeft: 0 }],
  [{ item: 'rifle', daysLeft: 3 }], [{}], [undefined],
])('rejects corrupt production %j', (production) => expect(parseStory(v4({ production }))).toBeNull());
it('round-trips version 4', () => { /* save a world with studied ['smg'] and production {item:'sniper',daysLeft:4}; parse; expect toEqual */ });
```

- [ ] **Step 2:** `npx vitest run tests/storysavev3.test.ts` — FAIL.
- [ ] **Step 3: Implement.** `basePrice`: `grenade` is the frag price, `clip` is 5. `salePrice` = `Math.max(1, Math.round(basePrice * 0.4))`. Accept versions 1 to 4. Pitfall: today `=== STORY_SAVE_VERSION` gates the scene record; versions 3 and 4 must read it, and only 1 and 2 call `markPastSeen`. Versions below 4: `studied: []`, `production: null`, add 2 rifles, convert stash pistols to `salePrice('pistol')` credits each (credits capped at 999999). Every research literal and `clone` copy `studied` and `production`.
- [ ] **Step 4:** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5:** Commit `feat: save the story armory state as version 4`.

### Task 3: Armory rules: space, auto-sale, mission settlement

**Files:**
- Modify: `src/core/world/armory.ts`, `src/core/world/base.ts` (two nodes, `BaseLevels.armory`), `src/core/world/iteminfo.ts` (`nodeCard`, `TRACK_GOOD_FOR`)
- Test: `tests/armory.test.ts` (new); update node count 22 to 24 and the cost table in `tests/basetables.test.ts`, the count in `tests/baseapp.test.ts:300`, and any pager assertion that follows (the Lab now has 3 pages)

**Interfaces:**
- Consumes: Task 2 names; `coverage`, `throwableKey` (`stash.ts`); `lootFrom` (`loot.ts`)
- Produces:
  - `ResearchNode.gives.armory?: number`; nodes `armory1` ('Armory I', 60, 4, []) and `armory2` ('Armory II', 100, 5, ['armory1']), appended at the end of `NODES`
  - `storyRulesOf(w: World): GearRules`
  - `weaponSlots(done: readonly string[]): number`; `weaponCount(s: Stash): number` (pistols excluded); `capOf(key: StashKey): number` (non-weapons: its cap, else 99); `hasRoom(w: World, key: StashKey): boolean`
  - `canStillStudy(w: World, key: StashKey): boolean` (in `STUDYABLE`, node not done, not active, not studied)
  - `trimArmory(w: World, stash: Stash): { stash: Stash; sold: Stash; credits: number }`
  - `interface Settlement { stash: Stash; loot: Stash; sold: Stash; saleCredits: number; lost: Stash }`; `settleGear(w: World, used: Loadout, finished: GameState): Settlement`
  - `missionPay(type: number): number`

- [ ] **Step 1: Write the failing test.** `finished(w, status, edit)` builds a real `GameState` as `tests/worldresolve.test.ts` does, with every enemy alive unless the test kills one.

```ts
it('pays by map type', () => expect([missionPay(0), missionPay(9)]).toEqual([20, 65]));
it('has 8, 12, 16 weapon slots', () =>
  expect([[], ['armory1'], ['armory1', 'armory2']].map(weaponSlots)).toEqual([8, 12, 16]));
it('sells surplus weapons cheapest first and keeps one studyable', () => {
  const t = trimArmory(newWorld(1, 'calm'), stashOf({ rifle: 8, shotgun: 2, pistol: 1 }));
  expect(t.stash).toEqual(stashOf({ rifle: 7, shotgun: 1 }));
  expect(t.sold).toEqual(stashOf({ rifle: 1, shotgun: 1, pistol: 1 }));
  expect(t.credits).toBe(10 + 9 + 4);
});
it('caps consumables and the save limit', () => {
  const t = trimArmory(newWorld(1, 'calm'), stashOf({ clip: 10, medkit: 5, grenade: 101 }));
  expect(t.stash).toEqual(stashOf({ clip: 8, medkit: 4, grenade: 99 }));
});
it('returns all deployed gear after a win, a fallen soldier included, but not used consumables or included clips', () => {
  // armory empty; used: 4 rifles, 1 grenade, clips 2, soldier 0 medkit, soldier 1 scope
  // finished 'won': unit 0 gadget null (used), unit 0 clips 0, unit 1 dead, others unchanged
  expect(g.stash).toEqual(stashOf({ rifle: 4, grenade: 4, clip: 3, scope: 1 }));
});
it('loses all deployed gear on a defeat', () => {
  // armory { rifle: 2, grenade: 1 }; used: defaultLoadout()
  expect(g.stash).toEqual(emptyStash());
  expect(g.lost).toEqual(stashOf({ rifle: 2, grenade: 4 }));
});
it('counts each weapon once when two soldiers exchange weapons', () => {
  // used weapons: sniper, rifle, pistol, pistol. End: unit0 smg (found), unit1 sniper (unit0's)
  expect(g.stash).toMatchObject({ sniper: 1, rifle: 1, smg: 1 });
  expect(weaponCount(g.stash)).toBe(3);
});
it('adds corpse loot and sells looted pistols', () => {
  // used: four pistols, no grenades, 1 clip. One dead enemy with a pistol and 0 clips, one with an smg and 1 clip
  expect(g.stash).toEqual(stashOf({ smg: 1, clip: 1 }));
  expect(g.sold).toEqual(stashOf({ pistol: 1 }));
  expect(g.saleCredits).toBe(4);
});
it('shows a card for an armory node', () =>
  expect(nodeCard('armory1', null)!.rows[0]).toEqual(['EFFECT', '12 WEAPON SLOTS']));
```

- [ ] **Step 2:** `npx vitest run tests/armory.test.ts` — FAIL.
- [ ] **Step 3: Implement.** `trimArmory`: sell all pistols; while weapons exceed slots, sell one of the lowest `salePrice` that is above its floor (1 if `canStillStudy`, else 0); then cut every other key to `capOf`. `settleGear`: start from the armory minus what `coverage` lent out. Defeat: stop there, `lost` is everything deployed. Win, per key, over the first `used.length` player units dead or alive:

```ts
// weapons (not pistol): max(deployed with k, units holding k at the end). A swapped-out deployed weapon
// comes back, and one passed between soldiers counts once.
// shortcut: undercounts by one if a soldier drops a weapon of kind k while another picks a second k off the ground.
// grenades: sum of unit.grenades under throwableKey(unit.throwable); clips: sum of max(0, unit.clips - 1)
// gadget and attachment: one each per unit still carrying it
```

then add `lootFrom(finished)` and run `trimArmory`. `Settlement.loot` is `lootFrom` on a win, empty otherwise.
- [ ] **Step 4:** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5:** Commit `feat: add the story armory rules and armory research`.

### Task 4: Mission results, visits and scenes use the armory

**Files:**
- Modify: `src/core/world/world.ts` (`resolve`, `visit`), `src/core/world/story.ts` (`choose`), `src/app.ts` (`gearLevel`, `startStoryMission`, `saveStory`, `finishStoryMission`, `pressStory`, `confirmSquad`, `equipmentView`, visit notice), `src/sim/story.ts` (rules calls)
- Test: `tests/armoryworld.test.ts` (new); update `tests/worldresolve.test.ts:73,118`, `tests/worldbase.test.ts:140,169-181`, `tests/storyscenes.test.ts:59`

**Interfaces:**
- Consumes: `settleGear`, `trimArmory`, `missionPay`, `storyRulesOf`
- Produces: `resolve` keeps its signature; credits = `max(0, credits - kitCost - mercFee * mercs) + bounty + pay + saleCredits`, capped at 999999; pay is 0 on a defeat

- [ ] **Step 1: Write the failing test.**

```ts
it('pays the mission on a win and nothing on a defeat', () => {
  // calm world, no kills, incomePerDay measured on the result
  expect(won.credits).toBe(w.credits - kit + missionPay(spec.type) + DAYS.attack * incomePerDay(afterWin));
  expect(lost.credits).toBe(w.credits - kit + (DAYS.attack + DAYS.lossPenalty) * incomePerDay(w));
});
it('keeps bought gear after a win', () => {
  // empty armory, defaultLoadout bought, won with nothing used
  expect(won.stash).toEqual(stashOf({ rifle: 2, grenade: 4 }));
});
it('sells a pistol found in the wilderness', () => {
  // region 10 (Windbreak Steppe, a linked region held first): stash unchanged, credits +4 plus income
});
it('starts a mission with no credits and an empty armory', () => {
  const w = { ...newWorld(1, 'calm'), credits: 0, stash: emptyStash() };
  const kit = fitLoadout(defaultLoadout(), kitBudget(w), w.stash, storyRulesOf(w));
  expect(validateLoadout(kit, kitBudget(w), w.stash, storyRulesOf(w))).toBeNull();
});
```

- [ ] **Step 2:** `npx vitest run tests/armoryworld.test.ts` — FAIL.
- [ ] **Step 3: Implement.** `resolve` calls `settleGear(w, used, finished)` on the pre-mission world. `visit` and `choose` pass the grown stash through `trimArmory` and add its credits. Replace every `storyGearRules(x.research.done)` call outside tests with `storyRulesOf(x)`. The app's visit notice for a wilderness: `Found supplies.`, or `Found supplies; sold for N.` when `trimArmory` sold the item.
- [ ] **Step 4:** `npm test`, `npm run typecheck` — PASS. `git diff --stat` shows no change in `stash.ts`, `loot.ts` or `campaign.ts`.
- [ ] **Step 5:** Commit `feat: keep story gear between missions and pay for wins`.

### Task 5: Armory screen with STOCK and BUY

**Files:**
- Modify: `src/core/world/armory.ts`, `src/screens/basepanels.ts`, `src/screens/base.ts` (name `ARMORY`, status), `src/app.ts` (`openPanel`, `doPanelAction`, panel input, info box), `src/core/world/iteminfo.ts` (`itemOfKey`)
- Test: `tests/armorypanel.test.ts` (new); update `tests/basepanels.test.ts:46-57`, `tests/basescreen.test.ts:66`, `tests/iteminfohits.test.ts:19-20`, other `'MARKET'` label assertions (`tests/campdraw.test.ts:154` and app panel tests)

**Interfaces:**
- Produces:
  - `armory.ts`: `ARMORY_KEYS: readonly StashKey[]` (`STASH_KEYS` without `pistol`); `marketPrice(w, key): number` (the `loadout.ts` price functions with `storyRulesOf(w)`); `canBuy(w, key): boolean` (story active, credits, `hasRoom`); `buy(w, key): World`; `canSell(w, key): boolean`; `sell(w, key): World` (both throw unless allowed)
  - `PanelId` gains `'stock'`; `'market'` is the BUY view. `PANEL.tabs = { stock: {x:90,y:5,w:70,h:20}, market: {x:166,y:5,w:70,h:20} }`; `PanelHit` gains `{ kind: 'tab'; view: PanelId }`; tabs draw and hit only on armory views
  - `iteminfo.ts`: `itemOfKey(key: StashKey): ItemRef | null` (`clip` null, `grenade` the frag)

- [ ] **Step 1: Write the failing test.** App helpers as in `tests/baseapp.test.ts`.

```ts
it('lists stock with sale prices', () => {
  const rows = panelRows('stock', newWorld(1, 'calm'));
  expect(rows).toHaveLength(ARMORY_KEYS.length);
  expect(rows[0]).toEqual({ label: 'RIFLE', detail: 'HAVE 2  SELL 10', enabled: true });
});
it('lists the market with prices', () =>
  expect(panelRows('market', newWorld(1, 'calm'))[0]).toEqual({ label: 'RIFLE', detail: 'PRICE 50  HAVE 2', enabled: true }));
it('buys and sells one item', () => {
  const w = buy(newWorld(1, 'calm'), 'rifle');
  expect([w.stash.rifle, w.credits]).toEqual([3, 100]);
  expect(sell(w, 'rifle').credits).toBe(110);
});
it('does not buy past the room or the save limit', () => {
  expect(canBuy({ ...rich, stash: stashOf({ rifle: 8 }) }, 'smg')).toBe(false);
  expect(canBuy({ ...rich, stash: stashOf({ grenade: 99 }) }, 'grenade')).toBe(false);
  expect(canBuy({ ...rich, stash: stashOf({ medkit: 4 }) }, 'medkit')).toBe(false);
});
it('opens the armory on STOCK, switches to BUY, and one press buys one', () => {
  // newStory, openBase, openPanel('market') -> screen panel, rows are stock
  // click(mid(PANEL.tabs.market)); row(0); panelAct(); then app.click(mid(PANEL.act)) without advancing the clock
  expect(app.story!.stash.rifle).toBe(3);
  // and the saved story holds the same stash
});
```

- [ ] **Step 2:** `npx vitest run tests/armorypanel.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Opening the building opens `'stock'`; switching tabs clears selection, page and notice. The header title is `ARMORY` on every armory view; the tabs read `STOCK` and `BUY`, the active one drawn pressed. Row labels are the item names in upper case, clip as `SPARE CLIP`; keys paged at `PANEL_PAGE`. Actions `SELL` and `BUY`; notices `Sold <name>.` and `Bought <name>.`. Info line on both views: `WEAPONS n/slots`. A name tap opens the item card where `itemOfKey` is not null. INFO on any armory view shows the `'market'` building info. Base building status: `[`WEAPONS n/slots`]` plus the locked-item count line it shows today.
- [ ] **Step 4:** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5:** Commit `feat: turn the market into the story armory`.

### Task 6: Result, equipment and information texts

**Files:**
- Modify: `src/screens/result.ts`, `src/screens/equipment.ts`, `src/app.ts` (`finishStoryMission`, `lootText`, `equipmentView`, `drawResult` call), `src/core/world/iteminfo.ts` (`itemCard`), `src/core/world/buildinginfo.ts`
- Test: `tests/armorytext.test.ts` (new); update `tests/iteminfo.test.ts:135-154`, `tests/buildinginfo.test.ts:60`, `tests/baseinfoapp.test.ts:129` (title `ARMORY`)

**Interfaces:**
- Consumes: `settleGear`, `missionPay`, `marketPrice`, `salePrice`
- Produces: `ResultView.gear?: string[]` (story only, at most 3 lines); `gearLines(g: Settlement, pay: number): string[]` exported from `result.ts`; `EquipmentView.stashHeading?: string`

- [ ] **Step 1: Write the failing test.**

```ts
it('writes the story result lines', () => {
  expect(gearLines(won, 35)).toEqual(['Mission pay 35', 'Sold: 1 pistol (+4)']);
  expect(gearLines(lost, 0)).toEqual(['Lost: 2 rifles, 4 grenades']);
});
it('describes the market price and research on an item card', () => {
  const rows = (w: World) => itemCard({ kind: 'weapon', id: 'sniper' }, w).rows.slice(-2);
  expect(rows(newWorld(1, 'calm'))).toEqual([['MARKET', '120  SELL 16'], ['STATUS', 'NOT RESEARCHED']]);
  // with research.done ['shotgun','smg','sniper']: [['MARKET','80  SELL 16'], ['STATUS','RESEARCHED']]
  // pistol: [['MARKET','FREE'], ['STATUS','STANDARD ISSUE']]; with null world: last row ['PRICE','40']
});
it('explains the armory building', () => {
  const info = buildingInfo('market', newWorld(1, 'calm'));
  expect(info.title).toBe('ARMORY');
  expect(info.lines.join(' ')).not.toContain('150%');
});
```

Also an app test: finish a won story mission and assert the drawn text (via `onText`) contains `Mission pay`; finish a campaign mission and assert it does not.

- [ ] **Step 2:** `npx vitest run tests/armorytext.test.ts` — FAIL.
- [ ] **Step 3: Implement.** `finishStoryMission` computes `settleGear` and `missionPay` from the pre-mission world before `resolve`, sets `loot = describeStash(g.loot)` (no `(stash full)`), and passes the lines. Draw `gear` in a second frame at `{ x: 110, y: 276, w: 260, h: 44 }`, below the card, 12 px per line, clipped to the frame; card and CONTINUE button stay where they are. `lootText` stays for Campaign. Equipment: a story price of 0 shows `FREE`; the stash line is headed `In the armory:` in story and unchanged otherwise. Building info, three lines: what the three prices are, that unused gear returns after a won mission and is lost after a defeat, and that surplus sells itself.
- [ ] **Step 4:** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5:** Commit `feat: show armory prices, pay and losses`. Phase 1 is playable.

---

# Phase 2: studying and the workshop

### Task 7: Studying loot

**Files:**
- Modify: `src/core/world/armory.ts`, `src/core/world/base.ts` (`researchDays`), `src/core/world/research.ts`, `src/core/world/iteminfo.ts` (`nodeCard` callers of days), `src/screens/basepanels.ts`, `src/app.ts`, `src/storysave.ts` (`researchState`), `src/sim/story.ts` (`costOf`)
- Test: `tests/armorystudy.test.ts` (new)

**Interfaces:**
- Produces: `researchDays(n, done, studied: readonly string[] = [])`; `researchCost(n: ResearchNode, studied: readonly string[]): number`; `needsMet(w: World, n: ResearchNode): boolean` (in `research.ts`); `canStudy(w, key): boolean` (story active, `canStillStudy`, stash > 0); `study(w, key): World`; `panelAltAction(id, w, selected): 'STUDY' | null`; `PANEL.alt = {x:120,y:340,w:98,h:28}` with `PANEL.actNarrow = {x:18,y:340,w:98,h:28}` replacing `act` on `'stock'`; `PanelHit` gains `{ kind: 'alt' }`

- [ ] **Step 1: Write the failing test.**

```ts
const have = { ...newWorld(1, 'calm'), stash: stashOf({ smg: 2 }) };
const started = startResearch(study(have, 'smg'), 'smg');
it('consumes one and halves the research, without the prerequisite', () => {
  const w = study(have, 'smg');
  expect(w.stash.smg).toBe(1);
  expect(w.research.studied).toEqual(['smg']);
  expect(researchCost(nodeById('smg')!, w.research.studied)).toBe(35);
  expect(researchDays(nodeById('smg')!, [], w.research.studied)).toBe(3);
  expect(started.credits).toBe(w.credits - 35);
});
it('studies each once, and only the three', () => {
  expect(canStudy(study(have, 'smg'), 'smg')).toBe(false);
  expect(canStudy(have, 'rifle')).toBe(false);
  expect(canStudy({ ...have, research: { ...have.research, done: ['shotgun', 'smg'] } }, 'smg')).toBe(false);
});
it('loads a studied node researched without its prerequisite', () => {
  for (const world of [started, advance(started, 3)]) {
    expect(parseStory(JSON.stringify({ version: 4, world, loadout: defaultLoadout() }))!.world).toEqual(world);
  }
});
it('offers STUDY on the stock row', () => {
  expect(panelAltAction('stock', have, ARMORY_KEYS.indexOf('smg'))).toBe('STUDY');
  expect(panelAltAction('stock', have, ARMORY_KEYS.indexOf('rifle'))).toBeNull();
});
```

Add an app test: open the armory, select the SMG row, press `mid(PANEL.alt)`, expect `research.studied` `['smg']` in the saved story.

- [ ] **Step 2:** `npx vitest run tests/armorystudy.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Studied: cost `Math.round(cost * 0.5)`, days `max(1, ceil(days * labFactor * 0.5))`. `canResearch`, `startResearch`, the Lab rows, the Lab card and the bot use `needsMet`, `researchCost` and the studied days. Lab detail of a studied, unfinished node ends with `STUDIED`. The save validator allows a done or active node with missing prerequisites only when its id is in `studied`. On `'stock'` the second button reads `STUDY`, disabled when null; notice `Studied <name>.`.
- [ ] **Step 4:** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5:** Commit `feat: study recovered weapons for cheaper research`.

### Task 8: Workshop

**Files:**
- Modify: `src/core/world/armory.ts`, `src/core/world/world.ts` (`advance`), `src/screens/basepanels.ts`, `src/screens/base.ts` (status), `src/app.ts`, `src/core/world/buildinginfo.ts`
- Test: `tests/armorybuild.test.ts` (new)

**Interfaces:**
- Produces: `buildPrice(key): number` (`round(basePrice * 1.2)`); `canBuild(w, key): boolean` (story active, key in `BUILD_DAYS`, researched with rifle always, no job running, credits, `hasRoom`); `startBuild(w, key): World`; `PanelId` gains `'build'`; `PANEL.tabs.build = {x:242,y:5,w:70,h:20}`

- [ ] **Step 1: Write the failing test.**

```ts
it('prices and times builds', () => {
  expect(['rifle', 'shotgun', 'smg', 'sniper', 'armour', 'scope'].map((k) => buildPrice(k as StashKey)))
    .toEqual([30, 26, 34, 48, 24, 22]);
});
it('pays at the start and delivers after its days', () => {
  const w = startBuild(newWorld(1, 'calm'), 'rifle');
  expect([w.credits, w.production]).toEqual([120, { item: 'rifle', daysLeft: 2 }]);
  expect(advance(w, 1).stash.rifle).toBe(2);
  expect(advance(w, 2).stash.rifle).toBe(3);
  expect(advance(w, 2).production).toBeNull();
});
it('ignores labs', () => expect(startBuild(withDone(['labs1', 'labs2']), 'rifle').production!.daysLeft).toBe(2));
it('builds one at a time and only researched gear', () => {
  expect(canBuild(startBuild(rich, 'rifle'), 'rifle')).toBe(false);
  expect(canBuild(rich, 'sniper')).toBe(false);
  expect(canBuild(rich, 'pistol')).toBe(false);
  expect(canBuild(rich, 'medkit')).toBe(false);
});
it('sells the surplus when the armory filled up meanwhile', () => {
  // job rifle, 1 day left, stash rifle 8: after advance(w, 1) rifle 8, credits +10 beyond income, production null
});
```

Add: save round-trip mid-job, and an app test that builds a rifle from the BUILD tab.

- [ ] **Step 2:** `npx vitest run tests/armorybuild.test.ts` — FAIL.
- [ ] **Step 3: Implement.** In `advance`, after the research tick: count the job down; at 0 add the item through `trimArmory`, add the credits, clear the job. BUILD rows: the six buildable keys; detail `COST n  Dd`, `NEEDS RESEARCH`, or `BUILDING nD` for the running job. Action `BUILD`, notice `Building <name>.`. Info line while a job runs: `BUILDING <NAME> nD`. The base status of the armory shows the same while a job runs. Building info gains one workshop line.
- [ ] **Step 4:** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5:** Commit `feat: build researched gear in the workshop`. Phase 2 is playable.

---

# Phase 3: wages and the allied discount

### Task 9: Wages and allied discount

**Files:**
- Modify: `src/core/world/base.ts` (`BASE_RULES.wage = 2`, `freeSoldiers: 4`, `alliedDiscount: 0.03`, `maxDiscount: 0.15`), `src/core/world/world.ts`, `src/core/world/armory.ts` (`storyRulesOf`), `src/screens/basepanels.ts` (wait rows, barracks and armory info lines), `src/core/world/buildinginfo.ts`
- Test: `tests/armorywages.test.ts` (new); update wait-row and income assertions

**Interfaces:**
- Produces: `wagesPerDay(w: World): number` (`world.ts`); `alliedDiscount(w: World): number` (`armory.ts`)

- [ ] **Step 1: Write the failing test.**

```ts
it('charges soldiers beyond four', () => {
  expect(wagesPerDay(newWorld(1, 'calm'))).toBe(0);
  expect(wagesPerDay(withSoldiers(6))).toBe(4);
});
it('takes wages from the day and never goes below zero', () => {
  // six soldiers, no player or allied region: credits 3 -> advance 1 day -> 0
  // six soldiers, one held region on calm (income 4): credits 0 -> advance 1 -> 0; credits 10 -> 10
});
it('discounts the market by allies, at most 15%', () => {
  expect([0, 1, 5, 7].map((n) => alliedDiscount(withAllies(n)))).toEqual([0, 0.03, 0.15, 0.15]);
  expect(marketPrice(withAllies(3), 'sniper')).toBe(109); // 40 * 3 * 0.91 = 109.2, not researched
  expect(salePrice('sniper')).toBe(16);
});
it('shows net income on WAIT', () => /* six soldiers, one held calm region: detail 'INCOME +0' */);
```

If the planet has fewer than 7 neutral regions, build `withAllies` by setting `holder: 'allied'` on any regions.

- [ ] **Step 2:** `npx vitest run tests/armorywages.test.ts` — FAIL.
- [ ] **Step 3: Implement.** `advance`: `credits = max(0, credits + incomePerDay - wagesPerDay)` each day; all barracks soldiers count. `alliedDiscount` rounds to two decimals so 5 allies is exactly 0.15; `storyRulesOf` passes it to `storyGearRules`. WAIT detail is `INCOME +n` of `max(0, income - wages) * days`. Barracks info line adds `WAGES n/DAY` when above 0; the BUY info line adds `ALLIES -n%` when above 0. Building info for barracks and armory states each rule in one line.
- [ ] **Step 4:** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5:** Commit `feat: pay wages and discount the market for allies`.

### Task 10: Story bot, exploit check and acceptance

**Files:**
- Modify: `src/sim/story.ts`, `sim/story.sim.ts`
- Test: `tests/armoryexploit.test.ts` (new); extend `tests/storysim.test.ts`

**Interfaces:**
- Produces: `StoryRun.earned: { income: number; bounty: number; pay: number; sales: number }`

- [ ] **Step 1: Write the failing tests.**

```ts
it('never gains credits from buy, build, sell, study and an empty-handed mission', () => {
  // start: calm, credits 5000, empty armory, every region held by the enemy (income 0), all research done except shotgun, smg, sniper
  // 500 steps from seededRandom(1), each picking one legal action: buy, sell, study,
  // startBuild followed by completing it (add the item, clear production, no day passes),
  // or a won mission with no dead enemy: bought kit paid with loadoutCost, stash = settleGear(...).stash, credits + saleCredits
  expect(w.credits).toBeLessThanOrEqual(5000); // after every step
});
it('reports what the bot earned', () => {
  const run = runStory(1, 'calm', playWithBot('basic'), 30);
  for (const v of Object.values(run.earned)) expect(v).toBeGreaterThanOrEqual(0);
  expect(run.earned.pay).toBeGreaterThan(0);
});
```

Buy-then-lose and spending are fine; only gains fail the check.

- [ ] **Step 2:** `npx vitest run tests/armoryexploit.test.ts tests/storysim.test.ts` — FAIL on `earned`.
- [ ] **Step 3: Implement.** `tendBase`: study whatever `canStudy` allows while more than one of that weapon is owned or the armory holds 4 other weapons; research as today with the studied costs; if no job runs, fewer than 4 rifles are owned and `credits - buildPrice('rifle') >= 100`, build a rifle; sell weapons of a kind beyond 4. `income` is `incomePerDay` after each step times the days that passed (comment it as an estimate). The sim line adds `earned income/bounty/pay/sales, left <credits>`.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build` — PASS. `npm run balance` — every CALM run finishes with no error and not stopped at 300 steps. Paste the lines into the report; a large `left` figure goes to the user as a tuning finding, not a silent fix.
- [ ] **Step 5: Browser check.** Start the dev server with the preview tool; open STOCK, BUY and BUILD at desktop size and at 812x375; finish one story mission and read the result lines. No console errors, no clipped or overlapping text. Screenshot each.
- [ ] **Step 6:** Commit `feat: teach the story bot the armory`. Run the Code Reviewer agent on the branch diff, fix real findings, run `trail check`, write the Obsidian dev log, and report. Do not push.
