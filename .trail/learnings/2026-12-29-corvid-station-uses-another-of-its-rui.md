---
title: "Corvid Station uses another of its maps, and Pressure is gentler but still the hardest setting"
author: Rui
date: 2026-12-29
branch: master
cost: { minutes: 1, tokens: 4893 }
id: l-d5986f29
scope: repo
status: active
src: agent
touches:
  - src/core/world/planet.ts
  - src/core/world/difficulty.ts
---

## Decided
Rui chose both changes on 2026-12-29, because a careful bot lost far more often there than elsewhere.

- Corvid Station takes map variation 3 in place of the one its id picks. On 24 new seeds the bot won 19 with it and 10 with the old map (10 gained, 1 lost, p=0.012).
- Pressure pays 3 credits per region per day (was 2), and garrisons grow every 9 days up to +4 (was every 6 days up to +5). Counterattacks stay every 15 days. On 36 new seeds the bot finished 19 whole stories, against 8 with the old settings (12 gained, 1 lost, p=0.003). Both sides of that test used the new Corvid map.

Income is now the same as Standard on purpose: Pressure differs by faster garrison growth and by counterattacks.

## Tried and ruled out
- One Pressure change at a time (income 3, or counterattacks every 25 days, or slower growth): 3 of 12 stories each, against 2 of 12. Only the mix helped.
- Counterattacks every 20 days in the mix: 7 of 12, the same as every 15, so that setting was left alone.
- Corvid Station's variations 0, 2 and 4: 7, 8 and 4 of 16, against 11 of 16 for variation 3.
- Removing Corvid Station's rescue goal: 3 of 16, no help.

## Watch out
- The old Corvid map has a single door, but that is not proven as the cause: deaths by turn 4 were 14 of 24 on it and 11 of 24 on the new one.
- The bot uses no cover, smoke or scanners. No person has played either change.
- Defending against counterattacks was not tested with the new settings, and Standard was not run again with the new map.

In the code: `MAPS` in `src/core/world/planet.ts`, `DIFFICULTIES.pressure` in `src/core/world/difficulty.ts`.
