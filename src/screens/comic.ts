import { NO_ART, type Art } from '../art/planetimages';
import { RECIPES } from '../core/gen';
import { REGIONS } from '../core/world/planet';
import { VIEW } from '../render/layout';
import { UI, drawButton, drawFrame, type Rect } from '../ui/frame';
import { drawText } from '../ui/text';

/** The five painted areas of the planet map backdrop. */
export type PlanetArea = 'south' | 'west' | 'centre' | 'east' | 'north';
export const PLANET_AREAS: readonly PlanetArea[] = ['south', 'west', 'centre', 'east', 'north'];

/** Which region ids lie in each area, read by eye from their positions on the backdrop. */
export const AREA_REGIONS: Record<PlanetArea, readonly number[]> = {
  south: [0, 1, 2, 3, 6, 7],
  west: [5, 10, 11, 15, 16, 20, 21, 26, 28],
  centre: [8, 12, 17],
  east: [4, 9, 13, 14, 19, 27, 29],
  north: [18, 22, 23, 24, 25],
};

export type ComicArtId = 'comic_run' | 'comic_takeoff' | 'comic_flight' | `comic_arrival_${PlanetArea}` | `comic_deploy_${PlanetArea}` | `comic_${'victory' | 'defeat'}_${1 | 2 | 3}`;
export const COMIC_ART_IDS: readonly ComicArtId[] = [
  'comic_run', 'comic_takeoff', 'comic_flight',
  'comic_arrival_south', 'comic_arrival_west', 'comic_arrival_centre', 'comic_arrival_east', 'comic_arrival_north',
  'comic_deploy_south', 'comic_deploy_west', 'comic_deploy_centre', 'comic_deploy_east', 'comic_deploy_north',
  'comic_victory_1', 'comic_victory_2', 'comic_victory_3', 'comic_defeat_1', 'comic_defeat_2', 'comic_defeat_3',
];

export const PANEL_COUNT = 5;

export function areaOfRegion(id: number): PlanetArea {
  return PLANET_AREAS.find((a) => AREA_REGIONS[a].includes(id)) ?? 'south';
}

/** Campaign and tutorial have no planet map: a map takes the area of the first story region that fights on its type. */
export function areaOfMap(mapId: string): PlanetArea {
  const type = RECIPES.findIndex((r) => r.id === mapId);
  const region = REGIONS.find((r) => r.type === type && (r.kind === 'enemy' || r.kind === 'start'));
  return region ? areaOfRegion(region.id) : 'south';
}

/** What the comic page shows: where the squad is going, and how many panels are up (1 to 5). */
export interface ComicView {
  heading: string;
  area: PlanetArea;
  shown: number;
}

export const COMIC = {
  panels: [
    { x: 6, y: 22, w: 152, h: 168 },
    { x: 164, y: 22, w: 152, h: 168 },
    { x: 322, y: 22, w: 152, h: 168 },
    { x: 6, y: 196, w: 232, h: 168 },
    { x: 242, y: 196, w: 232, h: 168 },
  ],
  next: { x: 338, y: 374, w: 64, h: 18 },
  skip: { x: 410, y: 374, w: 64, h: 18 },
} as const satisfies { panels: readonly Rect[]; next: Rect; skip: Rect };

/** The picture of panel `i` (0 to 4). */
function panelArt(i: number, area: PlanetArea): ComicArtId {
  return (['comic_run', 'comic_takeoff', 'comic_flight', `comic_arrival_${area}`, `comic_deploy_${area}`] as const)[i];
}

export function comicHit(px: number, py: number, slop = 0): 'skip' | 'next' {
  const r = COMIC.skip;
  return px >= r.x - slop && px < r.x + r.w + slop && py >= r.y - slop && py < r.y + r.h + slop ? 'skip' : 'next';
}

export function drawComic(ctx: CanvasRenderingContext2D, v: ComicView, art: Art<ComicArtId> = NO_ART): void {
  ctx.fillStyle = UI.black;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawText(ctx, v.heading, VIEW.width / 2, 8, UI.accent, 'center');
  COMIC.panels.forEach((p, i) => {
    drawFrame(ctx, p.x - 2, p.y - 2, p.w + 4, p.h + 4, 'inset');
    if (i >= v.shown) return;
    const image = art.image(panelArt(i, v.area));
    if (image) ctx.drawImage(image, p.x, p.y, p.w, p.h);
    else {
      ctx.fillStyle = '#141213';
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }
  });
  drawText(ctx, 'CLICK OR SPACE', 12, VIEW.height - 20, UI.hint);
  drawButton(ctx, COMIC.next, 'NEXT');
  drawButton(ctx, COMIC.skip, 'SKIP');
}
