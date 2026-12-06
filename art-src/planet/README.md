# Planet map art

Painted with PixelLab (`create_image_pixen`, 1 generation each, the free plan's trial) on 2026-11-24 and processed with
Pillow (crop, colour reduction, soft stamp edges). The game bakes these PNGs into `src/art/planet.generated.ts` with
`npm run art`; file names are the art ids (see `PLANET_ART_IDS` in `src/screens/planetart.ts`).

Common settings: `view: high top-down`, no text. Emblems and stamps `no_background: true`.

| File | Size | Prompt (shortened) | PixelLab job id |
|---|---|---|---|
| `backdrop.png` | 330 x 372 (generated 332 x 372, 1 px cut from each side; 48 colours) | repainted 2026-11-28, full prompt below. high top-down, lineless, highly detailed, opaque | `37440ec6-0199-4e50-b484-a9697440061e` |
| `outpost_enemy.png` | 20 | enemy military outpost: grey watchtower and canvas tent with a red flag | `75128bbc-e60d-4d0a-8d66-388e4d65ef29` |
| `outpost_taken.png` | 20 | captured outpost: ruined stone walls with a green banner | `e76068f1-6044-46cd-ba04-d4694df95033` |
| `settlement_neutral.png` | 20 | tiny frontier village: three houses with orange clay roofs and a well (second attempt) | `74f153df-f01f-4254-b03c-1143dc63b2cf` |
| `settlement_allied.png` | 20 | thriving village: three houses with blue roofs, lit yellow windows, a blue flag (second attempt) | `1bb1eaa9-83d6-486b-8db1-7383ab78b9dd` |
| `wild_a.png` | 20 | wilderness: dry trees and rocks | `d2af9754-030e-48bf-92e2-641e42eafc81` |
| `wild_b.png` | 20 | wilderness: boulders and scrub | `e23733bd-6f2b-4bc4-b5b0-96ef5537a3d5` |
| `wild_visited.png` | 20 | picked-over wilderness: an empty open crate and a grey rock | `8ae3f3cc-86a1-46a9-be6b-e7832fe7e717` |
| `start_ship.png` | 24 | landed grey dropship with a green beacon | `5e04cd16-af11-46af-80a9-a3ad729f8eb9` |
| `citadel_enemy.png` | 32 | corporate fortress: dark tower, walled keep, red warning lights | `70602ebf-009e-4812-8f54-49042f5690f9` |
| `citadel_taken.png` | 32 | the same fortress with a large green banner | `e7a0ea0d-6954-4e95-9111-87fd5bbefa9d` |
| `stamp_scorch.png` | 48 | soft round patch of scorched black earth (edges softened and darkened after) | `e5ea3ce2-be76-4eba-9374-2dd86799cc23` |
| `stamp_cleared.png` | 48 | soft round patch of cleared green grass (edges softened, desaturated after) | `9f20ea77-9672-4b4b-9abb-96da4038950f` |
| `stamp_fields.png` | 48 | soft round patch of tilled fields (edges softened after) | `f7dbb17c-a54e-4517-abdb-ed132ffec775` |

Backdrop prompt, so the map matches the warm look of the title and base:

> seamless painted terrain map of a frontier colony world seen from high above, warm dusk light, earthy browns and burnt
> orange: cratered dusty flats in the south, olive marsh with winding water and dry steppe in the west, rusty brown rocky
> wasteland with scrap rubble in the east, pale sandy salt flats in the centre, dark burnt rock highlands in the north, one
> continuous landscape with areas blending softly, shaded ridges and rocks, no buildings, no roads, no text

A test keeps cold (blue) pixels under a tenth of the picture. The first backdrop (job
`7cceae52-2522-4c58-ab4d-f3f1bf1744b7`, in git history) had thick tan cell borders, ice white and purple.

Raw downloads: `GET https://api.pixellab.ai/mcp/images/<job id>/download`. The processing script (crop to 330 x 372, median-cut
to 48 colours for the backdrop and 24 for sprites with hard alpha, smoothstep alpha falloff on the stamps) was a one-off
Pillow script; to redo an asset, download the raw image again, apply the same steps, and run `npm run art`.

## Place pictures (2026-12-03)

The picture of the picked region in the side panel (`regionView` in `src/screens/planetart.ts`): the capital shows the
citadel, enemy ground the outpost (the captured outpost once the player holds it), neutral ground the settlement, and wild ground and the landing site the wilds.
`create_image_pixen`, 116 x 80, `view: side`, `outline: lineless`, `detail: medium detail`, opaque, 1 generation each
(trial daily bonus), one attempt each, used as downloaded. Every prompt starts "wide side view of", names `gritty
hand-painted pixel art, lineless`, dusk or night, muted browns and rust with a dim violet sky, and ends "No people, no
text, no logos".

| File | Shows | PixelLab job id |
|---|---|---|
| `view_outpost.png` | enemy-held outpost: concrete bunker with red slit windows, red flag, red warning lamps, guard tower, razor wire, sandbags (2026-12-04, see below) | `7c784eeb-1b29-42c0-930f-76f005e514ec` |
| `view_outpost_taken.png` | an outpost the player holds: blue prefab command building with lit windows, watchtower with a searchlight, radio mast, crates, chain-link fence (2026-12-04, see below) | `b16255f2-1634-43a2-842f-b5ed3d212c14` |
| `view_settlement.png` | a frontier village: prefab houses, water tower, windmill, fenced field | `bc9f4244-a133-4d9f-b974-b46f64b89033` |
| `view_wild.png` | empty badlands: mesas, spires, dust flats, a second moon | `30efcc6f-ff5e-4360-8aff-e69079909681` |
| `view_citadel.png` | a corporate fortress at night: walls, antenna tower, floodlights | `dccd0c47-dbc3-4828-8693-54bd9f5bd812` |

The first outpost (PixelLab job `aa03d221-8726-497e-ae2f-94da8585b1d6`) came out as an armoured vehicle by a fence. On
2026-12-03 Rui made a new one himself with another image generator (PixelLab trial used up, Gemini refusing more images
that day) from this prompt: wide side view of a small corporate military outpost on a dusty frontier plain at dusk, grey
prefab command building, steel watchtower with a searchlight, chain-link fence with razor wire, radio antenna, stacked
supply containers, canvas tent with a small red flag; buildings only, no vehicles; gritty hand-painted pixel art,
lineless, muted browns and rust with a dim violet sky; no people, no text, no logos. Of six 768 x 512 results the one
with the command building and watchtower filling the frame read best at panel size. It was centre-cropped to 116:80
(x 13 to 755), scaled to 116 x 80 with Lanczos and reduced to a 64-colour octree palette PNG.

On 2026-12-04 the outpost was redone with PixelLab so it matches the other three: the 2026-12-03 picture came from
another generator and looked blurry and colder beside them. Same settings as the table (`create_image_pixen`, 116 x 80,
side, lineless, medium detail), seed 1, used as downloaded. Prompt: wide side view of a small corporate military outpost
on a dusty frontier plain at dusk: grey prefab command building with lit windows, steel watchtower with a searchlight,
radio mast, chain-link fence, stacked supply crates, canvas tent with a small red flag. Gritty hand-painted pixel art,
lineless, muted browns and rust with a dim violet sky, warm dusty ground. No people, no text, no logos. PixelLab drew
the building blue and left out the tent. Rui picked it over seed 2 (job `43bf8f18-570e-4f04-ad02-76c864cf10e7`, white
prefab with the tent and red flag).

Later on 2026-12-04 Rui asked for enemy-held outposts to look different, with the blue prefab shown only once the player
holds the region; it moved to `view_outpost_taken.png`. The new `view_outpost.png` is the same tool and settings, seed 3,
used as downloaded. Prompt: wide side view of a hostile enemy military camp on a dusty frontier plain at dusk, buildings
only: dark concrete bunker building with red glowing slit windows, tall steel guard tower with a searchlight, red warning
lamps on poles, razor-wire fence, sandbag walls, red banners on flagpoles, stacked crates. Buildings only, no vehicles, no
tanks. (Then the same style words as above.) Without "buildings only, no vehicles" PixelLab drew armoured vehicles
(seeds 1 and 2, jobs `581b1262-06c7-4869-9c4e-a586c84bff04` and `91b42d9d-fbad-43f6-a6e3-fc0ec96faf13`).

## Area place pictures (optional, 2026-12-04)

Rui wants each region's place picture to match the terrain it sits on. A region first tries `view_<kind>_<area>.png`
(kind `outpost`, `outpost_taken`, `settlement` or `wild`; area `south`, `west`, `centre`, `east` or `north`, see
`areaOfRegion` in `src/screens/comic.ts`), then the plain `view_<kind>.png`, so pictures can be added a few at a time
(`regionViews` in `src/screens/planetart.ts`). The citadel keeps one picture.

Regions per area: south 4 enemy + 1 wild + the landing site; west 2 enemy, 4 neutral, 3 wild; centre 2 enemy, 1 wild;
east 4 enemy, 2 neutral, 1 wild; north 4 enemy. So 16 pictures are used: outpost and captured outpost in all 5 areas,
settlement in west and east, wilds in south, west, centre and east. Terrain per area is in the backdrop prompt above.
How they were made (2026-12-04, all 16; `view_wild_centre` and `view_wild_east` after the Gemini limit reset): Gemini (Rui's
account) redrew the plain picture for each area. The plain `view_<kind>.png` was uploaded scaled up 6x (nearest
neighbour) with a prompt to keep the same style, pixel size, framing, palette and buildings and change only the land
(wilds: keep it empty and keep the second moon). Land per area: south cratered dusty flats with impact craters; west
olive marsh with reeds, a muddy stream and dry yellow steppe grass; centre pale salt flats with a cracked hexagon crust
and salt mounds; east rusty red rocks with rusted scrap, girders and pipes; north charred black and dark brown rock with
basalt ridges. The results were captured from the Gemini page (about 706 x 526), 14 px cut from each side for the
rounded corners, centre-cropped to 116:80, Lanczos-scaled to 116 x 80 and saved as 64-colour octree palette PNGs
(4 to 6 KB each). `view_outpost_north.png` came from Rui's download of the same chat.

Tried and ruled out: Perchance without a base picture (cold blue-violet, the bunker a small dark blob at 116 x 80).
Gemini notes: prompts about scrap often failed once and worked on "Try again"; after about 10 pictures a long chat kept
failing and a new chat with a shorter prompt worked; the daily image limit was reached after about 15 pictures.
`view_wild_east` failed twice with the scrap prompt; a new chat with "rust-red rocky wasteland with a few rusted metal
beams" worked (it shows one moon, like the plain picture at that size).

Size budget: the 250 KB test in `tests/planetart-assets.test.ts` passes with all 16 (4 to 6 KB each).


## Backdrop restyle with Gemini (2026-12-06)

The map backdrop looked flat and hard-edged next to the newer comic panels. The old backdrop (uploaded 3x, nearest
neighbour) went to Gemini with the instruction to keep the layout, regions, river, salt flats, craters and scrap exactly,
and to add fine pixel texture, soft shadows on the crater walls and softly blended terrain edges in warm dusk light.
Gemini returned a narrower picture (896 x 1200) with the same layout squeezed sideways, so the capture of its full-size
view was stretched back to 330 x 372 (Lanczos); the region markers keep their places. To fit the 250 KB budget
(`tests/planetart-assets.test.ts`) it was blurred by 0.6 px and cut to 30 colours without dithering, with the palette
weighted towards the river's blues so the river survives. The east is now a brighter orange than before and the river
is a muted blue-grey. The old backdrop (job `37440ec6-0199-4e50-b484-a9697440061e`) is in git history.
