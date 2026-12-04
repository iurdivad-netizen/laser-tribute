# Item card pictures

The painting centred at the top of an item's info card, like the face on the soldier card (`drawItemCard` in `src/screens/baseinfo.ts`), opened by clicking an
item name in the armory and equipment panels. The same pictures show small (24 x 16) beside item names in the base
lists and on the item buttons of the pre-mission equipment screen, and the building pictures sit on top of each base
building's INFO box (`buildingArtId`). File names are the art ids (see
`ITEM_ART_IDS` in `src/screens/itemart.ts`); `npm run art` bakes them into `src/art/item.generated.ts`.

Made on 2026-12-03 with the free Perchance AI pixel art generator (https://perchance.org/ai-pixel-art-generator),
shape Landscape (768 x 512), about six results per item, one picked by eye for how well it reads at card size.

Every prompt follows the same pattern, for example:

> a single rugged military pistol, side view, centred, filling most of the frame, lying on a dark scratched metal
> workbench, gritty hand-painted pixel art, muted gunmetal and rust colours, dim violet light, dark plain background, no
> text, no hands, no people

The other items swap the subject (rifle, shotgun, SMG, sniper rifle with scope and bipod, frag grenade, smoke grenade
with a plume, cylindrical flashbang, incendiary grenade with a flame, olive medkit case with a white panel and red cross,
body armour vest, handheld scanner with a green radar screen, telescopic rifle scope) and the colour words to match.

Processing: each picked result was captured from the page at 450 x 300, trimmed 2 px on every side, centre-cropped to
3:2, scaled to 120 x 80 with Lanczos and reduced to a 64-colour octree palette PNG without dithering. A test keeps every
file at 120 x 80 and under 40 KB.

The frag picture is the upright grenade, not the first pick (a large grenade lying on its side), because the page's
hover icons stayed on top of that one.

## Research upgrade pictures (2026-12-03)

Research upgrades show the building as it will be after that upgrade (`itemArtId` in `src/screens/itemart.ts`):
Barracks I-III `card_barracks_1..3`, Labs I-II `card_lab_1..2`, Armory I-II `card_armory_1..2`, Field hospital I
`card_hospital` and II `card_hospital_2`, Training facility I `card_training`, II-III `card_training_2..3`, Supply
contracts I-III `card_contracts`. A building's INFO box shows it at its current level (`buildingArtId`); level 0 is the
plain `card_<building>`. The level cards are composited the same way as below from the level sprites in `art-src/camp/`.

The five building pictures are no new generations: each is the base map sprite (`art-src/camp/barracks.png`,
`lab_idle.png`, `hospital_built.png`, `training_built.png`, `market.png` for the armory) centred on a 120 x 80 crop of
a building plot from `art-src/camp/camp_backdrop.png` (x 50 to 170, y 68 to 148), then a 64-colour octree palette.

Supply contracts have no building, so `card_contracts.png` is one Perchance picture in the item style, from: a small
stack of wooden military supply crates with a rolled signed contract paper and a wax seal on top, front view, centred,
filling most of the frame, on a dark scratched metal workbench, gritty hand-painted pixel art, muted wood brown and
rust colours, dim violet light, dark plain background, no text, no hands, no people. Processed like the items.
