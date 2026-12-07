# Battle effects (pixelfx)

The shot effects, the grenade blasts and the flames on a burning tile are rendered from [pixelfx](https://github.com/patch-gg/pixelfx)
(MIT, Patch and Hugo Duprez) by `scripts/bake-fire-fx.mjs`, which writes these sheets and `src/art/firefx.generated.ts`.
The game draws them in `src/render/firefx.ts` and `src/render/effects.ts` (2026-12-05).

| Sheet | pixelfx effect | Plays | When |
|---|---|---|---|
| `muzzle_e`, `_se`, `_s`, `_ne`, `_n` | `projectiles/muzzle-pistol` | 0.3 s | every shot, at the shooter, turned to the nearest heading |
| `hit_e` | `impacts/hit-spark` | 0.3 s | a hit, on the target |
| `miss_e` | `impacts/bullet-impact` | 0.3 s | a miss, where the shot lands |
| `crit_e` | `impacts/crit-hit` | 0.3 s | a critical hit, on the target, instead of the hit spark |
| `frag_e` | `explosions/grenade`, from the blow (1.62 s in) | 0.6 s | a frag grenade |
| `incendiary_e` | `explosions/small-explosion`, `size` 0.8 | 0.6 s | an incendiary grenade |
| `flashbang_e` | `impacts/crit-hit` in pale white colours | 0.33 s | a flashbang, with the white tile flash it had before |
| `smokepop_e` | `explosions/smoke-bomb`, from the pop (0.95 s in) | 0.73 s | a smoke grenade, before its smoke tiles |
| `stab_e`, `_se`, `_s`, `_ne`, `_n` | `melee/thrust`, `reach` 18, anchored on its hand | 0.3 s | a knife stab, from the stabber's chest towards the target, turned to the nearest heading; replaces the code-made slash |
| `footstep_e` | `scripts/pixelfx/footstep-dust.js`, written for this game | 0.4 s | every walking step the player can see, on the floor of the tile it leaves |
| `lob_e` | `scripts/pixelfx/grenade-spin.js`, written for this game | 0.5 s loop | a thrown grenade, moved along its arc for 0.3 s; the blast follows |
| `burning_e` | `fire/campfire` at half size, logs in ember colours | 3 s loop | every burning tile, each a little out of step |

Shot effects are drawn with their floor 8 px under the point they happen at (the chest height shots fly at), at 30
frames a second; blasts stand on the middle of the tile the grenade lands on, at 15 frames a second; the burning loop
stands on the bottom of its tile at 8. Each one-off effect is cut short so it never holds up the turn, and the game
fades a shot effect's last third. The grenade and smoke bomb roll before they go off, so their point is put on the
middle of the flash (`centre`). The fire loop is halved in size, keeping the brightest pixel of each 2 x 2 block, so a
tile's flames stand about two tiles tall instead of a bonfire's six. Sheets keep 5 bits a colour channel and 16 alpha
levels to stay small (about 492 KB in all). Only the muzzle flash and the stab are
turned with the shot; the hits face east so their sparks fall to the floor, and the game mirrors every sheet for shots
to the west. The stab slash and the smoke over smoke tiles are still the code-made sprites in `src/art/sprites.ts`, as are the old
fire sprites, which a burning tile shows until its sheet has decoded.

## Remaking them

```powershell
node scripts/bake-fire-fx.mjs <path to a pixelfx checkout>
```

Effects, options and play lengths are `FIRE_FX` in the script. `lob` is also our own (`grenade-spin.js`). pixelfx has no footstep, so `footstep` is an effect of our own, `scripts/pixelfx/footstep-dust.js` (a `local` entry; the script points its `'pixelfx-core'` import at the checkout). `tests/firefx.test.ts` checks the sheet list, that shot effects
stay at 0.3 s or less (an impact starts when the streak lands, about 0.1 s in) and blasts at 0.75 s, the loop, and the
total size.
