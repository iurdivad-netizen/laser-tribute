---
title: "The planet map is painted in the warm palette of the title and base, from a plain prompt, not a forced palette"
author: Rui
date: 2026-11-28
branch: ui/continue-label
cost: { minutes: 22, tokens: 246809 }
id: l-273d9420
scope: repo
status: active
src: agent
touches:
  - art-src/faces/README.md
  - art-src/faces/face_chen.png
  - scripts/build-faces.mjs
  - src/art/facemix.ts
  - src/art/faces.generated.ts
  - tests/facemix.test.ts
  - tests/facesbake.test.ts
  - tests/planetart-assets.test.ts
  - art-src/planet/README.md
  - art-src/planet/backdrop.png
---

## Decided
The planet backdrop was repainted because it did not look like the title and base: it had thick tan cell borders that looked like region edges, plus ice white and purple. The new picture comes from a Pixen prompt that names warm earth colours and asks for one continuous landscape. It keeps the same five areas, so region positions did not change. A test keeps cold (blue) pixels under a tenth of the picture.
In the code: `art-src/planet/backdrop.png`, `art-src/planet/README.md` (prompt and job id), `tests/planetart-assets.test.ts`.

## Tried and ruled out
Pixflux with the camp backdrop as a forced palette: one attempt gave a mirrored orange pattern with no map areas at all. Only one attempt was made, so the cause is not proven.

## Watch out
The art build for all folders rewrites the item images file with different line endings even when nothing changed; run only the planet script when only planet art changed. Pillow is not visible to Python in isolated mode on this machine.
In the code: `scripts/build-planet-art.mjs`, `src/art/images.generated.ts`.
