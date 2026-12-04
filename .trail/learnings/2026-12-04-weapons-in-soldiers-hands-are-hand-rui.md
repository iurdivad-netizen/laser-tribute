---
title: "Weapons in soldiers' hands are hand-drawn pixel stamps, not generated art"
author: Rui
date: 2026-12-04
branch: feat/weapon-stamps
cost: { minutes: 18, tokens: 277933 }
id: l-642c8cf7
scope: repo
status: active
src: agent
touches:
  - docs/superpowers/specs/2026-12-04-weapon-stamps-design.md
  - docs/superpowers/specs/2026-12-04-weapon-stamps-preview.png
  - src/art/figure.ts
  - tests/figure.test.ts
  - tests/newweaponsart.test.ts
---

## Decided
Each weapon gets a small hand-drawn character grid per view, placed on the hands; west facings stay mirrors. Rui picked this on 2026-12-04 over PixelLab item art and Gemini, because a weapon is only about 3-12 pixels on the figure and generated art would shrink to mush and need redrawing anyway.

## Tried and ruled out
A dark gun-metal (#3f444c) vanished against the dark blue uniforms and the figure outline at game size; mid grey #7d848e and a lighter brown stock #9a6232 read.

## Watch out
Weapon tests find weapon pixels by comparing against the bare body, so a stamp colour equal to a body palette colour would hide pixels from them. To eyeball stamps, a throwaway vitest that writes a PNG with node zlib works (no PNG library in the repo).

In the code: `WEAPON_STAMPS` and `WEAPON_AT` in src/art/figure.ts; chars `.` `d` `m` `s` `*`; `hand` cell sits at WEAPON_AT; tests/figure.test.ts, tests/newweaponsart.test.ts.
