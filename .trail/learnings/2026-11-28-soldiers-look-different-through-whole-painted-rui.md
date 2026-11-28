---
title: "Soldiers look different through whole painted faces, one per hire, chosen by where the surname sits in the recruit list"
author: Rui
date: 2026-11-28
branch: ui/new-soldier-faces
cost: { minutes: 31, tokens: 452784 }
id: l-08750aab
scope: repo
status: active
replaces: l-2f0970e2
src: agent
touches:
  - tests/facepick.test.ts
  - tests/facesbake.test.ts
  - tests/faceimage.test.ts
  - art-src/faces/README.md
  - src/art/facepick.ts
  - scripts/build-faces.mjs
  - src/screens/faces.ts
  - src/art/portraits.ts
  - scripts/mix-faces.mjs
---

## Decided
Every hire wears one of 48 whole painted faces, unmixed. Only the four originals are still mixed from portrait parts. Visible variety comes from heads and hair: the owner found hundreds of mixed combinations still too alike, and swapping eyes, mouth or clothes barely changes how a face looks. A surname on the recruit list takes the face at its place in the list, counted round the faces, so every face is in use.

In the code: `hireFace` in `src/art/facepick.ts` (place in `RECRUIT_SURNAMES`, hash for other names); `HIRE_COUNT`, `prepareHires` and `reduceColours` in `scripts/build-faces.mjs`; source pictures in `art-src/faces/hires/`; sheet layout, repairs and the prompt for more faces in `art-src/faces/README.md`.

## Tried and ruled out
Mixing parts from six portraits for hires: many combinations, few visibly different soldiers. Hashing listed surnames onto the faces: with about as few names as that, some faces are never drawn and others bunch up.

An image generator asked for a colour limit does not keep to it, so the build cuts the colours itself. Prompt wording about copper skin gave an orange face; ask for muted natural skin.

## Watch out
Reordering the surnames or changing the number of faces changes who wears what, also in existing saves. Add surnames at the end only. Hires can still share a face. The faces are stored in the bundle, which grew by about half and now triggers Vite's chunk size warning.
