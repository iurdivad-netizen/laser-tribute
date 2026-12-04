# Building Level Looks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each research upgrade level of a base building has its own sprite on the base map and its own picture in the Lab and INFO box.

**Architecture:** 15 new camp sprites (Gemini edits, processed like the camp art) join `CAMP_SPRITE_IDS`; `campLook` picks by level and busy state. Level card pictures are composited from those sprites into `art-src/item/` and `itemArtId`/`buildingArtId` pick by level.

**Tech Stack:** TypeScript, Canvas, Vitest, Node art bake scripts, Pillow (one-off processing).

**Spec:** `docs/superpowers/specs/2026-12-03-laser-tribute-building-levels-design.md`

## Global Constraints

- Sprite sizes: 120 x 72; training 64 x 64. Transparent background, hard alpha, about 24 colours like `art-src/camp/`.
- Card pictures: 120 x 80, the sprite centred on the backdrop crop (50, 68, 170, 148), 64-colour octree, under 40 KB (existing test).
- Rui downloads every Gemini image; Claude only generates and picks.

## Review Focus

- A world with a level but no matching image loaded yet falls back to the lower level's sprite, never to nothing.
- Level 0 of lab, barracks and armory keeps today's sprite and card.
- Hospital and training level 1 keep `*_built` / `*_busy`.
- A node id with a level (`beds2`) maps to that level's card; contracts keep `card_contracts`.
- The bake tests that keep `CAMP_ART_NAMES` equal to `CAMP_SPRITE_IDS` (and the item names) still hold.

---

### Task 1: Art

**Files:** Create `art-src/camp/{barracks_1,barracks_2,barracks_3,lab_1,lab_1_busy,lab_2,lab_2_busy,market_1,market_2,hospital_2,hospital_2_busy,training_2,training_2_busy,training_3,training_3_busy}.png`; create the matching `art-src/item/card_*` level pictures; modify both READMEs.

- [ ] Enlarge each source sprite 4x (nearest) on flat #00FF00, upload to Gemini with an edit prompt ("same building, same view, size and colours, add ..."), generate, pick, Rui downloads.
- [ ] Process: crop to the building, scale back to the sprite size (nearest after a box pre-shrink), key out green to alpha, reduce to 24 colours.
- [ ] Composite the level cards with the existing step.
- [ ] Check every file's size and alpha by script.

### Task 2: Map sprite by level

**Files:** `src/screens/campart.ts`, `scripts/build-camp-art.mjs`, `tests/campart.test.ts`.

**Interfaces:** Produces `campLook(w)` returning level ids; `CampSpriteId` includes the 15 ids.

- [ ] Test: `campLook` gives `barracks_2` at beds 2, `lab_1_busy` at labs 1 with research active, `training_3` at training 3, `hospital_2_busy` at hospital 2 with a wounded soldier, today's ids at levels 0/1.
- [ ] Implement, add ids to both name lists and `SPRITE_SIZE`, `npm run art`, tests pass, commit.

### Task 3: Lab rows, cards and INFO box by level

**Files:** `src/screens/itemart.ts`, `scripts/build-item-art.mjs`, `src/app.ts`, `tests/itemart.test.ts`, `tests/infoboxpicture.test.ts`.

**Interfaces:** `itemArtId({kind:'node', id:'beds2'})` is `card_barracks_2`; `buildingArtId(id, levels)` takes the levels.

- [ ] Tests for both mappings at each level, then implement, wire `app.ts`, `npm run art`, tests pass, commit.

### Task 4: Verify

- [ ] tsc, full suite, build; dev server: base map and Lab rows with a high-level save; Code Reviewer.
