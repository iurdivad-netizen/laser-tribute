---
title: "Drawn pictures are kept up to a limit, because each small canvas costs far more memory than its pixels"
author: Rui
date: 2026-12-25
branch: fix/picture-memory
cost: { minutes: 53, tokens: 215600 }
id: l-1d211188
scope: repo
status: active
src: agent
touches:
  - package.json
  - scripts/audio/dsp.mjs
  - scripts/audio/music.mjs
  - scripts/audio/sfx.mjs
  - scripts/build-audio.mjs
  - src/audio/bank.ts
  - src/audio/effects.ts
  - src/audio/files/action.mp3
  - src/audio/files/alert-1.mp3
  - src/audio/files/arrival-1.mp3
---

## Decided
The game keeps the 600 most recently used pictures and drops the oldest. A fight shows about 300. Memory then levels off at 365 to 409 MB for the page over 32 story missions; before, it rose from 309 to 483 MB over about 35 and was still climbing.
In the code: `KEPT_PICTURES` and `drawImage` in src/art/atlas.ts.

## Tried and ruled out
- Judging memory by pixel size or by the JavaScript heap: 2,100 pictures looked like 11 MB, while 4,000 test canvases of 48x44 added about 300 MB to the browser process (some 70 KB each, not 8 KB).
- Making the canvases another way (putImageData, transferToImageBitmap, willReadFrequently): each still cost about 64 KB or more. putImageData bakes about five times faster, which may help first-draw hitches on a phone.

## Watch out
- Measured in Chrome's engine on Windows, in a development build; not on a phone or Safari.
- The pixel arrays behind the pictures (src/art/figure.ts, src/art/creatures.ts, src/art/corpse.ts) are still kept for good, roughly 8 KB each by estimate.
- Decoded sound is the largest fixed part: about 68 MB for the effects and 46 MB for two music tracks.
