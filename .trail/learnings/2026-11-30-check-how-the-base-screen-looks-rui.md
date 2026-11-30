---
title: "Check how the base screen looks in rare building states by drawing it from made-up data in the running game page, so the saved story is not touched"
author: Rui
date: 2026-11-30
branch: art/busy-camp-sprites
cost: { minutes: 20, tokens: 132041 }
id: l-6b781144
scope: repo
status: active
src: agent
touches:
  - art-src/camp/README.md
  - art-src/camp/hospital_busy.png
  - art-src/camp/lab_busy.png
  - art-src/camp/training_busy.png
  - src/art/camp.generated.ts
  - tests/campart-assets.test.ts
  - src/screens/base.ts
  - src/screens/campart.ts
  - art-src/camp/lab_idle.png
  - art-src/camp/training_built.png
---

## Decided
To look at the busy lab, training and hospital pictures, draw the base screen from a freshly made world onto a temporary overlay canvas in the running dev page, instead of playing a saved story into those states.
Why: all three states show at once, and the saved story in the browser stays as it was.
In the code: start the `laser-tribute-dev` preview, dynamically import `drawBase` (src/screens/base.ts), `newWorld(1,'standard')`, `createArt` and `CAMP_ART_DATA`; set research to `{done:['training1','hospital1'],active:{node:'shotgun',daysLeft:3}}`, put one soldier in training and one wounded, then draw. `campLook` in src/screens/campart.ts picks the busy pictures.

## Watch out
This checks the drawing only, not that real play reaches those states.
The hospital picture came out much weaker than the other two: it shows a bed and lit windows but no wounded soldiers. The user chose to keep it.
