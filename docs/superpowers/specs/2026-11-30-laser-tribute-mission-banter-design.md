# Soldiers talk after a mission (design)

## Why

After a mission the soldiers should talk about it: make jokes, react to what happened (shots, hits and misses, kills,
wounds, close calls) and sometimes question the player as Commander.

## Goals

- Story mode: after the result card, a short exchange between soldiers about the mission just played.
- The lines react to what really happened.
- Some exchanges doubt the Commander; the record (wins or losses in a row) changes which ones come up.
- The same exchange does not come back while an unheard one still fits.

## Non-goals

- No Tutorial or Campaign banter in this step.
- No choices, no effect on credits, balance, enemy AI or mission generation.
- No new art or sound. No voice. No runtime text generation.
- No personality types for hired soldiers. Hires use the shared exchanges. (Types can come later.)

## Anti-goals

- Banter that gets in the way: one press on SKIP (or Esc) ends all of it.
- A joke about a soldier who has just died.
- Banter that invents events which did not happen.

## Approaches

1. **Short hand-written exchanges of 2 to 3 lines (chosen by Rui).** Setup and comeback, each tied to a trigger.
   Funny and testable. Needs more writing and repeats eventually.
2. Single tagged lines, one per soldier. Cheaper, more combinations, but reads like a list.
3. Text generated at runtime. Endless, but needs network, key and cost, and cannot be tested.

## What the game records

New: a per-soldier tally for the mission in progress, built from the game events as they are applied (the player's turn,
reaction shots and the enemy turn all pass through `Controller.run`). A pure function in `src/core` does the counting.

| Count | From |
|---|---|
| shots, hits | each `shot` event by that soldier (each bullet of a burst counts) |
| squad damage | `grenade` hits on another soldier of the same side |
| damage taken | any `shot`, `stab`, `grenade` or `burned` damage to that soldier, healed or not |

Kills, end HP, survival and turns are read from the finished mission state. A running mission is not saved, so the
tally is not saved either.

## Triggers

Highest first. "Subject" is the soldier the exchange is about. "Big" ones may be followed by a second exchange.

| Trigger | Holds when | Tone | Big |
|---|---|---|---|
| defeat | mission lost (the whole squad went down) | serious, doubts the Commander | no |
| fallen | won, and a hired soldier died for good | quiet, no jokes | no |
| recovered | a soldier went down and the hospital brought them back | relieved, dry | yes |
| friendly-fire | grenade damage to a squadmate who survived | joke | yes |
| close-call | a survivor ends with 25% HP or less | joke | yes |
| whiff | 4 or more shots, hit rate 25% or less | joke | no |
| hog | 3 or more kills and more than half the squad's kills | joke | no |
| untouched | won, no deployed soldier took any damage | joke at the Commander | no |
| sharp | 4 or more shots, hit rate 75% or more | praise, teasing | no |
| long | 20 turns or more | joke at the Commander | no |
| losing | 2 or more losses in a row | open doubt | no |
| winning | 3 or more wins in a row | grudging respect | no |
| any | always | small talk | no |

`losing` can only follow `defeat` in the same stop, so it applies as the second exchange after a repeated defeat.

- Subject: recovered, the one brought back; friendly-fire, the thrower (the other speaker is the one hit);
  close-call, the lowest share of HP; whiff, the most shots; hog, that soldier; sharp, the highest hit rate. Ties go to
  squad order. The rest have no subject.
- One exchange per mission. A second one only when the first is big (the next trigger that holds), or for `losing` after
  `defeat`.
- `defeat` and `fallen` are exclusive otherwise: no other trigger plays with them.
- When one of the four originals dies, there is no `fallen` exchange: the existing memorial scene covers it, and no
  joke exchange plays either.
- No banter when the story has just been won or lost: the ending scene takes over.

## Who speaks

- After a win: surviving deployed soldiers, including those recovered wounded.
- After a defeat: soldiers who stayed in the barracks.
- Loaned mercenaries never speak and are never the subject. Their kills still count in the squad total.
- An exchange has one or two speakers. With only one soldier able to speak, only one-speaker exchanges qualify;
  `defeat`, `fallen` and `any` each need at least one. With nobody, there is no banter.
- An exchange may require a named original (Alvarez: dry leader, Brandt: blunt, Chen: wry, Dubois: young and hopeful),
  as subject or reply. Other exchanges work for anyone.

## Choosing and remembering

- For a trigger, pick among unheard exchanges whose speakers are available. If a trigger has none unheard, move to the
  next trigger that holds. If every fitting exchange is heard, replay the one heard longest ago.
- The pick is deterministic from the world seed and day.
- `World` gains `heard: string[]` (oldest first, no duplicates) and `streak: number` (positive: wins in a row,
  negative: losses). `resolve` updates `streak` and keeps its signature. The story save becomes version 5; older saves
  load with an empty list and 0. A win sets `streak` to 1 or adds 1 to a positive one; a loss does the same
  downwards. The loader drops unknown ids from `heard`, so removing a line never breaks a save.

## Showing it

Result card, then banter, then any pending story scene, then the planet map.

- Reuse the scene screen: portrait, name, line, `CLICK OR SPACE`, SKIP. Camp backdrop. No new sound.
- Banter does not count toward the limit of three story scenes per stop.
- Banter ids go into `heard`, never into `seen`: the save loader rejects unknown ids in `seen`.
- Today a speaker is one of the originals or `RECRUIT`. It must show a hired soldier's own name and face.
- Exchanges are marked heard and saved when they start. A reload during banter drops it.
- If story scenes are switched off in the app, banter is off too.

## Writing

- About 3 exchanges per trigger (about 40 in all), in `src/core`, as plain data. Slots: subject name, other name,
  fallen name, shots, hits, kills, HP and turns.
- Each line fits 2 rows of the text box with the longest name, and uses only characters the font has.
- Tone as in the story spine: grounded, dry humour, never parody.
- **Rui reviews all the text before it is built into tests.**

Samples:

> BRANDT: Eleven shots, Chen. One hit.
> CHEN: The other ten were warnings.

> DUBOIS: I had 2 HP left. Two!
> ALVAREZ: Then you had one to spare.

> BRANDT: Commander. That grenade. Whose side are we on?

## Tests

- Tally: counts from a hand-made event list, including a burst and a grenade hitting a squadmate.
- Choice: each trigger fires from a small mission result; priority, big pairs, the one-speaker and nobody cases; no
  repeat while unheard ones fit.
- Every exchange: fits the box, supported characters, unique id, enough one-speaker ones.
- Save: version 5 round trip, version 4 loads with defaults, a `heard` or `streak` of the wrong type rejected, unknown ids dropped.
- App flow: result, banter, story scene, planet; SKIP; no banter after the story ends.
- The headless story bot still runs unchanged.

## Left to the builder

File and function names, the exact data shape, and how the app queues banter before the story scenes.
