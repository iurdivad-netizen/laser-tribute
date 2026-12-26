---
title: "Weak sounds were fixed with layered noise, not better-tuned oscillators"
author: Rui
date: 2026-12-26
branch: master
cost: { minutes: 22, tokens: 113793 }
id: l-f13b7b83
scope: repo
status: active
src: agent
touches:
  - src/screens/scene.ts
  - tests/scenescreen.test.ts
  - scripts/audio/sfx.mjs
  - scripts/audio/music.mjs
---

## Decided
The lance, spitter, helicopter and mission-won fanfare were rebuilt from uneven noise, sparks, wet bursts and real-style percussion. The old ones leaned on steady tones and scored about 0.4 to 0.5 for sounding recorded; the new files score 0.85 to 0.94. The Citadel victory only went from 0.40 to 0.59 and is still the weakest. The door was measured, scored 0.75 to 0.85, and was left alone.

## Tried and ruled out
- A new model of single brass players: no better than the brass already here. A snare roll, kettledrum and clashed cymbals are what helped the mission-won fanfare.
- The lance as a struck wire alone: matched "laser" well but scored 0.03 for realness.
- A drier hall and louder percussion on the mission-won fanfare: worse.
- Taking the choir out of the victory piece: hardly any difference to realness.

## Watch out
- Scores move with the random seed, by 0.2 or more, so score the baked files and not the experiments.
- The scores are a guide. Rui's ears decide.

In the code: `scripts/audio/sfx.mjs`, `scripts/audio/music.mjs`; bake with `npm run audio lance spitter helicopter win victory`. When the earshot connector will not start, its command line works: `earshot realness`, `earshot match`.
