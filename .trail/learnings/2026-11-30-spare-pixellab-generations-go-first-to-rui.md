---
title: "Spare PixelLab generations go first to the missing busy camp pictures, then enemy role figures, not to tiny tile art"
author: Rui
date: 2026-11-30
branch: ui/continue-label
cost: { minutes: 1, tokens: 2027 }
id: l-9f9821a2
scope: repo
status: active
src: agent
touches:
  - art-src/camp/README.md
  - art-src/pixellab/README.md
  - src/screens/campart.ts
  - src/art/figure.ts
---

## Decided
Proposed order from an audit on 2026-11-30 (the user has not approved it and nothing was generated): the three missing busy camp sprites, then separate enemy figures for officer, rusher, flanker and sniper, then paintings behind the black story and end screens.
Why: the busy camp states drop to a plain text tile, and enemy roles differ only by a tiny pip.
In the code: `campLook` in src/screens/campart.ts already returns `lab_busy`, `training_busy`, `hospital_busy`; `drawBase` in src/screens/base.ts falls back to `drawTile`. Paint them from the existing sprites with PixelLab `edit_image_pixen` (1 generation each) so the building stays the same, then add the ids to `PAINTED` in tests/campart-assets.test.ts.

## Tried and ruled out
New 16 px tiles, props and items from PixelLab: art-src/pixellab/README.md records rejected results at that size.
`create_character` standard mode with a style reference: PixelLab help says only v3 or pro modes accept one, and character state edits cost 10 generations each.

## Watch out
PixelLab costs and trial access come from its help tool (`search_help`) on 2026-11-30, not from test generations.
In the code: scripts/figures-lib.mjs throws unless the combined width of all figure views is exactly 16 px, so new role figures must fit the same box.
