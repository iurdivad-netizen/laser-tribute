---
title: "The game's sound is baked audio files made by our own script, not live beeps"
author: Rui
date: 2026-12-25
branch: feat/audio-aaa
cost: { minutes: 1, tokens: 2850 }
id: l-24149009
scope: repo
status: active
src: agent
touches:
  - src/audio/sound.ts
  - src/audio/music.ts
---

## Decided
All effects and music are synthesised offline by code in this repo and shipped as MP3 files that the game plays. Nothing is downloaded or licensed. Live oscillators could not sound real: a classifier that separates recordings from synthesis scored nearly every old effect about 0, and most new ones score well above half.

Each sound that repeats has several takes, never the same one twice running. Fights out of sight are muffled. A fight's music starts at the opening of a section, a different one each time.

## Tried and ruled out
- Distinct room echoes: they turn every hit into a snare roll. The early echoes have to be smeared.
- Footsteps as one loud burst in a big room: they read as gunshots. Quiet heel, grit and toe taps work.
- Four other helicopter recipes: none beat the one in use.
- Keeping all music decoded: about 25 MB a track, so only the last two stay decoded.

## Watch out
- MP3 blurs the ends of a file, so each loop's file has a quarter second of its other end on both sides, and the game loops inside that.
- Loop lengths are shared by the script and the game. After a tempo change, bake again.
- If a track cannot be loaded, the last one keeps playing.
- The scores are a guide. The classifier is weak on footsteps, and Rui's ears decide.

In the code: `npm run audio [names]` (needs ffmpeg) runs `scripts/build-audio.mjs`; recipes in `scripts/audio/sfx.mjs` and `scripts/audio/music.mjs`; `src/audio/loops.ts`, `src/audio/bank.ts`, `src/audio/sound.ts`, `src/audio/music.ts`.
