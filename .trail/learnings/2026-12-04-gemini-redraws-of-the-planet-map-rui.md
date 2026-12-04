---
title: "Gemini redraws of the planet map markers and place pictures were dropped: no gain at game size"
author: Rui
date: 2026-12-04
branch: master
id: l-f6be9cd4
scope: repo
status: active
src: agent
touches:
  - README.md
---

## Decided
On 2026-12-04 Rui dropped all Gemini redraws of the planet map art: the 8 small markers (outposts, settlements, wilds, landing ship) and the 4 place pictures. The current PixelLab art stays.

## Tried and ruled out
- Markers (20x20, ship 24x24): Gemini redrew them as chunky pixel art from the old icons enlarged on green. Shrunk by sampling one colour per pixel cell, they came out about the same or worse: the empty crate on the picked-over wilds became a round pot, and the ship lost its green light.
- Place pictures (116x80): Gemini edits had more detail, but cropped to 116:80, Lanczos-shrunk and reduced to 64 colours they looked almost the same as the current ones. Only the outpost improved (a warm sunset sky that matches the settlement and wilds); Rui still dropped it.

## Watch out
AI redraws pay off only where the game shows enough pixels for the new detail, or where a simple boxy shape gains clearer shading (the Concrete oil drum and barrier props did). Icons of 24 px or less and pictures of about 116x80 gain little.

In the code: art-src/planet/ (README.md lists the current sources).
