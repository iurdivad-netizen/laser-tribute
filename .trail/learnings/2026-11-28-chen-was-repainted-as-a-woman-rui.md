---
title: Chen was repainted as a woman with tied-back hair so Chen no longer looks like Dubois
author: Rui
date: 2026-11-28
branch: ui/continue-label
cost: { minutes: 29, tokens: 241172 }
id: l-d85aeaf4
scope: repo
status: active
src: agent
touches:
  - README.md
  - src/app.ts
  - src/screens/title.ts
  - tests/app.test.ts
  - tests/baseapp.test.ts
  - tests/baseinfoapp.test.ts
  - tests/campaignapp.test.ts
  - tests/campapp.test.ts
  - tests/iteminfoapp.test.ts
  - tests/planetapp.test.ts
---

## Decided
Rui found the Chen and Dubois title faces too alike: same spiky hair shape, narrow young face, open collar. Only Chen changed. Rui picked a woman with long black tied-back hair, on the same flat background as the other faces. Because Chen is now a woman, the Chen head never takes the stubble mouth, like the other women heads.

## Tried and ruled out
Two other painted candidates were rejected: one with a bun and goggles, one older with short hair.

## Watch out
Loose hair closes off gaps of the painted background beside the face. The border fill cannot reach them, so each gap needs its own start point, measured by hand. Shine in the hair has the same colour as the background and must stay, so do not replace that colour everywhere. Chen's eyes and mouth are still never lent to other heads: that rule was judged on the first portrait and was not judged again.

In the code: `scripts/build-faces.mjs` (`SOURCES.chen`, `pockets`), `src/art/facemix.ts` (`NEVER_STUBBLE`), `art-src/faces/README.md`.
