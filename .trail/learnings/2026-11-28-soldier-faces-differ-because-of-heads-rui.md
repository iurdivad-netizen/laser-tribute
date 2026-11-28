---
title: "Soldier faces differ because of heads and hair, not swapped eyes, mouths or clothes"
author: Rui
date: 2026-11-28
branch: master
cost: { minutes: 226, tokens: 2053578 }
id: l-2f0970e2
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-11-27-laser-tribute-more-faces-design.md
  - src/app.ts
  - src/render/card.ts
  - src/screens/baseinfo.ts
  - src/screens/basepanels.ts
  - tests/baseinfoapp.test.ts
  - tests/facescreens.test.ts
  - ".gitattributes"
  - README.md
  - art-src/camp/README.md
---

## Decided
Count visible variety by head and hairstyle. The number of mixed combinations overstates it: the owner still found the soldiers too much alike with hundreds of allowed faces, and a rendered sheet of all of them showed that swapping eyes, mouth or clothes barely changes how a face looks. To make soldiers look more different, add new heads or hair.

In the code: hires draw only the heads listed in `HIRE_HEADS` (`src/art/facepick.ts`: woman, veteran, man, blonde). Chen and Dubois heads are kept for those two originals. `node scripts/mix-faces.mjs sheet.png` renders every allowed face (337 on 2026-11-27, 180 of them for hires).

## Tried and ruled out
Relying on part mixing alone (head, eyes, mouth, clothes from six portraits): many combinations, few visibly different soldiers.

## Watch out
A new head needs hand-measured eye and mouth rows and jaw points, plus a look at its swaps, before hires can get it. Steps are in `art-src/faces/README.md`.
