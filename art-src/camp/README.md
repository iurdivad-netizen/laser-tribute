# Camp art

Painted with PixelLab (`create_image_pixen`, 1 generation each, trial plan) on 2026-11-24 and processed with Pillow (colour
reduction, hard alpha on sprites, the small faces cut from the 64 px ones). The game bakes these PNGs into
`src/art/camp.generated.ts` with `npm run art`; file names are the art ids (see `CAMP_ART_IDS` in `src/screens/campart.ts`).

Settings: `view: high top-down`, no text. Sprites `no_background: true` with a single colour black outline; the backdrop is opaque,
lineless. Faces `view: side`, opaque, lineless, medium detail, shared style sentence "gritty hand-painted pixel portrait, head and
shoulders, dark moody lighting, scarred, worn, realistic proportions".

| File | Size | Prompt (shortened) | PixelLab job id |
|---|---|---|---|
| `camp_backdrop.png` | 480 x 400, 48 colours | fenced frontier military camp from directly above, dusty ground, timber and wire fence, a cross of dirt paths, a stone fire pit with embers, an open gate at the bottom, empty dirt where buildings stand, no buildings or people | `83645e8d-e637-4ce0-90b6-ee664488a8eb` |
| `lab_idle.png` | 120 x 72 | research laboratory: a domed roof with solar panels and a blue-lit door, quiet | `f7b3bfad-46e2-4f22-a3f2-fbb9fc30f21c` |
| `barracks.png` | 120 x 72 | long low timber bunkhouse, red-brown corrugated roof, a chimney | `384448e0-af66-4080-bd54-570c179b1c64` |
| `market.png` | 120 x 72 | trader stalls with striped awnings, crates and barrels | `949f4d6d-8707-4c79-945e-1b970fca4831` |
| `training_built.png` | 64 x 64 | round sand training ring with a low rail and two straw targets | `c690c266-735f-42a3-8995-1b6855381523` |
| `hospital_built.png` | 120 x 72 | white field hospital with a red cross on the roof | `c67a3175-4b98-46a7-9056-454f15f3aa5d` |
| `face_alvarez.png` (+ `_s`, 16 x 16) | 64 x 64 | steady middle-aged commander, short grey hair, deep lines, calm hard stare, dark green collar | `3d0732b9-0f9d-4be4-b01a-62fcc35cb0ec` |
| `training_plot.png` | 64 x 64 | empty sand training plot marked with four wooden stakes and rope, bare dusty ground | `5643eba9-9bef-45eb-8041-2fd24cffb8ec` |
| `hospital_plot.png` | 120 x 72 | empty cleared dirt plot for a field hospital, foundation posts and string lines | `e5e941cd-11f2-4eb2-a7f2-5d3b148b3f3e` |
| `face_brandt.png` (+ `_s`) | 64 x 64 | blunt broad-jawed veteran, shaved head, scar across the cheek, dark olive collar | `32f764e9-7e75-4359-bcb3-b5a758b35813` |
| `face_chen.png` (+ `_s`) | 64 x 64 | wry medic-tinkerer, round goggles pushed up, messy black hair, dark teal collar | `652162ed-ad30-4c25-8dbe-2c30a1f4d306` |
| `face_dubois.png` (+ `_s`) | 64 x 64 | young hopeful soldier, freckled face, crooked grin, messy ginger hair, dark brown collar | `1ab62128-4f4e-4046-90fb-f82c36215656` |

The three busy states were made on 2026-11-30 with `edit_image_pixen` (1 generation each, trial bonus, one attempt each)
from the idle or built sprite, so the building stays the same. They are used as downloaded, with no colour reduction: cutting
them to 24 colours lost the lab's grass and the hospital's lit windows. Each prompt ended with "Keep the building, its shape,
size and position exactly the same" ("the ring" for training).

| File | Source | Edit prompt (shortened) | PixelLab job id |
|---|---|---|---|
| `lab_busy.png` | `lab_idle.png` | door, windows and dome glow bright blue, small puffs of white steam rise from the pipes | `d735dc7f-b92b-4129-bbf8-ec9958d488d8` |
| `training_busy.png` | `training_built.png` | one small soldier in a blue uniform and blue helmet in the middle of the ring, doing a punching drill | `70f622cd-735d-47c0-974b-7672a2f1c606` |
| `hospital_busy.png` | `hospital_built.png` | two stretchers with bandaged soldiers and a small bed in front, warm light in the windows (the result shows a bed and lit windows, no soldiers) | `c9d0c043-1f4a-4315-911f-26c8b4d1f586` |

The second batch (2026-11-25, five bonus generations, one attempt each) painted the three named faces and the two empty-plot sprites,
processed the same way as above.

Faces are not part of the camp art: see `art-src/faces/README.md`. The portraits in the table above are archived in `art-src/archive/pixellab-faces/`; only the 64 px `face_chen.png` and `face_dubois.png` are still used, as two of the six face sources.

The gate at the bottom and the fire pit in the middle are painted into the backdrop, so there is no `gate` sprite.

Raw downloads: `GET https://api.pixellab.ai/mcp/images/<job id>/download`. The processing step was a one-off Pillow script: the backdrop
median-cut to 48 colours; sprites to 24 colours with hard alpha (alpha >= 128 opaque); faces to 24 colours; the small faces a 4 x 4 box
downscale of the 64 px face, reduced to 16 colours.

## Research level looks (2026-12-04)

Each research upgrade changes its building on the base map (`campLook` in `src/screens/campart.ts`); a level image that has
not loaded falls back to the level below (`campImage`). The 15 sprites are Gemini edits made in Rui's Chrome, each from the
one a level below (the first from today's sprite, enlarged 6x nearest on flat #00FF00), downloaded by Rui:

| Files | Edit |
|---|---|
| `barracks_1..3.png` | I sandbags, porch, lamp, barrel; II second wing and water tank; III lookout tower with red light, more sandbags |
| `lab_1.png`, `lab_2.png` | I antenna, extra panels, generator; II glass annex and satellite dish |
| `lab_1_busy.png`, `lab_2_busy.png` | windows, door and dome glow bright blue, white steam puffs |
| `market_1.png`, `market_2.png` (Armory) | I ammo crates, metal door, awning; II fenced weapon rack, lantern, more crates |
| `hospital_2.png`, `hospital_2_busy.png` | prefab extension, red-cross flag, stretchers under an awning; busy: lit windows, red roof light |
| `training_2.png`, `training_3.png` (+ `_busy`) | II two straw dummies and a sandbag wall; III climbing frame and rifle rack; busy: a blue soldier with a rifle |

Processing (one-off Pillow script): green keyed out (g > 150 and 60 above r and b), cropped to the building, box-shrunk to
fit 120 x 72 (bottom-aligned) or 64 x 64 (centred), hard alpha (>= 128), the hospital's green spill clamped
(g <= max(r, b)), 32-colour octree, saved as palette PNG. A level that adds a wing shrinks the whole building to fit the box.

