---
title: Copper Gulch stays as it is; the story bot got stuck there because it never rests after a loss
author: Rui
date: 2026-12-30
branch: master
cost: { minutes: 43, tokens: 417743 }
id: l-481aae04
scope: repo
status: active
src: agent
touches:
  - src/core/world/difficulty.ts
  - src/core/world/planet.ts
  - tests/defense.test.ts
  - tests/difficulty.test.ts
  - tests/planet.test.ts
  - tests/world.test.ts
  - tests/worldtime.test.ts
  - src/sim/story.ts
  - src/core/world/world.ts
  - src/core/world/barracks.ts
---

## Decided
No change to Copper Gulch after a December balance check. On Standard, 6 of 24 bot stories lost their first try there. The plain story bot then won only 4 of 264 retries. A bot that visited open places and waited for four ready soldiers and a basic kit took it on try 2 to 5 in all six stories, and won all six.

## Tried and ruled out
Reading the long retry streaks as a map or garrison problem: they came from the bot retrying understrength and under-equipped. Which part of resting helps (soldiers, kit, visits or time) was not separated. A bot that switches target after a loss also won all six stories, mostly without taking Copper Gulch.

## Watch out
The plain story bot always attacks the lowest-numbered open region and never waits, so its win rates may be lower than those of a player who rests. Resting was tried only on those six Standard stories, not on Pressure or Calm. A story's squad list holds the player's own soldiers only; empty places are filled with loaned soldiers in the fight.

In the code: src/sim/story.ts (`runStory`, `tendBase`), src/core/world/world.ts (`wait`), src/core/world/barracks.ts (`deployed`).
