---
title: "Every square of the planet map grid has exactly one diagonal path, and the capital keeps its three gates"
author: Rui
date: 2026-11-28
branch: ui/continue-label
cost: { minutes: 9, tokens: 158366 }
id: l-f97b35c2
scope: repo
status: active
src: agent
touches:
  - art-src/planet/README.md
  - art-src/planet/backdrop.png
  - src/art/planet.generated.ts
  - tests/planetart-assets.test.ts
  - tests/planetapp.test.ts
  - src/app.ts
  - tests/planet.test.ts
  - src/core/world/planet.ts
  - tests/soundapp.test.ts
---

## Decided
Rui asked for diagonals between mission points and picked one diagonal per square over both diagonals or a looks-only bend: more routes, and no two paths cross. The extra paths change gameplay (more places to attack and more neighbours to counterattack from). The capital got no new path, so its three gates stay the same. Story saves hold only per-region state, not paths, so the planet version was not bumped.

## Tried and ruled out
Both diagonals in each square (lines cross, busier map). Only bending the drawn lines (no new routes).

## Watch out
Story balance was not retuned or played through after adding the paths; only the existing tests were run.

In the code: `EDGES` in src/core/world/planet.ts; tests/planet.test.ts checks one diagonal per square, no crossings and `CAPITAL_GATES` equal to 22, 23, 24. The sound hint sits in the top bar on the planet screen (`drawSoundHint` in src/app.ts).
