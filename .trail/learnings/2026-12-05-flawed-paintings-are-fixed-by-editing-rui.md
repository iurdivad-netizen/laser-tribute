---
title: "Flawed paintings are fixed by editing the current picture in Gemini, then captured from its full-size view"
author: Rui
date: 2026-12-05
branch: art/gemini-flaw-fixes
cost: { minutes: 29, tokens: 150646 }
id: l-10b506b5
scope: repo
status: active
src: agent
touches:
  - src/screens/titleart.ts
  - tests/titleart.test.ts
  - art-src/comic/comic_flight.png
  - art-src/comic/comic_run.png
  - art-src/title/story_memorial.png
  - art-src/title/story_victory.png
  - art-src/title/story_defeat.png
  - art-src/title/title_backdrop.png
---

## Decided
On 2026-12-05 Rui chose to fix the kept flaws of six pictures with Gemini edits rather than new generations: the comic flight (helicopter cut off) and run (boxy block) panels, the memorial gravestones' lettering, and the castle-like fortresses of the defeat, victory and title paintings. Each edit uploads the current picture and asks for one change while keeping framing, colours and style. Rui let Claude capture the results from Gemini's full-size image view (a screen capture, not a download). The pixelfx battle effects and stab/throw poses were offered and left for later.

## Tried and ruled out
Typing the prompt via the textbox ref after an upload sometimes does nothing: click the visible prompt box by coordinate instead. Clicking "Upload files" opens a native picker: upload straight to the hidden file input instead.

## Watch out
Gemini moves the scene a little even when told to keep it (memorial, title mesa and horizon). A changed painting needs new EDGES colours (mean of its top and bottom rows) and, for the title backdrop, the hard-coded colours in its test. `npm run art` rewrites unrelated generated files with only line-ending changes; restore them before committing.

In the code: scale the source up first (6x comic, 2x paintings, nearest), upload with file_upload to the hidden `file-input` in the prompt's uploads area, click the result image to open the lightbox, read its rect with JS (viewport 1920 vs screenshot frame 1519, factor 0.791), zoom-capture with save_to_disk. Convert: crop to the target ratio, Lanczos to 152x168 or 640x400, FASTOCTREE palette 128 (comic) or 256 (paintings). src/screens/titleart.ts EDGES; tests/titleart.test.ts edge colours.
