---
title: "Story maps were improved by drawing only, and the room layouts were left alone"
author: Rui
date: 2026-12-24
branch: art/story-maps
cost: { minutes: 32, tokens: 730151 }
id: l-7539c1ff
scope: repo
status: active
src: agent
touches:
  - src/core/ai.ts
  - src/core/combat.ts
  - src/core/factions.ts
  - src/core/objectives.ts
  - src/core/world/bonus.ts
  - tests/creatures.test.ts
  - tests/storydepth.test.ts
  - src/app.ts
  - src/art/figure.ts
  - src/audio/effects.ts
---

## Decided
Walls, doors, room floors, wall fittings, floor markings and lamp light changed; no map layout changed, because layouts set how hard a story mission is. Changing layouts needs the bot fights run again.
## Tried and ruled out
Picking every prop at random by tile: rooms had no purpose. Now four in five props in a room show the room's own picture.
Bright floor markings: soldiers and blood vanished on them, worst on the stone mosaic.
A brown door in the timber wall: it vanished, so timber doors are painted green.
## Watch out
Blowing up a door changes which tiles belong to which room, so the first look at a map is kept while its walls and props stay the same.
Lamp light must be drawn before the step that paints unseen tiles black.
In the code: `src/render/scenery.ts`, `src/art/walls.ts`, `src/art/inlays.ts`, `tests/themereadability.test.ts`.
