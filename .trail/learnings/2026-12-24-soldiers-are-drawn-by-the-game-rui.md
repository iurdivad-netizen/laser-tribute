---
title: "Soldiers are drawn by the game from small 3D models, not from pictures"
author: Rui
date: 2026-12-24
branch: art/soldiers-aaa
cost: { minutes: 112, tokens: 1379823 }
id: l-2ec58fee
scope: repo
status: active
src: agent
touches:
  - art-src/pixellab/README.md
  - art-src/pixellab/broodwarden.png
---

## Decided
Each soldier is a small jointed 3D model with his gear and gun, turned into pixel art while the game runs and kept once drawn. This gives eight true facings, both hands on the gun, and real frames for walking, aiming, firing, throwing, stabbing and falling, for every look and every weapon, without drawing thousands of pictures.
In the code: `src/art/soldier.ts` (looks, guns, stances), `src/art/model.ts` (renderer), `src/art/figure.ts` (frames and cache). A new look or gun is one entry in `LOOKS` or `GUNS`.

## Tried and ruled out
- Stamping weapons and moving legs on 16 px pictures from an image generator: the gun never sat in the hands, west was a mirror of east, and every action needed its own art per soldier and weapon.
- Rendering at three times the size: 40 ms per picture. Twice the size with the nearest parts first gives about 5 ms and the same look.
- The old red splash on death: ugly under the new fall. The pool of blood now spreads from the body.

## Watch out
- Pictures are wider (48) than a tile, so a click counts only in the soldier's own tile columns.
- Heads reach over the map's top row, so the camera keeps three quarters of a tile free above it.
- A gun much longer than the sniper rifle runs off the picture; `tests/figure.test.ts` catches it.
- The first time a pose is seen it costs about 5 ms on a PC. Phone speed was not measured.
