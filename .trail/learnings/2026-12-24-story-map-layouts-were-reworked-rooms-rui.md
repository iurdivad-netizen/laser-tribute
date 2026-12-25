---
title: "Story map layouts were reworked: rooms get an outline and one purpose"
author: Rui
date: 2026-12-24
branch: master
cost: { minutes: 27, tokens: 95621 }
id: l-4eafd1a4
scope: repo
status: active
replaces: l-7539c1ff
src: agent
touches:
  - src/core/gen/rooms.ts
  - src/core/gen/layout.ts
  - src/core/gen/recipes.ts
  - src/sim/bot.ts
  - src/render/scenery.ts
  - src/render/lighting.ts
---

## Decided
Story rooms get an outline and one furniture set (`src/core/gen/rooms.ts`), because empty rectangles read as boxes. The dividing walls kept their places. The fifty campaign maps must not change, so all of it runs only for story maps.
## Tried and ruled out
Keeping the premade blocks beside the new sets: almost none fitted any more, so they were removed.
Loose cover on top of the furniture: Warehouse maps ran out of clear floor for a generator or prisoner.
Machine rows and bunks in caves: straight lines of skulls. Caves get only loose rock.
Every room prop picked at random by tile: rooms had no purpose.
Bright floor markings: soldiers and blood vanished on them.
## Watch out
Bot win rates from before this change came from a bot that took an unseen enemy in a narrow passage for a wall and never set out. Do not compare them with later ones.
A layout change needs the bot fights run on old and new maps with the same bot. Here wins went from 153 to 143 of 204, within noise; about 12 points harder is not ruled out.
Lamp light must be drawn before the step that paints unseen tiles black.
