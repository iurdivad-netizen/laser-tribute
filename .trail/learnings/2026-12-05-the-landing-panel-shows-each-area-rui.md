---
title: "The landing panel shows each area's own ground, matching the arrival view before it"
author: Rui
date: 2026-12-05
branch: art/comic-arrival-restyle
cost: { minutes: 46, tokens: 196581 }
id: l-726832b0
scope: repo
status: active
src: agent
touches:
  - art-src/comic/README.md
  - art-src/comic/comic_flight.png
  - art-src/comic/comic_run.png
  - art-src/title/README.md
  - art-src/title/story_defeat.png
  - art-src/title/story_memorial.png
  - art-src/title/story_victory.png
  - art-src/title/title_backdrop.png
  - src/art/comic.generated.ts
  - src/art/title.generated.ts
---

## Decided
On 2026-12-05 Rui asked for the comic's landing panel (panel 5) to match the arrival view (panel 4) of the same area, so it became one picture per planet map area instead of one shared picture. Both panels were redrawn in Gemini in the style of the other comic panels.

## Tried and ruled out
Using an older panel (takeoff) as the style picture for the arrival restyle came out too dark and soft. A follow-up asking for chunkier pixels, brighter dusk light and the sky band fixed it. After that, each new picture used the first good result as its style picture, so the set stayed alike.

## Watch out
Gemini sometimes changes only the foreground and keeps the old distance (west and east landings kept the south crater plain far away). Chrome screen captures time out while the Chrome window is minimised; ask Rui to restore the window.

In the code: `panelArt` in src/screens/comic.ts picks `comic_deploy_<area>`; ids in COMIC_ART_IDS and scripts/build-comic-art.mjs; pictures in art-src/comic/, process in its README.
