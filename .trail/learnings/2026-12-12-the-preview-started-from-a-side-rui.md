---
title: "The preview started from a side working copy still shows the main copy, so load the changed screen by its folder path"
author: Rui
date: 2026-12-12
branch: master
cost: { minutes: 1, tokens: 925 }
id: l-2280e7d2
scope: repo
status: active
src: agent
---

## Decided
To check a screen changed in a git worktree, import the modules from the worktree folder, because the preview served the main checkout's source, so `/src/...` showed the old code.
In the code: import `/.claude/worktrees/<name>/src/screens/basepanels.ts` in the running page, then call `drawPanel` on an overlay canvas sized from `VIEW`, because that leaves the saved story untouched.

## Tried and ruled out
Importing `/src/...` from the page, because the loaded `world.ts` did not contain the new `maxHpOf`.

## Watch out
Check the loaded source contains your change before trusting a screenshot, because the stale copy draws without any error.
