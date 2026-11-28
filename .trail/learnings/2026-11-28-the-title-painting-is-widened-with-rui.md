---
title: The title painting is widened with mirror images because stretched edge pixels looked like streaks
author: Rui
date: 2026-11-28
branch: ui/new-soldier-faces
cost: { minutes: 30, tokens: 473898 }
id: l-cb493cfa
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-11-28-laser-tribute-title-art-design.md
  - docs/superpowers/plans/2026-11-28-title-art.md
  - tests/titleart.test.ts
  - tests/titlebake.test.ts
  - art-src/title/README.md
  - scripts/build-title-art.mjs
  - scripts/build-title-art.d.mts
  - src/screens/titleart.ts
  - package.json
  - tests/title.test.ts
---

## Decided
Beside the painted title picture the game draws mirror images of it. Above and below, the picture fades in steps into the colour of that edge.
Why: it fills wide and tall windows with no visible streak, bar or seam, without new art.

## Tried and ruled out
Stretching the picture's one-pixel edges to the window's edges: tests passed, but in the browser it showed as heavy stripes on wide windows and phones.

## Watch out
The two edge colours are constants taken from the current picture, so a new picture needs new ones. Mirrored pieces overlap the picture by a pixel so no dark line shows at fractional scales.

In the code: `drawBackdrop`, `SKY` and `GROUND` in `src/screens/titleart.ts`.
