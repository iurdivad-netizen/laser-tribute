# Building level looks - design (2026-12-03)

## Why

Rui (2026-12-03): base buildings should look a little different, a little bigger or better, as their research upgrades
level them up. Today every level shows the same sprite and the same card picture.

## Decided with Rui

- Show the level on the **base map** (the building sprite) and in the **Lab** (upgrade rows and cards), and so in the
  building's INFO box too.
- Make the new looks by **editing the current sprites in Gemini** (driven by Claude in Rui's Chrome; Rui downloads the
  results, as with all Gemini images). Gemini has no daily cap; a stop is "server busy", so wait and retry.
- Include **busy versions** for levelled buildings that have a busy look (lab, hospital, training).

## Approaches considered

1. Gemini edits of the current sprite, one level from the one below (picked: keeps the building recognisable).
2. Add-ons drawn in code over the current sprite (sandbags, lights, antenna): free but looks pasted on.
3. Perchance or new PixelLab images: Perchance cannot keep one building the same across images; PixelLab has 0 credits.

## Looks per level

Research levels (`levelsOf`): beds 0-3, labs 0-2, armory 0-2, hospital 0-2, training 0-3, contracts 0-3.
Every upgrade changes the look, so a level always has its own sprite:

| Building | Level 0 | New level sprites | New busy sprites |
|---|---|---|---|
| Barracks (beds) | `barracks` | I, II, III | none (no busy look) |
| Lab (labs) | `lab_idle` / `lab_busy` | I, II | I, II |
| Armory (armory) | `market` | I, II | none |
| Hospital | `hospital_plot`; I is `hospital_built` / `hospital_busy` | II | II |
| Training | `training_plot`; I is `training_built` / `training_busy` | II, III | II, III |
| Supply contracts | no building | none | none |

That is 10 level sprites and 5 busy sprites (15 Gemini edits). The proposal shown to Rui counted 7 + 4, leaving
Barracks I, Labs I and Armory I unchanged; ruled: Rui asked for a change at every upgrade, so those three get a look too.

Each new sprite is edited from the one a level below (busy ones from their own level's sprite, with the prompt the
PixelLab busy edits used), same size (120 x 72; training 64 x 64), same high top-down view, palette and outline.

## In the game

- Base map: the building shows the sprite for its current level, the busy one while in use.
- Lab rows and upgrade cards: an upgrade shows the building as it will be after that upgrade (Barracks II shows the
  level II barracks). Cards are rebuilt from the sprites with the existing compositing step, no generation.
- INFO box: the building at its current level.
- Supply contracts keep their one picture.

## Left to the builder

Id names, file layout, how Gemini's large opaque output is cut back to a transparent sprite (green background,
downscale, key out, colour reduction like the camp art), and which Gemini result to keep per edit.
