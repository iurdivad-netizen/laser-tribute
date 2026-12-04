---
title: The face bake test can fail once in a full run under load and pass on its own; rerun before blaming a change
author: Rui
date: 2026-12-04
branch: feat/soldier-anim
cost: { minutes: 10, tokens: 56009 }
id: l-2f658a9e
scope: repo
status: active
src: agent
touches:
  - src/render/effects.ts
  - src/render/renderer.ts
  - tests/artrender.test.ts
  - src/art/figure.ts
  - tests/figure.test.ts
  - docs/superpowers/plans/2026-12-04-soldier-animation.md
  - docs/superpowers/specs/2026-12-04-laser-tribute-soldier-animation-design.md
  - tests/facesbake.test.ts
---

## Decided
Treat a lone failure of the generated face data test in a full run as load flakiness when it passes alone and on a full rerun; it was unrelated to the soldier pose change (2026-12-04).

## Tried and ruled out
Looking for a cause in the diff: the change touched only figure poses and effects, nothing the face bake reads.

## Watch out
In the code: tests/facesbake.test.ts ('bakes the portraits and hire faces the PNG files give'). Check with `npx vitest run tests/facesbake.test.ts`, then a second `npm test`. If it fails twice, it is real.
