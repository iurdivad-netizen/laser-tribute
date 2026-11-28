---
title: "The title screen resume button names the saved game and mission, like the story button does"
author: Rui
date: 2026-11-28
branch: art/painted-title
cost: { minutes: 16, tokens: 187768 }
id: l-0ebeb591
scope: repo
status: active
src: agent
touches:
  - README.md
  - art-src/title/README.md
  - art-src/title/title_backdrop.png
  - docs/superpowers/plans/2026-11-28-title-art.md
  - docs/superpowers/specs/2026-11-28-laser-tribute-title-art-design.md
  - package.json
  - scripts/build-title-art.d.mts
  - scripts/build-title-art.mjs
  - src/app.ts
  - src/art/title.generated.ts
---

## Decided
The button that resumes a saved campaign or tutorial reads as the mode and mission (for example CAMPAIGN: MISSION 4 OF 10) instead of the word CONTINUE. The user asked for it to show what it continues, the way the story button shows its day and regions held. The line above it keeps only soldiers and credits, so nothing is lost or repeated.

## Tried and ruled out
- Button only, with no line above it: closest to the story button, but soldiers and credits would leave the title screen.
- Keeping the word CONTINUE plus the mode on the button, with the mission on the line above: the button would not show how far the save got.

## Watch out
The label only just fits the button: the longest one is CAMPAIGN: MISSION 10 OF 10, and anything longer overflows. The key hint still says ENTER CONTINUE and refers to this button.

In the code: `continueLabel` and `titleSummary` in `src/screens/title.ts`, width checked against `TITLE.cont.w` in `tests/title.test.ts`.
