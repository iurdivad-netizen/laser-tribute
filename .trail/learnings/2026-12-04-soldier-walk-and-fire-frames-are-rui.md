---
title: "Soldier walk and fire frames are made in code from the figure pixels, not drawn by an image tool"
author: Rui
date: 2026-12-04
branch: feat/soldier-anim
cost: { minutes: 6, tokens: 37894 }
id: l-424eb762
scope: repo
status: active
src: agent
touches:
  - src/render/effects.ts
  - tests/artrender.test.ts
---

## Decided
Rui picked code-made poses on 2026-12-04: two leg frames per view and a firing pose, built at runtime from the existing PixelLab figure pixels. No image generations needed, same style, works for every figure set.

## Tried and ruled out
PixelLab animate_character: nicer walk, but 5 free generations a day for many characters, and 48 px frames that must be squeezed to 16x32. Could later replace the squad's walk only. Gemini frames: about 15 images a day, downloaded by hand, cannot match tiny sprites.

## Watch out
In the code: src/render/effects.ts keeps each unit's last stride in a map, not by searching the effects list. draw() drops a finished step in the roughly 10 ms gap between walk steps (controller walk step 130 ms, move effect 120 ms), so searching the list resets the legs to the first frame. Unit tests that never call draw() miss this. A fire pose wins over a step. Click hit-testing keeps the standing figure.
