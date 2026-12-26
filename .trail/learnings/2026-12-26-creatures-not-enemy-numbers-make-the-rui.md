---
title: "Creatures, not enemy numbers, make the early story fights hard; one creature at most is the tested fix"
author: Rui
date: 2026-12-26
branch: master
cost: { minutes: 22, tokens: 60167 }
id: l-cf13239a
scope: repo
status: active
src: agent
touches:
  - scripts/audio/music.mjs
  - scripts/audio/sfx.mjs
  - src/audio/files/helicopter-1.mp3
  - src/audio/files/lance-1.mp3
  - src/audio/files/lance-2.mp3
  - src/audio/files/spitter-1.mp3
  - src/audio/files/spitter-2.mp3
  - src/audio/files/victory.mp3
  - src/audio/files/win.mp3
  - src/core/config.ts
---

## Decided
Nothing changed yet; Rui decides. A careful-bot check (816 attack fights, 384 defences, 66 whole stories, 48 seeds per region) found that every story fight from the second region on brings a full-strength creature whose victims spawn up to two more. Without creatures the bot wins 41 to 48 of 48 in regions 4, 6, 7, 8 and 12, against 20 to 26 with them. Allowing one creature at most lifted regions 4, 6, 7 and 8 from about 45% to 80% on new seeds, and finished Standard stories from 11 to 17 of 18 when used on map types 0 to 4.

## Tried and ruled out
- One enemy fewer: no gain in region 6 or 7.
- Creature health cut by 40%: helps, but less than the cap in regions 7 and 8.
- Blaming the sabotage goal in region 6: it adds difficulty, but the creatures matter more.

## Watch out
- Late in the story the cap showed no clear gain (region 16), a modest one in region 12.
- After a first loss in region 6 the bot almost never recovers (2 of 505 retries). A bot that switches region after a loss finishes 17 of 18 without any cap.
- Pressure was lost in 11 of 12 stories, but that bot never defends.
- Removing creatures in a test means deleting `ambush` too: they arrive on turn 1, after the map is made.
- The bot uses no cover, smoke or scanners. Rui playing it decides.

In the code: `CREATURES.most` and `turn` in `src/core/config.ts`, `addSpawner` in `src/core/creatures.ts`, `ambush` in `src/core/missions.ts`.
