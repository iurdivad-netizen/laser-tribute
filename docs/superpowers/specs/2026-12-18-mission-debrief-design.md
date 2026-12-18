# Squad debrief after a won mission

## Intent
A won mission ends on a small text card. Replace it with a screen that shows the squad: who came back, who did what, who did not.

## Approaches
- **A. Squad debrief (chosen by Rui):** the soldiers stand in a row with name, kills and promotion, built from art already in the game.
- B. Extraction comic panel, then the old card: cheap, says nothing about the squad.
- C. Animate the old card: smallest change, smallest payoff.

## Design
- Shown when a mission is **won**, in campaign, story and tutorial. A lost mission keeps the current card (my call).
- Backdrop: the existing `story_victory` painting, darkened (my call).
- Heading `MISSION COMPLETE` and the mission name, as now.
- One column per deployed soldier (1 to 4): the soldier's painted face (bandaged when hurt, darkened when fallen), name, kills this mission, and `PROMOTED <rank>` when earned.
- A fallen soldier's face is darkened with `FALLEN` under the name.
- One summary line: enemies down of total, turns. Then loot, the next mission budget, and the story's pay, sold and lost lines, as the card shows now.
- `CONTINUE (Enter)` does what it does today.

## Not doing
Count-up animation, rating or score, new art, sound changes.

## Done when
A won mission shows the debrief in all three modes, a lost one looks as before, `tsc` and tests pass, and it has been looked at in the browser at desktop and 375 px widths.
