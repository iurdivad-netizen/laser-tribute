# Going to the mission: a comic page

## Why

Pressing START drops the player straight onto the map. A short comic of the trip there makes the move from the
equipment screen to the mission feel like an event.

## Goals

- One comic page with five panels, shown after START and before the mission:
  1. the squad running to the chopper
  2. the chopper taking off
  3. the flight to the destination
  4. arrival: the location seen from above, painted like its area of the planet map
  5. landing and deployment
- Placeholder pictures in our own pixel art now, each replaceable later by a PixelLab picture with no code change.

## Non-goals

- No PixelLab generations in this step.
- No animation, no new sound or music, no choices.
- No real map in panel 4: it is a painted place, so it shows nothing true about walls, enemies or items.
- No change to the mission, its fog, saves or balance.

## Anti-goals

- A page that gets in the way of a player who wants to fight: it must be skippable in one action.
- A rebuild of the placeholders that overwrites a PixelLab picture.

## Page

Menu space is 480 x 400. A heading names the destination (the region in story mode, the map and mission number
otherwise). Each panel has a one-word or two-word caption.

```
  OUTPOST, MISSION 1 OF 3
+---------+---------+---------+
| 1       | 2       | 3       |   152 x 168 each
| BOARD   | LIFT OFF| EN ROUTE|
+---------+----+----+---------+
| 4            | 5            |   232 x 168 each
| TARGET       | DEPLOY       |
+--------------+--------------+
  CLICK OR SPACE            SKIP
```

- The page opens with panel 1. Each click, tap, Space or Enter adds the next panel; panels not yet reached are empty
  frames.
- With all five shown, the next click, tap, Space or Enter starts the mission.
- SKIP or Esc starts the mission at once.
- It plays before every mission in all three modes, replays included.
- A missing or not yet loaded picture leaves a dark panel with its caption; the page still works.

## Pictures

| File in `art-src/comic/` | Panel | Size |
|---|---|---|
| `comic_run.png` | 1 | 152 x 168 |
| `comic_takeoff.png` | 2 | 152 x 168 |
| `comic_flight.png` | 3 | 152 x 168 |
| `comic_arrival_south.png`, `_west`, `_centre`, `_east`, `_north` | 4 | 232 x 168 |
| `comic_deploy.png` | 5 | 232 x 168 |

Nine files. Panel 5 is the same for every mission; painting it per area would add four pictures.

A script draws the placeholders as chunky pixel art and writes these PNG files. It leaves an existing file alone unless
that file is named on its command line. A second script bakes the folder into the game, as the title and camp art do.
Replacing a placeholder means saving the PixelLab PNG over it and running the bake. All nine PixelLab pictures cost 9
generations by the price of the earlier paintings (1 left on 2026-11-30, refilling 5 a night).

## Panel 4: planet areas

The planet map backdrop (`art-src/planet/backdrop.png`) is painted in five areas. Each gets one view from above, in the
same ground and colours. The wording for each area is in the backdrop prompt in `art-src/planet/README.md`.

| Area | Looks like | Region ids (`src/core/world/planet.ts`) |
|---|---|---|
| south | brown cratered flats | 0, 1, 2, 3, 6, 7 |
| west | olive marsh, winding water, dry steppe | 5, 10, 11, 15, 16, 20, 21, 26, 28 |
| centre | pale salt flats | 8, 12, 17 |
| east | rusty rocky wasteland with scrap | 4, 9, 13, 14, 19, 27, 29 |
| north | dark burnt highlands | 18, 22, 23, 24, 25 |

The list is fixed, read by eye from region positions on the backdrop. Regions 3, 7, 8 and 18 sit on a border.

Campaign and tutorial have no planet map. Their mission shows the area of the lowest-numbered story region that fights
on the same map type: outpost, warehouse and compound south; bunker, factory and mine east; village centre; station,
fortress and citadel north.

## Approaches

Panel 4:

| | Approach | Trade-off |
|---|---|---|
| A | Overview drawn from the real map | True and free, but gives away the layout |
| B | Painted view, one per mission tile set | Matches the floors and walls fought on, no link to the planet map |
| C | Painted view, one per planet map area | Matches the place picked on the planet map, may not match the tiles. **Chosen by Rui** |

Placeholders:

| | Approach | Trade-off |
|---|---|---|
| A | Drawn by game code at run time | No files, but replacing one needs a code change |
| B | A script writes PNG files | A PixelLab file drops straight in. **My pick** |

## Calls to check

One page revealed panel by panel, shared panel 5, the captions, all three modes and replays are proposals, not things
Rui asked for. So is the area list for panel 4. Under the campaign rule, the west area shows only in story mode.

## Left to the builder

File and type names, how the new screen hooks into `startMission` and `startStoryMission`, how tests switch the page
off, and the look of the placeholders.
