---
title: Campaign balance was left as it is after a 64-seed check in December
author: Rui
date: 2026-12-13
branch: master
cost: { minutes: 1, tokens: 12199 }
id: l-a6f7cafc
scope: repo
status: active
src: agent
touches:
  - src/core/world/world.ts
  - src/render/renderer.ts
  - src/storysave.ts
  - tests/fadesoldiers.test.ts
  - tests/healing.test.ts
  - src/app.ts
  - src/screens/result.ts
  - tests/armorytext.test.ts
  - src/art/facemix.ts
  - src/screens/faces.ts
---

## Decided
No campaign numbers changed. On 64 seeds the careful bot completed 47% of campaigns (95% range 35-59), in line with the 44% recorded in November. Win rate per mission stays between 81% and 100%, easing down over the last three missions, so there is no wall to tune.

## Tried and ruled out
Treating mission 10 as too hard because the basic bot won only 43% of it: that came from 7 attempts in a 20-seed run. The careful bot won 81% of 37 attempts.

## Watch out
Judge balance with the careful bot on 64 seeds, not the default basic bot on 20. The bot is a floor, so a change in difficulty should come from a human playing it.
In the code: `BOT=careful node sim/shard.mjs <label> 1 64 8`. Plain `npm run balance` runs the basic bot on 20 seeds.
