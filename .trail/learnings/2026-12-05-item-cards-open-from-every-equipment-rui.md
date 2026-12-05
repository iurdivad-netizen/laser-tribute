---
title: "Item cards open from every equipment screen, and outside the story Escape only closes the card"
author: Rui
date: 2026-12-05
branch: master
cost: { minutes: 22, tokens: 64484 }
id: l-5b91f905
scope: repo
status: active
src: agent
touches:
  - src/app.ts
  - tests/iteminfoapp.test.ts
  - src/screens/squad.ts
  - tests/facescreens.test.ts
---

## Decided
The ? item cards now open on the tutorial and campaign equipment screens as well as in story fights. With no story the card ends with the item's base price instead of market price and research status. Outside the story, Escape on the equipment screen only closes an open card; with no card open it still does nothing there, because those screens have no back step to go to.

## Tried and ruled out
Testing by setting the app's story to null inside a story setup: replaced by starting a real tutorial and a real campaign from the title buttons, which land straight on the equipment screen.

## Watch out
The ? buttons push the row labels 6 px right, so "SPARE CLIPS" touches its minus button and "GRENADES" sits close to its ?. This was already the case on the story screen; it was not fixed here.

In the code: src/app.ts equipmentView (infoButtons: true in the non-story branch), the 'equipment' click case (equipmentInfoHit, closeInfo no longer story-only), the 'equipment' key case (Escape closes cardItem), drawScreen (itemCard(this.cardItem, this.story) with story null). Test: tests/iteminfoapp.test.ts, it.each over TITLE.tutorial and TITLE.campaign.
