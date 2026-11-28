---
title: "The title screen puts the saved game's details on its continue buttons, campaign and story in two columns"
author: Rui
date: 2026-11-28
branch: ui/continue-label
cost: { minutes: 21, tokens: 239211 }
id: l-c7ac9fdb
scope: repo
status: active
replaces: l-0ebeb591
src: agent
touches:
  - src/screens/title.ts
  - tests/title.test.ts
  - src/app.ts
  - tests/storyapp.test.ts
---

## Decided
Each mode has its own column: a continue button above its new-game button (campaign left, story right), tutorial centred below. A continue button carries three lines (what it resumes, how far, what it holds) and shows only when that save exists. The dark summary strip is gone. The user rejected the one-line resume label with a separate dark info line as not good enough, and asked for a "new story" button to match "new campaign" while keeping both continue buttons.

A new story over a saved one needs two presses, and the old save stays until a difficulty is picked, so backing out loses nothing. Campaign and tutorial still clear their save on the second press.

## Tried and ruled out
- One-line resume label plus a dark strip with soldiers and credits: the user did not like the strip.
- The S key was left as it was (continue the story, else choose a difficulty), so it never starts over a saved story.

## Watch out
Hit testing needs to know whether each save exists, so a hidden continue button cannot be clicked. Buttons need a gap of at least 12 because touch widens each by 5. The replace-save warning only just fits a 156 px button.

In the code: `TITLE`, `titleHit`, `continueLines`, `storyLines` in `src/screens/title.ts`; `pressNewStory`, `pressStory`, `arm` in `src/app.ts`; `tests/title.test.ts`, `tests/storyapp.test.ts`.
