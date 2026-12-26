---
title: "Story fights allow one creature per 4 enemy soldiers; count ids in 'e', not side 'enemy'"
author: Rui
date: 2026-12-26
branch: creatures-per-soldiers
cost: { minutes: 12, tokens: 335172 }
id: l-6deb877a
scope: repo
status: active
src: agent
touches:
  - src/core/creatures.ts
  - src/core/config.ts
---

## Decided
Rui chose a limit proportional to the enemies (2026-12-26): one creature per 4 soldiers, at least 1, at most 3, in story mode only. It replaces the fixed one-creature idea in the earlier note on creatures. In the simulator the careful bot finished 16 of 18 Standard stories, against 11 before.

## Watch out
- Generators and captives have side 'enemy' too. Counting by side gave regions 12 and 16 one soldier too many.
- Garrisons grow, so the limit in a region grows with them.
- The campaign keeps 3: it was never measured.

In the code: `mostHybrids` in `src/core/creatures.ts`, `CREATURES.perSoldiers` in `src/core/config.ts`.
